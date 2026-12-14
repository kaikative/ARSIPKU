import path from "path";
import { savePrivateFile } from "@/lib/storage/privateFiles";

const ALLOWED_ASSET_PHOTO_MIMES = ["image/jpeg", "image/jpg", "image/png", "image/webp"];
const MAX_ASSET_PHOTO_BYTES = 10 * 1024 * 1024;

export interface SavedAssetPhoto {
  storageKey: string;
  fileName: string;
  mimeType: string;
}

export async function validateAndSaveAssetPhoto(
  file: File
): Promise<{ saved: SavedAssetPhoto } | { error: string }> {
  const mime = file.type === "image/jpg" ? "image/jpeg" : file.type;
  if (!ALLOWED_ASSET_PHOTO_MIMES.includes(file.type)) {
    return { error: "Format foto aset harus JPG, PNG, atau WebP." };
  }
  if (file.size <= 0) {
    return { error: "File foto aset kosong." };
  }
  if (file.size > MAX_ASSET_PHOTO_BYTES) {
    return { error: "Ukuran foto aset maksimal 10 MB." };
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  const rawExt = path.extname(file.name);
  const fallbackExt =
    mime === "image/png" ? ".png" : mime === "image/webp" ? ".webp" : ".jpg";
  const ext = rawExt || fallbackExt;
  const storageKey = await savePrivateFile(buffer, ext);

  return {
    saved: {
      storageKey,
      fileName: path.basename(file.name) || `foto-aset${ext}`,
      mimeType: mime,
    },
  };
}
