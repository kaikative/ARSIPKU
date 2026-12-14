import crypto from "crypto";
import { NextRequest } from "next/server";
import { z } from "zod";
import { DEFAULT_REMINDER_OFFSETS } from "@/lib/constants";
import { recordActivity } from "@/lib/audit/activityLog";
import { getActorFromRequest } from "@/lib/auth/session";
import { canCreateDocument, canListDocumentMetadata } from "@/lib/db/rls";
import { readDatabase, updateDatabase } from "@/lib/db/store";
import { getExpiryStatus, matchesDocumentFilter } from "@/lib/documents/query";
import { jsonError, jsonOk } from "@/lib/http";

const createDocumentSchema = z.object({
  title: z.string().min(2, "Judul dokumen minimal 2 karakter"),
  documentNumber: z.string().default(""),
  categoryId: z.string().min(1, "Kategori wajib dipilih"),
  ownerId: z.string().min(1, "Pemilik wajib dipilih"),
  assetId: z.string().nullable().optional(),
  physicalLocation: z.string().default(""),
  issueDate: z.string().nullable().optional(),
  expiryDate: z.string().nullable().optional(),
  renewalCycle: z
    .enum(["none", "annual", "five_year", "custom_months"])
    .default("none"),
  customRenewalMonths: z.number().int().min(1).max(120).nullable().optional(),
  reminderOffsets: z.array(z.number().int().min(0)).optional(),
  tags: z.array(z.string()).default([]),
  notes: z.string().default(""),
  visibility: z
    .enum(["family_shared", "owner_only", "vault_only"])
    .default("family_shared"),
  isVault: z.boolean().default(false),
  isEmergencyOffline: z.boolean().default(false),
});

export async function GET(req: NextRequest) {
  const { actor, db: actorDb } = await getActorFromRequest(req);
  if (!actor) return jsonError("Silakan login terlebih dahulu.", 401);

  const sp = req.nextUrl.searchParams;
  const query = {
    q: sp.get("q"),
    categoryId: sp.get("categoryId"),
    ownerId: sp.get("ownerId"),
    assetId: sp.get("assetId"),
    expiryStatus: sp.get("expiryStatus"),
    vaultOnly: sp.get("vaultOnly") === "1",
    emergencyOnly: sp.get("emergencyOnly") === "1",
  };

  const db = actorDb ?? (await readDatabase());
  const attachmentCountMap = new Map<string, number>();
  for (const att of db.attachments) {
    attachmentCountMap.set(
      att.documentId,
      (attachmentCountMap.get(att.documentId) || 0) + 1
    );
  }

  const documents = db.documents
    .filter((doc) => canListDocumentMetadata(actor, doc))
    .filter((doc) => matchesDocumentFilter(doc, query))
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    .map((doc) => ({
      ...doc,
      attachmentCount: attachmentCountMap.get(doc.id) || 0,
      expiryStatus: getExpiryStatus(doc.expiryDate),
    }));

  return jsonOk({ documents });
}

export async function POST(req: NextRequest) {
  const { actor } = await getActorFromRequest(req);
  if (!actor) return jsonError("Silakan login terlebih dahulu.", 401);

  const body = await req.json().catch(() => null);
  const parsed = createDocumentSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(parsed.error.issues[0]?.message || "Data dokumen tidak valid", 400);
  }

  const isVault = parsed.data.isVault || parsed.data.visibility === "vault_only";
  const visibility = isVault ? "vault_only" : parsed.data.visibility;

  if (!canCreateDocument(actor, { isVault, visibility })) {
    return jsonError(
      "Hanya Admin Keluarga yang dapat menyimpan dokumen ke Brankas.",
      403
    );
  }

  const now = new Date().toISOString();
  const result = await updateDatabase((state) => {
    const categoryExists = state.categories.some((c) => c.id === parsed.data.categoryId);
    if (!categoryExists) return { error: "Kategori tidak ditemukan.", status: 400 as const };

    const ownerExists = state.familyMembers.some((m) => m.id === parsed.data.ownerId);
    if (!ownerExists) return { error: "Pemilik tidak ditemukan.", status: 400 as const };

    if (parsed.data.assetId) {
      const assetExists = state.assets.some((a) => a.id === parsed.data.assetId);
      if (!assetExists) return { error: "Aset tidak ditemukan.", status: 400 as const };
    }

    const doc = {
      id: crypto.randomUUID(),
      title: parsed.data.title.trim(),
      documentNumber: parsed.data.documentNumber.trim(),
      categoryId: parsed.data.categoryId,
      ownerId: parsed.data.ownerId,
      assetId: parsed.data.assetId || null,
      physicalLocation: parsed.data.physicalLocation.trim(),
      issueDate: parsed.data.issueDate || null,
      expiryDate: parsed.data.expiryDate || null,
      renewalCycle: parsed.data.renewalCycle,
      customRenewalMonths: parsed.data.customRenewalMonths ?? null,
      reminderOffsets: parsed.data.reminderOffsets?.length
        ? parsed.data.reminderOffsets
        : DEFAULT_REMINDER_OFFSETS,
      tags: parsed.data.tags.map((t) => t.trim()).filter(Boolean),
      notes: parsed.data.notes.trim(),
      visibility,
      isVault,
      isEmergencyOffline: isVault ? false : parsed.data.isEmergencyOffline,
      createdBy: actor.id,
      createdAt: now,
      updatedAt: now,
    };

    state.documents.push(doc);
    recordActivity(state, {
      actor,
      action: "document.create",
      targetType: "document",
      targetId: doc.id,
      targetLabel: doc.title,
      detail: doc.isVault ? "Disimpan di Brankas PIN" : `Visibilitas: ${doc.visibility}`,
    });
    return { doc };
  });

  if ("error" in result) {
    return jsonError(result.error || "Gagal menyimpan dokumen", result.status);
  }

  return jsonOk({ document: result.doc }, 201);
}
