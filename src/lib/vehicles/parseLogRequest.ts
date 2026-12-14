import path from "path";
import type { NextRequest } from "next/server";
import { savePrivateFile } from "@/lib/storage/privateFiles";

const ALLOWED_RECEIPT_MIMES = ["image/jpeg", "image/png", "image/webp", "application/pdf"];
const MAX_RECEIPT_BYTES = 15 * 1024 * 1024;

export interface ParsedReceiptPayload {
  body: unknown;
  receipt: {
    storageKey: string;
    fileName: string;
    mimeType: string;
  } | null;
  error?: string;
}

/** Membaca body JSON atau multipart/form-data (payload JSON + file foto nota opsional). */
export async function parseLogWithOptionalReceipt(
  req: NextRequest
): Promise<ParsedReceiptPayload> {
  const contentType = req.headers.get("content-type") || "";
  if (contentType.includes("multipart/form-data")) {
    const formData = await req.formData().catch(() => null);
    if (!formData) {
      return { body: null, receipt: null, error: "Format multipart tidak valid." };
    }
    const rawPayload = formData.get("payload");
    let body: unknown = null;
    if (typeof rawPayload === "string") {
      try {
        body = JSON.parse(rawPayload);
      } catch {
        return { body: null, receipt: null, error: "Format JSON payload tidak valid." };
      }
    }
    const file = formData.get("receipt");
    if (file instanceof File && file.size > 0) {
      if (!ALLOWED_RECEIPT_MIMES.includes(file.type)) {
        return {
          body: null,
          receipt: null,
          error: "Format foto nota harus JPG, PNG, WebP, atau PDF.",
        };
      }
      if (file.size > MAX_RECEIPT_BYTES) {
        return {
          body: null,
          receipt: null,
          error: "Ukuran foto nota maksimal 15 MB.",
        };
      }
      const buffer = Buffer.from(await file.arrayBuffer());
      const ext =
        path.extname(file.name) ||
        (file.type === "application/pdf" ? ".pdf" : ".jpg");
      const storageKey = await savePrivateFile(buffer, ext);
      return {
        body,
        receipt: {
          storageKey,
          fileName: path.basename(file.name) || `nota${ext}`,
          mimeType: file.type,
        },
      };
    }
    return { body, receipt: null };
  }

  const body = await req.json().catch(() => null);
  return { body, receipt: null };
}
