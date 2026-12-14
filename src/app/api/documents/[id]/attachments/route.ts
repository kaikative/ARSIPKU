import crypto from "crypto";
import path from "path";
import { NextRequest } from "next/server";
import { z } from "zod";
import { getActorFromRequest } from "@/lib/auth/session";
import { canUpdateDocument } from "@/lib/db/rls";
import { readDatabase, updateDatabase } from "@/lib/db/store";
import {
  createSignedFileUrl,
  deletePrivateFile,
  savePrivateFile,
} from "@/lib/storage/privateFiles";
import { jsonError, jsonOk } from "@/lib/http";

const ALLOWED_MIME_PREFIXES = ["image/jpeg", "image/png", "image/webp", "application/pdf"];
const MAX_FILE_BYTES = 15 * 1024 * 1024;

const reorderSchema = z.object({
  attachmentIds: z.array(z.string().min(1)).min(1),
});

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { actor } = await getActorFromRequest(req);
  if (!actor) return jsonError("Silakan login terlebih dahulu.", 401);

  const { id } = await context.params;
  const db = await readDatabase();
  const doc = db.documents.find((d) => d.id === id);
  if (!doc) return jsonError("Dokumen tidak ditemukan.", 404);
  if (!canUpdateDocument(actor, doc)) {
    return jsonError("Anda tidak memiliki izin menambah lampiran pada dokumen ini.", 403);
  }

  const formData = await req.formData().catch(() => null);
  if (!formData) return jsonError("Format unggahan harus multipart/form-data.", 400);

  const files = formData
    .getAll("files")
    .filter((entry): entry is File => entry instanceof File);

  if (files.length === 0) {
    return jsonError("Pilih minimal satu file gambar atau PDF.", 400);
  }

  for (const file of files) {
    if (!ALLOWED_MIME_PREFIXES.includes(file.type)) {
      return jsonError(
        `Tipe file ${file.type || "tidak dikenal"} tidak didukung. Gunakan JPG, PNG, WebP, atau PDF.`,
        400
      );
    }
    if (file.size > MAX_FILE_BYTES) {
      return jsonError("Ukuran per file maksimal 15 MB.", 400);
    }
  }

  const uploadedMeta: Array<{
    storageKey: string;
    fileName: string;
    mimeType: string;
    sizeBytes: number;
  }> = [];

  for (const file of files) {
    const buffer = Buffer.from(await file.arrayBuffer());
    const ext =
      path.extname(file.name) ||
      (file.type === "application/pdf" ? ".pdf" : ".jpg");
    const storageKey = await savePrivateFile(buffer, ext);
    uploadedMeta.push({
      storageKey,
      fileName: path.basename(file.name) || `lampiran${ext}`,
      mimeType: file.type,
      sizeBytes: buffer.byteLength,
    });
  }

  const now = new Date().toISOString();
  const created = await updateDatabase((state) => {
    const existing = state.attachments.filter((a) => a.documentId === id);
    let nextOrder = existing.reduce(
      (max, a) => (a.pageOrder >= max ? a.pageOrder + 1 : max),
      0
    );

    const added = uploadedMeta.map((meta) => {
      const att = {
        id: crypto.randomUUID(),
        documentId: id,
        storageKey: meta.storageKey,
        fileName: meta.fileName,
        mimeType: meta.mimeType,
        sizeBytes: meta.sizeBytes,
        pageOrder: nextOrder++,
        createdAt: now,
      };
      state.attachments.push(att);
      return {
        ...att,
        previewUrl: createSignedFileUrl(att.id, actor.id, "preview"),
        downloadUrl: createSignedFileUrl(att.id, actor.id, "download"),
      };
    });

    const targetDoc = state.documents.find((d) => d.id === id);
    if (targetDoc) targetDoc.updatedAt = now;

    return added;
  });

  return jsonOk({ attachments: created }, 201);
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { actor } = await getActorFromRequest(req);
  if (!actor) return jsonError("Silakan login terlebih dahulu.", 401);

  const { id } = await context.params;
  const body = await req.json().catch(() => null);
  const parsed = reorderSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError("Urutan lampiran tidak valid.", 400);
  }

  const result = await updateDatabase((state) => {
    const doc = state.documents.find((d) => d.id === id);
    if (!doc) return { error: "Dokumen tidak ditemukan.", status: 404 as const };
    if (!canUpdateDocument(actor, doc)) {
      return { error: "Anda tidak memiliki izin mengubah urutan lampiran.", status: 403 as const };
    }

    const orderMap = new Map<string, number>();
    parsed.data.attachmentIds.forEach((attId, idx) => orderMap.set(attId, idx));

    const updated = state.attachments
      .filter((a) => a.documentId === id)
      .map((a) => {
        const newOrder = orderMap.get(a.id);
        if (newOrder !== undefined) a.pageOrder = newOrder;
        return a;
      })
      .sort((a, b) => a.pageOrder - b.pageOrder);

    doc.updatedAt = new Date().toISOString();
    return { attachments: updated };
  });

  if ("error" in result) {
    return jsonError(result.error || "Gagal mengatur urutan", result.status);
  }
  return jsonOk({ attachments: result.attachments });
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { actor } = await getActorFromRequest(req);
  if (!actor) return jsonError("Silakan login terlebih dahulu.", 401);

  const { id } = await context.params;
  const attachmentId = req.nextUrl.searchParams.get("attachmentId");
  if (!attachmentId) return jsonError("attachmentId wajib disertakan.", 400);

  const result = await updateDatabase((state) => {
    const doc = state.documents.find((d) => d.id === id);
    if (!doc) return { error: "Dokumen tidak ditemukan.", status: 404 as const };
    if (!canUpdateDocument(actor, doc)) {
      return {
        error: "Anda tidak memiliki izin menghapus lampiran dokumen ini.",
        status: 403 as const,
      };
    }

    const idx = state.attachments.findIndex(
      (a) => a.id === attachmentId && a.documentId === id
    );
    if (idx === -1) return { error: "Lampiran tidak ditemukan.", status: 404 as const };
    const [target] = state.attachments.splice(idx, 1);
    doc.updatedAt = new Date().toISOString();
    return { removed: target };
  });

  if ("error" in result) {
    return jsonError(result.error || "Gagal menghapus lampiran", result.status);
  }
  await deletePrivateFile(result.removed.storageKey);
  return jsonOk({ ok: true });
}
