import JSZip from "jszip";
import { NextRequest, NextResponse } from "next/server";
import { getActorFromRequest } from "@/lib/auth/session";
import { readDatabase, sanitizeMember } from "@/lib/db/store";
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

  const db = readDatabase();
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

  for (const doc of exportedDocs) {
    const catSlug = safeSegment(categoryById.get(doc.categoryId)?.slug || "lainnya");
    const docFolder = safeSegment(doc.title);
    const attachments = db.attachments
      .filter((a) => a.documentId === doc.id)
      .sort((a, b) => a.pageOrder - b.pageOrder);

    for (const att of attachments) {
      const bytes = readPrivateFile(att.storageKey);
      if (bytes) {
        const fileName = `${att.pageOrder + 1}-${safeSegment(att.fileName)}`;
        zip.file(`dokumen/${catSlug}/${docFolder}/${fileName}`, bytes);
      }
    }
  }

  const zipBuffer = await zip.generateAsync({ type: "uint8array" });
  const dateTag = new Date().toISOString().slice(0, 10);

  return new NextResponse(Buffer.from(zipBuffer), {
    status: 200,
    headers: {
      "Content-Type": "application/zip",
      "Content-Disposition": `attachment; filename="arsipku-backup-${dateTag}.zip"`,
      "Cache-Control": "private, no-store, max-age=0",
    },
  });
}
