import { NextRequest } from "next/server";
import { z } from "zod";
import { recordActivity } from "@/lib/audit/activityLog";
import { getActorFromRequest } from "@/lib/auth/session";
import {
  canDeleteDocument,
  canReadDocument,
  canUpdateDocument,
} from "@/lib/db/rls";
import { readDatabase, updateDatabase } from "@/lib/db/store";
import { createSignedFileUrl, deletePrivateFile } from "@/lib/storage/privateFiles";
import { getExpiryStatus } from "@/lib/documents/query";
import { jsonError, jsonOk } from "@/lib/http";

const updateDocumentSchema = z.object({
  title: z.string().min(2).optional(),
  documentNumber: z.string().optional(),
  categoryId: z.string().min(1).optional(),
  ownerId: z.string().min(1).optional(),
  assetId: z.string().nullable().optional(),
  physicalLocation: z.string().optional(),
  issueDate: z.string().nullable().optional(),
  expiryDate: z.string().nullable().optional(),
  renewalCycle: z.enum(["none", "annual", "five_year", "custom_months"]).optional(),
  customRenewalMonths: z.number().int().min(1).max(120).nullable().optional(),
  reminderOffsets: z.array(z.number().int().min(0)).optional(),
  tags: z.array(z.string()).optional(),
  notes: z.string().optional(),
  visibility: z.enum(["family_shared", "owner_only", "vault_only"]).optional(),
  isVault: z.boolean().optional(),
  isEmergencyOffline: z.boolean().optional(),
});

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { actor, vaultUnlocked } = await getActorFromRequest(req);
  if (!actor) return jsonError("Silakan login terlebih dahulu.", 401);

  const { id } = await context.params;
  const db = await readDatabase();
  const doc = db.documents.find((d) => d.id === id);
  if (!doc) return jsonError("Dokumen tidak ditemukan.", 404);

  if (!canReadDocument(actor, doc, { vaultUnlocked })) {
    if (actor.role === "admin" && (doc.isVault || doc.visibility === "vault_only") && !vaultUnlocked) {
      return jsonError("Dokumen berada di Brankas. Masukkan PIN Brankas untuk membukanya.", 403);
    }
    return jsonError("Anda tidak memiliki izin melihat dokumen ini.", 403);
  }

  const attachments = db.attachments
    .filter((a) => a.documentId === id)
    .sort((a, b) => a.pageOrder - b.pageOrder)
    .map((a) => ({
      ...a,
      previewUrl: createSignedFileUrl(a.id, actor.id, "preview"),
      downloadUrl: createSignedFileUrl(a.id, actor.id, "download"),
    }));

  return jsonOk({
    document: {
      ...doc,
      expiryStatus: getExpiryStatus(doc.expiryDate),
    },
    attachments,
  });
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { actor } = await getActorFromRequest(req);
  if (!actor) return jsonError("Silakan login terlebih dahulu.", 401);

  const { id } = await context.params;
  const body = await req.json().catch(() => null);
  const parsed = updateDocumentSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(parsed.error.issues[0]?.message || "Data pembaruan tidak valid", 400);
  }

  const result = await updateDatabase((state) => {
    const doc = state.documents.find((d) => d.id === id);
    if (!doc) return { error: "Dokumen tidak ditemukan.", status: 404 as const };
    if (!canUpdateDocument(actor, doc)) {
      return { error: "Anda tidak memiliki izin mengubah dokumen ini.", status: 403 as const };
    }

    if (
      actor.role !== "admin" &&
      (parsed.data.isVault === true || parsed.data.visibility === "vault_only")
    ) {
      return {
        error: "Hanya Admin Keluarga yang dapat memindahkan dokumen ke Brankas.",
        status: 403 as const,
      };
    }

    if (parsed.data.title !== undefined) doc.title = parsed.data.title.trim();
    if (parsed.data.documentNumber !== undefined) {
      doc.documentNumber = parsed.data.documentNumber.trim();
    }
    if (parsed.data.categoryId !== undefined) doc.categoryId = parsed.data.categoryId;
    if (parsed.data.ownerId !== undefined) doc.ownerId = parsed.data.ownerId;
    if (parsed.data.assetId !== undefined) doc.assetId = parsed.data.assetId || null;
    if (parsed.data.physicalLocation !== undefined) {
      doc.physicalLocation = parsed.data.physicalLocation.trim();
    }
    if (parsed.data.issueDate !== undefined) doc.issueDate = parsed.data.issueDate;
    if (parsed.data.expiryDate !== undefined) doc.expiryDate = parsed.data.expiryDate;
    if (parsed.data.renewalCycle !== undefined) doc.renewalCycle = parsed.data.renewalCycle;
    if (parsed.data.customRenewalMonths !== undefined) {
      doc.customRenewalMonths = parsed.data.customRenewalMonths;
    }
    if (parsed.data.reminderOffsets !== undefined) {
      doc.reminderOffsets = parsed.data.reminderOffsets;
    }
    if (parsed.data.tags !== undefined) {
      doc.tags = parsed.data.tags.map((t) => t.trim()).filter(Boolean);
    }
    if (parsed.data.notes !== undefined) doc.notes = parsed.data.notes.trim();

    if (parsed.data.isVault !== undefined) {
      doc.isVault = parsed.data.isVault;
      doc.visibility = parsed.data.isVault
        ? "vault_only"
        : parsed.data.visibility && parsed.data.visibility !== "vault_only"
          ? parsed.data.visibility
          : "family_shared";
    } else if (parsed.data.visibility !== undefined) {
      doc.visibility = parsed.data.visibility;
      doc.isVault = parsed.data.visibility === "vault_only";
    }

    if (parsed.data.isEmergencyOffline !== undefined) {
      doc.isEmergencyOffline = doc.isVault ? false : parsed.data.isEmergencyOffline;
    }

    doc.updatedAt = new Date().toISOString();
    recordActivity(state, {
      actor,
      action: "document.update",
      targetType: "document",
      targetId: doc.id,
      targetLabel: doc.title,
      detail: doc.isVault ? "Dokumen Brankas diperbarui" : "Metadata diperbarui",
    });
    return { doc };
  });

  if ("error" in result) {
    return jsonError(result.error || "Gagal memperbarui dokumen", result.status);
  }
  return jsonOk({ document: result.doc });
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { actor } = await getActorFromRequest(req);
  if (!actor) return jsonError("Silakan login terlebih dahulu.", 401);
  if (!canDeleteDocument(actor)) {
    return jsonError("Hanya Admin Keluarga yang dapat menghapus dokumen permanen.", 403);
  }

  const { id } = await context.params;

  const deleted = await updateDatabase((state) => {
    const idx = state.documents.findIndex((d) => d.id === id);
    if (idx === -1) return null;

    const [removedDoc] = state.documents.splice(idx, 1);
    const removedAttachments = state.attachments.filter((a) => a.documentId === id);
    state.attachments = state.attachments.filter((a) => a.documentId !== id);
    state.reminderLogs = state.reminderLogs.filter((r) => r.documentId !== id);
    for (const bundle of state.shareBundles) {
      bundle.documentIds = bundle.documentIds.filter((docId) => docId !== id);
    }
    recordActivity(state, {
      actor,
      action: "document.delete",
      targetType: "document",
      targetId: id,
      targetLabel: removedDoc.title,
      detail: `${removedAttachments.length} lampiran dihapus`,
    });
    return removedAttachments;
  });

  if (!deleted) return jsonError("Dokumen tidak ditemukan.", 404);
  for (const att of deleted) {
    await deletePrivateFile(att.storageKey);
  }
  return jsonOk({ ok: true });
}
