import path from "path";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getActorFromRequest } from "@/lib/auth/session";
import { canReadDocument } from "@/lib/db/rls";
import { readDatabase } from "@/lib/db/store";
import { readPrivateFile } from "@/lib/storage/privateFiles";
import { applyDynamicWatermark } from "@/lib/watermark/applyWatermark";
import { jsonError } from "@/lib/http";

const watermarkSchema = z.object({
  attachmentId: z.string().min(1),
  watermarkText: z
    .string()
    .min(3, "Teks watermark minimal 3 karakter")
    .max(120, "Teks watermark maksimal 120 karakter"),
});

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { actor, vaultUnlocked } = await getActorFromRequest(req);
  if (!actor) return jsonError("Silakan login terlebih dahulu.", 401);

  const { id } = await context.params;
  const body = await req.json().catch(() => null);
  const parsed = watermarkSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(parsed.error.issues[0]?.message || "Input watermark tidak valid", 400);
  }

  const db = await readDatabase();
  const doc = db.documents.find((d) => d.id === id);
  if (!doc) return jsonError("Dokumen tidak ditemukan.", 404);
  if (!canReadDocument(actor, doc, { vaultUnlocked })) {
    return jsonError("Anda tidak memiliki izin mengunduh dokumen ini.", 403);
  }

  const attachment = db.attachments.find(
    (a) => a.id === parsed.data.attachmentId && a.documentId === id
  );
  if (!attachment) return jsonError("Lampiran tidak ditemukan.", 404);

  const rawBytes = await readPrivateFile(attachment.storageKey);
  if (!rawBytes) return jsonError("Berkas fisik tidak ditemukan.", 404);

  const watermarked = await applyDynamicWatermark(
    rawBytes,
    attachment.mimeType,
    parsed.data.watermarkText
  );

  const baseName = path.basename(
    attachment.fileName,
    path.extname(attachment.fileName)
  );
  const outName = `watermark-${baseName}${watermarked.extension}`.replace(/["\r\n]/g, "_");

  return new NextResponse(new Uint8Array(watermarked.bytes), {
    status: 200,
    headers: {
      "Content-Type": watermarked.mimeType,
      "Content-Disposition": `attachment; filename="${outName}"`,
      "Cache-Control": "private, no-store, max-age=0",
    },
  });
}
