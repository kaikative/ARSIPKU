import fs from "fs";
import path from "path";
import crypto from "crypto";
import {
  DeleteObjectCommand,
  GetObjectCommand,
  ListObjectsV2Command,
  type ListObjectsV2CommandOutput,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { SIGNED_URL_TTL_SECONDS } from "@/lib/constants";
import { signPayload, verifySignedPayload, type SignedPayload } from "@/lib/crypto";
import { getDataDir } from "@/lib/db/store";
import type { Asset } from "@/lib/types";

export type StorageProvider = "r2" | "s3" | "local";

const STORAGE_USAGE_CACHE_TTL_MS = 60_000;

const globalS3 = globalThis as unknown as {
  __arsipkuS3Client?: S3Client;
  __arsipkuS3Key?: string;
  __arsipkuStorageUsage?: { cacheKey: string; bytes: number; expiresAt: number };
};

export function getStorageProvider(): StorageProvider {
  const r2Bucket = process.env.R2_BUCKET_NAME?.trim();
  const r2Key = process.env.R2_ACCESS_KEY_ID?.trim();
  const r2Secret = process.env.R2_SECRET_ACCESS_KEY?.trim();
  const r2EndpointOrAccount =
    process.env.R2_ENDPOINT?.trim() || process.env.R2_ACCOUNT_ID?.trim();

  if (r2Bucket && r2Key && r2Secret && r2EndpointOrAccount) {
    return "r2";
  }

  const s3Endpoint = process.env.AWS_ENDPOINT_URL_S3?.trim();
  const s3Key = process.env.AWS_ACCESS_KEY_ID?.trim();
  const s3Secret = process.env.AWS_SECRET_ACCESS_KEY?.trim();
  if (s3Endpoint && s3Key && s3Secret) {
    return "s3";
  }

  return "local";
}

function getS3Target(): { client: S3Client; bucket: string } {
  const provider = getStorageProvider();
  const isR2 = provider === "r2";

  const bucket = isR2
    ? process.env.R2_BUCKET_NAME?.trim() || ""
    : process.env.S3_BUCKET_NAME?.trim() || "uploads";
  const accessKeyId = (
    isR2 ? process.env.R2_ACCESS_KEY_ID : process.env.AWS_ACCESS_KEY_ID
  )?.trim() || "";
  const secretAccessKey = (
    isR2 ? process.env.R2_SECRET_ACCESS_KEY : process.env.AWS_SECRET_ACCESS_KEY
  )?.trim() || "";
  const accountId = process.env.R2_ACCOUNT_ID?.trim() || "";
  const endpoint = isR2
    ? process.env.R2_ENDPOINT?.trim() ||
      `https://${accountId}.r2.cloudflarestorage.com`
    : process.env.AWS_ENDPOINT_URL_S3?.trim() || "";
  const region = isR2 ? "auto" : process.env.AWS_REGION?.trim() || "auto";

  const cacheKey = `${provider}|${endpoint}|${bucket}|${accessKeyId}|${region}`;
  if (!globalS3.__arsipkuS3Client || globalS3.__arsipkuS3Key !== cacheKey) {
    globalS3.__arsipkuS3Client = new S3Client({
      region,
      endpoint,
      forcePathStyle: !isR2,
      credentials: { accessKeyId, secretAccessKey },
    });
    globalS3.__arsipkuS3Key = cacheKey;
  }

  return { client: globalS3.__arsipkuS3Client, bucket };
}

function getFilesDir(): string {
  return path.join(getDataDir(), "files");
}

function toObjectKey(storageKey: string): string {
  return `files/${path.basename(storageKey)}`;
}

export async function savePrivateFile(buffer: Buffer, ext: string): Promise<string> {
  const safeExt = ext.replace(/[^a-zA-Z0-9.]/g, "").slice(0, 12) || ".bin";
  const storageKey = `${crypto.randomUUID()}${safeExt.startsWith(".") ? safeExt : `.${safeExt}`}`;

  if (getStorageProvider() !== "local") {
    const { client, bucket } = getS3Target();
    await client.send(
      new PutObjectCommand({
        Bucket: bucket,
        Key: toObjectKey(storageKey),
        Body: buffer,
      })
    );
    globalS3.__arsipkuStorageUsage = undefined;
    return storageKey;
  }

  const dir = getFilesDir();
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  const fullPath = path.join(dir, storageKey);
  fs.writeFileSync(fullPath, buffer);
  return storageKey;
}

export async function readPrivateFile(storageKey: string): Promise<Buffer | null> {
  const safeKey = path.basename(storageKey);

  if (getStorageProvider() !== "local") {
    const { client, bucket } = getS3Target();
    try {
      const res = await client.send(
        new GetObjectCommand({
          Bucket: bucket,
          Key: toObjectKey(safeKey),
        })
      );
      if (!res.Body) return null;
      const bytes = await res.Body.transformToByteArray();
      return Buffer.from(bytes);
    } catch {
      return null;
    }
  }

  const fullPath = path.join(getFilesDir(), safeKey);
  if (!fs.existsSync(fullPath)) return null;
  return fs.readFileSync(fullPath);
}

export async function deletePrivateFile(storageKey: string): Promise<void> {
  const safeKey = path.basename(storageKey);

  if (getStorageProvider() !== "local") {
    const { client, bucket } = getS3Target();
    await client
      .send(
        new DeleteObjectCommand({
          Bucket: bucket,
          Key: toObjectKey(safeKey),
        })
      )
      .catch(() => {});
    globalS3.__arsipkuStorageUsage = undefined;
    return;
  }

  const fullPath = path.join(getFilesDir(), safeKey);
  if (fs.existsSync(fullPath)) {
    fs.unlinkSync(fullPath);
  }
}

export async function getPrivateStorageUsedBytes(): Promise<number> {
  if (getStorageProvider() !== "local") {
    const { client, bucket } = getS3Target();
    const cacheKey = globalS3.__arsipkuS3Key || bucket;
    const cached = globalS3.__arsipkuStorageUsage;
    if (cached && cached.cacheKey === cacheKey && Date.now() < cached.expiresAt) {
      return cached.bytes;
    }

    let total = 0;
    let continuationToken: string | undefined = undefined;
    do {
      const res: ListObjectsV2CommandOutput = await client.send(
        new ListObjectsV2Command({
          Bucket: bucket,
          Prefix: "files/",
          ContinuationToken: continuationToken,
        })
      );
      for (const obj of res.Contents || []) {
        total += obj.Size || 0;
      }
      continuationToken = res.IsTruncated ? res.NextContinuationToken : undefined;
    } while (continuationToken);
    globalS3.__arsipkuStorageUsage = {
      cacheKey,
      bytes: total,
      expiresAt: Date.now() + STORAGE_USAGE_CACHE_TTL_MS,
    };
    return total;
  }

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
