import { NextRequest } from "next/server";
import { z } from "zod";
import { getActorFromRequest } from "@/lib/auth/session";
import { canDeleteAsset, canListDocumentMetadata } from "@/lib/db/rls";
import { readDatabase, updateDatabase } from "@/lib/db/store";
import { jsonError, jsonOk } from "@/lib/http";

const updateAssetSchema = z.object({
  name: z.string().min(2).optional(),
  plateNumber: z.string().nullable().optional(),
  year: z.number().int().min(1900).max(2100).nullable().optional(),
  address: z.string().nullable().optional(),
  nopPbb: z.string().nullable().optional(),
  notes: z.string().optional(),
});

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { actor } = await getActorFromRequest(req);
  if (!actor) return jsonError("Silakan login terlebih dahulu.", 401);

  const { id } = await context.params;
  const db = readDatabase();
  const asset = db.assets.find((a) => a.id === id);
  if (!asset) return jsonError("Aset tidak ditemukan.", 404);

  const documents = db.documents.filter(
    (doc) => doc.assetId === id && canListDocumentMetadata(actor, doc)
  );

  return jsonOk({ asset, documents });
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

  const updated = updateDatabase((state) => {
    const asset = state.assets.find((a) => a.id === id);
    if (!asset) return null;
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
    if (parsed.data.notes !== undefined) asset.notes = parsed.data.notes.trim();
    asset.updatedAt = new Date().toISOString();
    return asset;
  });

  if (!updated) return jsonError("Aset tidak ditemukan.", 404);
  return jsonOk({ asset: updated });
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
  const removed = updateDatabase((state) => {
    const idx = state.assets.findIndex((a) => a.id === id);
    if (idx === -1) return false;
    state.assets.splice(idx, 1);
    for (const doc of state.documents) {
      if (doc.assetId === id) doc.assetId = null;
    }
    return true;
  });

  if (!removed) return jsonError("Aset tidak ditemukan.", 404);
  return jsonOk({ ok: true });
}
