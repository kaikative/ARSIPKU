import { NextRequest } from "next/server";
import { z } from "zod";
import { recordActivity } from "@/lib/audit/activityLog";
import { getActorFromRequest } from "@/lib/auth/session";
import { canDeleteAsset, canListDocumentMetadata } from "@/lib/db/rls";
import { readDatabase, updateDatabase } from "@/lib/db/store";
import { jsonError, jsonOk } from "@/lib/http";
import { attachAssetPhotoUrl, deletePrivateFile } from "@/lib/storage/privateFiles";

const updateAssetSchema = z.object({
  vehicleCategory: z.enum(["motorcycle", "car"]).nullable().optional(),
  name: z.string().min(2).optional(),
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
  notes: z.string().optional(),
});

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { actor } = await getActorFromRequest(req);
  if (!actor) return jsonError("Silakan login terlebih dahulu.", 401);

  const { id } = await context.params;
  const db = await readDatabase();
  const asset = db.assets.find((a) => a.id === id);
  if (!asset) return jsonError("Aset tidak ditemukan.", 404);

  const documents = db.documents.filter(
    (doc) => doc.assetId === id && canListDocumentMetadata(actor, doc)
  );

  return jsonOk({ asset: attachAssetPhotoUrl(asset, actor.id), documents });
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { actor } = await getActorFromRequest(req);
  if (!actor) return jsonError("Silakan login terlebih dahulu.", 401);

  const { id } = await context.params;
  const body = await req.json().catch(() => null);
  const parsed = updateAssetSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(parsed.error.issues[0]?.message || "Data aset tidak valid", 400);
  }

  const updated = await updateDatabase((state) => {
    const asset = state.assets.find((a) => a.id === id);
    if (!asset) return null;
    if (parsed.data.vehicleCategory !== undefined) {
      asset.vehicleCategory =
        asset.type === "vehicle" ? parsed.data.vehicleCategory ?? null : null;
    }
    if (parsed.data.name !== undefined) asset.name = parsed.data.name.trim();
    if (parsed.data.plateNumber !== undefined) {
      asset.plateNumber = parsed.data.plateNumber?.trim() || null;
    }
    if (parsed.data.year !== undefined) asset.year = parsed.data.year;
    if (parsed.data.address !== undefined) {
      asset.address = parsed.data.address?.trim() || null;
    }
    if (parsed.data.nopPbb !== undefined) {
      asset.nopPbb = parsed.data.nopPbb?.trim() || null;
    }
    if (parsed.data.brandModel !== undefined) {
      asset.brandModel = parsed.data.brandModel?.trim() || null;
    }
    if (parsed.data.serialNumber !== undefined) {
      asset.serialNumber = parsed.data.serialNumber?.trim() || null;
    }
    if (parsed.data.purchaseDate !== undefined) {
      asset.purchaseDate = parsed.data.purchaseDate?.trim() || null;
    }
    if (parsed.data.warrantyExpiryDate !== undefined) {
      asset.warrantyExpiryDate = parsed.data.warrantyExpiryDate?.trim() || null;
    }
    if (parsed.data.maintenanceIntervalMonths !== undefined) {
      asset.maintenanceIntervalMonths = parsed.data.maintenanceIntervalMonths ?? null;
    }
    if (parsed.data.nextMaintenanceDate !== undefined) {
      asset.nextMaintenanceDate = parsed.data.nextMaintenanceDate?.trim() || null;
    }
    if (parsed.data.notes !== undefined) asset.notes = parsed.data.notes.trim();
    asset.updatedAt = new Date().toISOString();
    return asset;
  });

  if (!updated) return jsonError("Aset tidak ditemukan.", 404);
  return jsonOk({ asset: attachAssetPhotoUrl(updated, actor.id) });
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { actor } = await getActorFromRequest(req);
  if (!actor) return jsonError("Silakan login terlebih dahulu.", 401);
  if (!canDeleteAsset(actor)) {
    return jsonError("Hanya Admin Keluarga yang dapat menghapus aset.", 403);
  }

  const { id } = await context.params;
  const removed = await updateDatabase((state) => {
    const idx = state.assets.findIndex((a) => a.id === id);
    if (idx === -1) return null;
    const [target] = state.assets.splice(idx, 1);
    for (const doc of state.documents) {
      if (doc.assetId === id) doc.assetId = null;
    }
    recordActivity(state, {
      actor,
      action: "asset.delete",
      targetType: "asset",
      targetId: id,
      targetLabel: target.name,
      detail: `Jenis aset: ${target.type}`,
    });
    return { photoStorageKey: target.photoStorageKey || null };
  });

  if (!removed) return jsonError("Aset tidak ditemukan.", 404);
  if (removed.photoStorageKey) {
    await deletePrivateFile(removed.photoStorageKey);
  }
  return jsonOk({ ok: true });
}
