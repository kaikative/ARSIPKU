import fs from "fs";
import path from "path";
import crypto from "crypto";
import { getDataDir } from "@/lib/db/store";
import { signPayload, verifySignedPayload, type SignedPayload } from "@/lib/crypto";
import { SIGNED_URL_TTL_SECONDS } from "@/lib/constants";
import type { Asset } from "@/lib/types";

function getFilesDir(): string {
  return path.join(getDataDir(), "files");
}

export function savePrivateFile(buffer: Buffer, ext: string): string {
  const dir = getFilesDir();
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  const safeExt = ext.replace(/[^a-zA-Z0-9.]/g, "").slice(0, 12) || ".bin";
  const storageKey = `${crypto.randomUUID()}${safeExt.startsWith(".") ? safeExt : `.${safeExt}`}`;
  const fullPath = path.join(dir, storageKey);
  fs.writeFileSync(fullPath, buffer);
  return storageKey;
}

export function readPrivateFile(storageKey: string): Buffer | null {
  const safeKey = path.basename(storageKey);
  const fullPath = path.join(getFilesDir(), safeKey);
  if (!fs.existsSync(fullPath)) return null;
  return fs.readFileSync(fullPath);
}

export function deletePrivateFile(storageKey: string): void {
  const safeKey = path.basename(storageKey);
  const fullPath = path.join(getFilesDir(), safeKey);
  if (fs.existsSync(fullPath)) {
    fs.unlinkSync(fullPath);
  }
}

export function getPrivateStorageUsedBytes(): number {
  const dir = getFilesDir();
  if (!fs.existsSync(dir)) return 0;
  let total = 0;
  for (const name of fs.readdirSync(dir)) {
    const fullPath = path.join(dir, name);
    try {
      const stat = fs.statSync(fullPath);
      if (stat.isFile()) {
        total += stat.size;
      }
    } catch {
      // Abaikan file yang sedang dihapus bersamaan
    }
  }
  return total;
}

export interface SignedFileTokenPayload extends SignedPayload {
  attachmentId: string;
  memberId: string;
  purpose: "preview" | "download";
  kind?: "document" | "service_receipt" | "fuel_receipt" | "asset_photo";
}

export function createSignedFileUrl(
  attachmentId: string,
  memberId: string,
  purpose: "preview" | "download" = "preview",
  ttlSeconds = SIGNED_URL_TTL_SECONDS
): string {
  const token = signPayload(
    { attachmentId, memberId, purpose, kind: "document" },
    ttlSeconds
  );
  return `/api/files/${token}`;
}

export function createSignedReceiptUrl(
  logId: string,
  memberId: string,
  kind: "service_receipt" | "fuel_receipt",
  purpose: "preview" | "download" = "preview",
  ttlSeconds = SIGNED_URL_TTL_SECONDS
): string {
  const token = signPayload(
    { attachmentId: logId, memberId, purpose, kind },
    ttlSeconds
  );
  return `/api/files/${token}`;
}

export function createSignedAssetPhotoUrl(
  assetId: string,
  memberId: string,
  purpose: "preview" | "download" = "preview",
  ttlSeconds = SIGNED_URL_TTL_SECONDS
): string {
  const token = signPayload(
    { attachmentId: assetId, memberId, purpose, kind: "asset_photo" },
    ttlSeconds
  );
  return `/api/files/${token}`;
}

export function attachAssetPhotoUrl<T extends Asset>(
  asset: T,
  memberId: string
): T & { photoUrl: string | null } {
  return {
    ...asset,
    photoUrl: asset.photoStorageKey
      ? createSignedAssetPhotoUrl(asset.id, memberId, "preview")
      : null,
  };
}

export function verifySignedFileToken(token: string): SignedFileTokenPayload | null {
  return verifySignedPayload<SignedFileTokenPayload>(token);
}
