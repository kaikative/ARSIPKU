import crypto from "crypto";
import { NextRequest } from "next/server";
import { z } from "zod";
import { validateAndSaveAssetPhoto } from "@/lib/assets/photoUpload";
import { recordActivity } from "@/lib/audit/activityLog";
import { getActorFromRequest } from "@/lib/auth/session";
import { generateToken } from "@/lib/crypto";
import { readDatabase, updateDatabase } from "@/lib/db/store";
import { jsonError, jsonOk } from "@/lib/http";
import { attachAssetPhotoUrl, deletePrivateFile } from "@/lib/storage/privateFiles";

const assetSchema = z.object({
  type: z.enum(["vehicle", "property", "electronics"]),
  vehicleCategory: z.enum(["motorcycle", "car"]).nullable().optional(),
  name: z.string().min(2, "Nama aset minimal 2 karakter"),
  plateNumber: z.string().nullable().optional(),
  year: z.number().int().min(1900).max(2100).nullable().optional(),
  address: z.string().nullable().optional(),
  nopPbb: z.string().nullable().optional(),
  brandModel: z.string().nullable().optional(),
  serialNumber: z.string().nullable().optional(),
  purchaseDate: z.string().nullable().optional(),
  warrantyExpiryDate: z.string().nullable().optional(),
  maintenanceIntervalMonths: z.number().int().min(1).max(60).nullable().optional(),
  nextMaintenanceDate: z.string().nullable().optional(),
  notes: z.string().default(""),
});

export async function GET(req: NextRequest) {
  const { actor, db: actorDb } = await getActorFromRequest(req);
  if (!actor) return jsonError("Silakan login terlebih dahulu.", 401);

  const db = actorDb ?? (await readDatabase());
  return jsonOk({
    assets: db.assets.map((asset) => attachAssetPhotoUrl(asset, actor.id)),
  });
}

export async function POST(req: NextRequest) {
  const { actor } = await getActorFromRequest(req);
  if (!actor) return jsonError("Silakan login terlebih dahulu.", 401);

  const contentType = req.headers.get("content-type") || "";
  let rawBody: unknown = null;
  let savedPhoto: { storageKey: string; fileName: string; mimeType: string } | null = null;

  if (contentType.includes("multipart/form-data")) {
    const formData = await req.formData().catch(() => null);
    if (!formData) return jsonError("Format multipart tidak valid.", 400);

    const payloadField = formData.get("payload");
    if (typeof payloadField === "string") {
      try {
        rawBody = JSON.parse(payloadField);
      } catch {
        return jsonError("Format payload JSON tidak valid.", 400);
      }
    } else {
      const yearStr = formData.get("year");
      const intervalStr = formData.get("maintenanceIntervalMonths");
      rawBody = {
        type: formData.get("type"),
        vehicleCategory: formData.get("vehicleCategory") || null,
        name: formData.get("name"),
        plateNumber: formData.get("plateNumber") || null,
        year: typeof yearStr === "string" && yearStr ? Number(yearStr) : null,
        address: formData.get("address") || null,
        nopPbb: formData.get("nopPbb") || null,
        brandModel: formData.get("brandModel") || null,
        serialNumber: formData.get("serialNumber") || null,
        purchaseDate: formData.get("purchaseDate") || null,
        warrantyExpiryDate: formData.get("warrantyExpiryDate") || null,
        maintenanceIntervalMonths:
          typeof intervalStr === "string" && intervalStr ? Number(intervalStr) : null,
        nextMaintenanceDate: formData.get("nextMaintenanceDate") || null,
        notes: typeof formData.get("notes") === "string" ? formData.get("notes") : "",
      };
    }

    const photoCandidate = formData.get("photo") ?? formData.get("file");
    if (photoCandidate instanceof File && photoCandidate.size > 0) {
      const photoResult = await validateAndSaveAssetPhoto(photoCandidate);
      if ("error" in photoResult) {
        return jsonError(photoResult.error, 400);
      }
      savedPhoto = photoResult.saved;
    }
  } else {
    rawBody = await req.json().catch(() => null);
  }

  const parsed = assetSchema.safeParse(rawBody);
  if (!parsed.success) {
    if (savedPhoto) await deletePrivateFile(savedPhoto.storageKey);
    return jsonError(parsed.error.issues[0]?.message || "Data aset tidak valid", 400);
  }

  const now = new Date().toISOString();
  const asset = await updateDatabase((state) => {
    const item = {
      id: crypto.randomUUID(),
      type: parsed.data.type,
      vehicleCategory:
        parsed.data.type === "vehicle" ? parsed.data.vehicleCategory ?? null : null,
      name: parsed.data.name.trim(),
      plateNumber: parsed.data.plateNumber?.trim() || null,
      year: parsed.data.year ?? null,
      address: parsed.data.address?.trim() || null,
      nopPbb: parsed.data.nopPbb?.trim() || null,
      brandModel: parsed.data.brandModel?.trim() || null,
      serialNumber: parsed.data.serialNumber?.trim() || null,
      purchaseDate: parsed.data.purchaseDate?.trim() || null,
      warrantyExpiryDate: parsed.data.warrantyExpiryDate?.trim() || null,
      maintenanceIntervalMonths: parsed.data.maintenanceIntervalMonths ?? null,
      nextMaintenanceDate: parsed.data.nextMaintenanceDate?.trim() || null,
      photoStorageKey: savedPhoto?.storageKey ?? null,
      photoFileName: savedPhoto?.fileName ?? null,
      photoMimeType: savedPhoto?.mimeType ?? null,
      notes: parsed.data.notes.trim(),
      qrToken: parsed.data.type === "vehicle" ? generateToken(16) : null,
      createdBy: actor.id,
      createdAt: now,
      updatedAt: now,
    };
    state.assets.push(item);
    recordActivity(state, {
      actor,
      action: "asset.create",
      targetType: "asset",
      targetId: item.id,
      targetLabel: item.name,
      detail: `Jenis aset: ${item.type}`,
    });
    return item;
  });

  return jsonOk({ asset: attachAssetPhotoUrl(asset, actor.id) }, 201);
}
