import { NextRequest } from "next/server";
import { validateAndSaveAssetPhoto } from "@/lib/assets/photoUpload";
import { recordActivity } from "@/lib/audit/activityLog";
import { getActorFromRequest } from "@/lib/auth/session";
import { updateDatabase } from "@/lib/db/store";
import { jsonError, jsonOk } from "@/lib/http";
import { attachAssetPhotoUrl, deletePrivateFile } from "@/lib/storage/privateFiles";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { actor } = await getActorFromRequest(req);
  if (!actor) return jsonError("Silakan login terlebih dahulu.", 401);

  const { id } = await context.params;
  const formData = await req.formData().catch(() => null);
  if (!formData) {
    return jsonError("Unggah foto harus menggunakan multipart/form-data.", 400);
  }

  const candidate = formData.get("photo") ?? formData.get("file");
  if (!(candidate instanceof File) || candidate.size === 0) {
    return jsonError("Pilih file foto aset terlebih dahulu.", 400);
  }

  const savedResult = await validateAndSaveAssetPhoto(candidate);
  if ("error" in savedResult) {
    return jsonError(savedResult.error, 400);
  }

  const outcome = await updateDatabase((state) => {
    const asset = state.assets.find((a) => a.id === id);
    if (!asset) return null;
    const oldStorageKey = asset.photoStorageKey || null;
    asset.photoStorageKey = savedResult.saved.storageKey;
    asset.photoFileName = savedResult.saved.fileName;
    asset.photoMimeType = savedResult.saved.mimeType;
    asset.updatedAt = new Date().toISOString();

    recordActivity(state, {
      actor,
      action: "asset.create",
      targetType: "asset_photo",
      targetId: asset.id,
      targetLabel: asset.name,
      detail: oldStorageKey ? "Foto utama aset diperbarui" : "Foto utama aset diunggah",
    });

    return { asset, oldStorageKey };
  });

  if (!outcome) {
    await deletePrivateFile(savedResult.saved.storageKey);
    return jsonError("Aset tidak ditemukan.", 404);
  }

  if (outcome.oldStorageKey) {
    await deletePrivateFile(outcome.oldStorageKey);
  }

  return jsonOk({ asset: attachAssetPhotoUrl(outcome.asset, actor.id) });
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { actor } = await getActorFromRequest(req);
  if (!actor) return jsonError("Silakan login terlebih dahulu.", 401);

  const { id } = await context.params;
  const outcome = await updateDatabase((state) => {
    const asset = state.assets.find((a) => a.id === id);
    if (!asset) return null;
    const oldStorageKey = asset.photoStorageKey || null;
    asset.photoStorageKey = null;
    asset.photoFileName = null;
    asset.photoMimeType = null;
    asset.updatedAt = new Date().toISOString();

    recordActivity(state, {
      actor,
      action: "asset.delete",
      targetType: "asset_photo",
      targetId: asset.id,
      targetLabel: asset.name,
      detail: "Foto utama aset dihapus",
    });

    return { asset, oldStorageKey };
  });

  if (!outcome) return jsonError("Aset tidak ditemukan.", 404);
  if (outcome.oldStorageKey) {
    await deletePrivateFile(outcome.oldStorageKey);
  }

  return jsonOk({ ok: true, asset: attachAssetPhotoUrl(outcome.asset, actor.id) });
}
