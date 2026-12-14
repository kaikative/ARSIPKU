import path from "path";
import { NextRequest, NextResponse } from "next/server";
import { verifySignedPayload, type SignedPayload } from "@/lib/crypto";
import { readDatabase } from "@/lib/db/store";
import { readPrivateFile } from "@/lib/storage/privateFiles";
import { applyDynamicWatermark } from "@/lib/watermark/applyWatermark";
import { jsonError } from "@/lib/http";

interface ShareUnlockPayload extends SignedPayload {
  bundleToken: string;
}

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ token: string; attachmentId: string }> }
) {
  const { token, attachmentId } = await context.params;
  const db = await readDatabase();
  const bundle = db.shareBundles.find((b) => b.token === token);

  if (!bundle) return jsonError("Tautan berbagi tidak ditemukan.", 404);
  if (bundle.revokedAt) return jsonError("Tautan berbagi sudah dicabut.", 410);
  if (new Date(bundle.expiresAt).getTime() < Date.now()) {
    return jsonError("Tautan berbagi sudah kedaluwarsa.", 410);
  }

  if (bundle.passwordHash) {
    const accessParam = req.nextUrl.searchParams.get("access");
    const verified = verifySignedPayload<ShareUnlockPayload>(accessParam);
    if (!verified || verified.bundleToken !== token) {
      return jsonError("Verifikasi password diperlukan untuk mengunduh berkas ini.", 403);
    }
  }

  const attachment = db.attachments.find((a) => a.id === attachmentId);
  if (!attachment || !bundle.documentIds.includes(attachment.documentId)) {
    return jsonError("Lampiran tidak termasuk dalam paket berkas ini.", 404);
  }

  const rawBytes = await readPrivateFile(attachment.storageKey);
  if (!rawBytes) return jsonError("Berkas fisik tidak ditemukan.", 404);

  const watermarked = await applyDynamicWatermark(
    rawBytes,
    attachment.mimeType,
    bundle.watermarkText
  );

  const baseName = path.basename(
    attachment.fileName,
    path.extname(attachment.fileName)
  );
  const outName = `share-${baseName}${watermarked.extension}`.replace(/["\r\n]/g, "_");

  return new NextResponse(new Uint8Array(watermarked.bytes), {
    status: 200,
    headers: {
      "Content-Type": watermarked.mimeType,
      "Content-Disposition": `inline; filename="${outName}"`,
      "Cache-Control": "private, no-store, max-age=0",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
