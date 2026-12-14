import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { recordActivity } from "@/lib/audit/activityLog";
import { getActorFromRequest } from "@/lib/auth/session";
import { canReadDocument } from "@/lib/db/rls";
import { readDatabase, updateDatabase } from "@/lib/db/store";
import { jsonError } from "@/lib/http";
import { mergeAttachmentsToPdf, type MergeAttachmentInput } from "@/lib/pdf/mergeDocuments";
import { readPrivateFile } from "@/lib/storage/privateFiles";

const mergePdfSchema = z.object({
  documentIds: z
    .array(z.string().min(1))
    .min(1, "Pilih minimal 1 dokumen untuk digabungkan.")
    .max(30, "Maksimal 30 dokumen dalam satu kali penggabungan."),
  watermarkText: z
    .string()
    .max(120, "Teks watermark maksimal 120 karakter.")
    .optional(),
  fileName: z.string().max(80).optional(),
  inline: z.boolean().optional(),
});

function sanitizeOutputFileName(raw?: string): string {
  const base = (raw || "gabungan-arsipku")
    .replace(/\.pdf$/i, "")
    .replace(/[^a-zA-Z0-9._-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 64);
  return `${base || "gabungan-arsipku"}.pdf`;
}

export async function POST(req: NextRequest) {
  const { actor, vaultUnlocked } = await getActorFromRequest(req);
  if (!actor) return jsonError("Silakan login terlebih dahulu.", 401);

  const body = await req.json().catch(() => null);
  const parsed = mergePdfSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(parsed.error.issues[0]?.message || "Input penggabungan PDF tidak valid.", 400);
  }

  const orderedUniqueIds: string[] = [];
  const seen = new Set<string>();
  for (const id of parsed.data.documentIds) {
    if (!seen.has(id)) {
      seen.add(id);
      orderedUniqueIds.push(id);
    }
  }

  const db = await readDatabase();
  const attachmentsToMerge: MergeAttachmentInput[] = [];

  for (const docId of orderedUniqueIds) {
    const doc = db.documents.find((d) => d.id === docId);
    if (!doc) {
      return jsonError(`Dokumen tidak ditemukan (${docId}).`, 404);
    }
    if (!canReadDocument(actor, doc, { vaultUnlocked })) {
      return jsonError(
        `Anda tidak memiliki izin menggabungkan dokumen "${doc.title}".`,
        403
      );
    }

    const docAttachments = db.attachments
      .filter((a) => a.documentId === doc.id)
      .sort((a, b) => a.pageOrder - b.pageOrder);

    for (const att of docAttachments) {
      const bytes = await readPrivateFile(att.storageKey);
      if (bytes) {
        attachmentsToMerge.push({
          bytes,
          mimeType: att.mimeType,
          fileName: att.fileName,
        });
      }
    }
  }

  if (attachmentsToMerge.length === 0) {
    return jsonError(
      "Dokumen terpilih belum memiliki lampiran yang dapat digabungkan.",
      400
    );
  }

  const result = await mergeAttachmentsToPdf(attachmentsToMerge, {
    watermarkText: parsed.data.watermarkText,
  });

  const outName = sanitizeOutputFileName(parsed.data.fileName);
  const disposition = parsed.data.inline ? "inline" : "attachment";

  await updateDatabase((state) => {
    recordActivity(state, {
      actor,
      action: "document.merge_pdf",
      targetType: "document_bundle",
      targetId: null,
      targetLabel: outName,
      detail: `${orderedUniqueIds.length} dokumen digabung (${result.pageCount} halaman)${parsed.data.watermarkText?.trim() ? " dengan watermark" : ""}`,
    });
  });

  return new NextResponse(new Uint8Array(result.bytes), {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `${disposition}; filename="${outName}"`,
      "Cache-Control": "private, no-store, max-age=0",
      "X-Page-Count": String(result.pageCount),
    },
  });
}
