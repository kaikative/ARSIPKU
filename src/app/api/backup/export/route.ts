import JSZip from "jszip";
import { NextRequest, NextResponse } from "next/server";
import { recordActivity } from "@/lib/audit/activityLog";
import { getActorFromRequest } from "@/lib/auth/session";
import { readDatabase, sanitizeMember, updateDatabase } from "@/lib/db/store";
import { readPrivateFile } from "@/lib/storage/privateFiles";
import { jsonError } from "@/lib/http";

function safeSegment(name: string): string {
  return name.replace(/[^a-zA-Z0-9._-]+/g, "_").replace(/^_+|_+$/g, "") || "item";
}

function escapeCsv(val: string): string {
  const escaped = val.replace(/"/g, '""');
  return `"${escaped}"`;
}

export async function GET(req: NextRequest) {
  const { actor, vaultUnlocked } = await getActorFromRequest(req);
  if (!actor) return jsonError("Silakan login terlebih dahulu.", 401);
  if (actor.role !== "admin") {
    return jsonError("Hanya Admin Keluarga yang dapat mengunduh backup penuh.", 403);
  }

  const includeVault = req.nextUrl.searchParams.get("includeVault") === "true";
  if (includeVault && !vaultUnlocked) {
    return jsonError(
      "Sesi Brankas PIN harus dibuka terlebih dahulu untuk menyertakan dokumen Brankas.",
      403
    );
  }

  const db = await readDatabase();
  const categoryById = new Map(db.categories.map((c) => [c.id, c]));
  const memberById = new Map(db.familyMembers.map((m) => [m.id, m]));
  const assetById = new Map(db.assets.map((a) => [a.id, a]));

  const exportedDocs = db.documents.filter((doc) => {
    if (doc.isVault || doc.visibility === "vault_only") {
      return includeVault && vaultUnlocked;
    }
    return true;
  });

  const zip = new JSZip();
  const metadataJson = {
    exportedAt: new Date().toISOString(),
    includeVault,
    categories: db.categories,
    familyMembers: db.familyMembers.map(sanitizeMember),
    assets: db.assets,
    documents: exportedDocs,
    vehicleServiceLogs: db.vehicleServiceLogs,
    vehicleFuelLogs: db.vehicleFuelLogs,
  };
  zip.file("metadata.json", JSON.stringify(metadataJson, null, 2));

  const csvHeader = [
    "id",
    "title",
    "documentNumber",
    "category",
    "owner",
    "asset",
    "physicalLocation",
    "issueDate",
    "expiryDate",
    "visibility",
    "isVault",
  ].join(",");

  const csvRows = exportedDocs.map((doc) =>
    [
      doc.id,
      doc.title,
      doc.documentNumber,
      categoryById.get(doc.categoryId)?.name || "",
      memberById.get(doc.ownerId)?.fullName || "",
      doc.assetId ? assetById.get(doc.assetId)?.name || "" : "",
      doc.physicalLocation,
      doc.issueDate || "",
      doc.expiryDate || "",
      doc.visibility,
      String(doc.isVault),
    ]
      .map(escapeCsv)
      .join(",")
  );
  zip.file("metadata.csv", [csvHeader, ...csvRows].join("\n"));

  const serviceCsvHeader = [
    "id",
    "asset",
    "serviceDate",
    "odometerKm",
    "workshopName",
    "category",
    "items",
    "totalCost",
    "nextServiceDate",
    "nextServiceKm",
    "notes",
  ].join(",");
  const serviceCsvRows = db.vehicleServiceLogs.map((s) =>
    [
      s.id,
      assetById.get(s.assetId)?.name || "",
      s.serviceDate,
      s.odometerKm != null ? String(s.odometerKm) : "",
      s.workshopName,
      s.category,
      s.items.map((i) => `${i.name} (${i.cost})`).join("; "),
      String(s.totalCost),
      s.nextServiceDate || "",
      s.nextServiceKm != null ? String(s.nextServiceKm) : "",
      s.notes,
    ]
      .map(escapeCsv)
      .join(",")
  );
  zip.file("vehicle_services.csv", [serviceCsvHeader, ...serviceCsvRows].join("\n"));

  const fuelCsvHeader = [
    "id",
    "asset",
    "fuelDate",
    "stationName",
    "fuelType",
    "totalCost",
    "liters",
    "odometerKm",
    "isFullTank",
    "notes",
  ].join(",");
  const fuelCsvRows = db.vehicleFuelLogs.map((f) =>
    [
      f.id,
      assetById.get(f.assetId)?.name || "",
      f.fuelDate,
      f.stationName,
      f.fuelType,
      String(f.totalCost),
      f.liters != null ? String(f.liters) : "",
      f.odometerKm != null ? String(f.odometerKm) : "",
      String(f.isFullTank),
      f.notes,
    ]
      .map(escapeCsv)
      .join(",")
  );
  zip.file("vehicle_fuel.csv", [fuelCsvHeader, ...fuelCsvRows].join("\n"));

  for (const doc of exportedDocs) {
    const catSlug = safeSegment(categoryById.get(doc.categoryId)?.slug || "lainnya");
    const docFolder = safeSegment(doc.title);
    const attachments = db.attachments
      .filter((a) => a.documentId === doc.id)
      .sort((a, b) => a.pageOrder - b.pageOrder);

    for (const att of attachments) {
      const bytes = await readPrivateFile(att.storageKey);
      if (bytes) {
        const fileName = `${att.pageOrder + 1}-${safeSegment(att.fileName)}`;
        zip.file(`dokumen/${catSlug}/${docFolder}/${fileName}`, bytes);
      }
    }
  }

  for (const asset of db.assets) {
    if (!asset.photoStorageKey || !asset.photoFileName) continue;
    const bytes = await readPrivateFile(asset.photoStorageKey);
    if (!bytes) continue;
    zip.file(
      `aset/${safeSegment(asset.name)}/${safeSegment(asset.photoFileName)}`,
      bytes
    );
  }

  for (const s of db.vehicleServiceLogs) {
    if (!s.receiptStorageKey || !s.receiptFileName) continue;
    const bytes = await readPrivateFile(s.receiptStorageKey);
    if (!bytes) continue;
    const assetFolder = safeSegment(assetById.get(s.assetId)?.name || "kendaraan");
    zip.file(
      `kendaraan/${assetFolder}/servis/${s.serviceDate}-${safeSegment(s.receiptFileName)}`,
      bytes
    );
  }

  for (const f of db.vehicleFuelLogs) {
    if (!f.receiptStorageKey || !f.receiptFileName) continue;
    const bytes = await readPrivateFile(f.receiptStorageKey);
    if (!bytes) continue;
    const assetFolder = safeSegment(assetById.get(f.assetId)?.name || "kendaraan");
    zip.file(
      `kendaraan/${assetFolder}/bbm/${f.fuelDate}-${safeSegment(f.receiptFileName)}`,
      bytes
    );
  }

  const zipBuffer = await zip.generateAsync({ type: "uint8array" });
  const dateTag = new Date().toISOString().slice(0, 10);

  await updateDatabase((state) => {
    recordActivity(state, {
      actor,
      action: "backup.export",
      targetType: "backup",
      targetId: null,
      targetLabel: `arsipku-backup-${dateTag}.zip`,
      detail: `${exportedDocs.length} dokumen${includeVault ? " (termasuk Brankas)" : ""}`,
    });
  });

  return new NextResponse(Buffer.from(zipBuffer), {
    status: 200,
    headers: {
      "Content-Type": "application/zip",
      "Content-Disposition": `attachment; filename="arsipku-backup-${dateTag}.zip"`,
      "Cache-Control": "private, no-store, max-age=0",
    },
  });
}
