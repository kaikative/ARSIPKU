import { NextRequest } from "next/server";
import { z } from "zod";
import { getActorFromRequest } from "@/lib/auth/session";
import { canListDocumentMetadata, canManageMembers } from "@/lib/db/rls";
import { readDatabase, sanitizeMember, updateDatabase } from "@/lib/db/store";
import { jsonError, jsonOk } from "@/lib/http";

const updateMemberSchema = z.object({
  fullName: z.string().min(2).optional(),
  relationship: z.string().min(1).optional(),
  birthDate: z.string().nullable().optional(),
  role: z.enum(["admin", "member"]).optional(),
});

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { actor } = await getActorFromRequest(req);
  if (!actor) return jsonError("Silakan login terlebih dahulu.", 401);

  const { id } = await context.params;
  const db = await readDatabase();
  const target = db.familyMembers.find((m) => m.id === id);
  if (!target) return jsonError("Profil anggota tidak ditemukan.", 404);

  const documents = db.documents.filter(
    (doc) => doc.ownerId === id && canListDocumentMetadata(actor, doc)
  );

  return jsonOk({ member: sanitizeMember(target), documents });
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { actor } = await getActorFromRequest(req);
  if (!actor) return jsonError("Silakan login terlebih dahulu.", 401);
  if (!canManageMembers(actor)) {
    return jsonError("Hanya Admin Keluarga yang dapat mengubah data anggota.", 403);
  }

  const { id } = await context.params;
  const body = await req.json().catch(() => null);
  const parsed = updateMemberSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(parsed.error.issues[0]?.message || "Data anggota tidak valid", 400);
  }

  const result = await updateDatabase((state) => {
    const member = state.familyMembers.find((m) => m.id === id);
    if (!member) return { error: "Anggota tidak ditemukan.", status: 404 as const };

    if (parsed.data.role === "member" && member.role === "admin") {
      const adminCount = state.familyMembers.filter(
        (m) => m.hasLogin && m.role === "admin"
      ).length;
      if (adminCount <= 1) {
        return { error: "Minimal harus ada satu Admin Keluarga aktif.", status: 400 as const };
      }
    }

    if (parsed.data.fullName !== undefined) member.fullName = parsed.data.fullName.trim();
    if (parsed.data.relationship !== undefined) {
      member.relationship = parsed.data.relationship.trim();
    }
    if (parsed.data.birthDate !== undefined) member.birthDate = parsed.data.birthDate;
    if (parsed.data.role !== undefined && member.hasLogin) {
      member.role = parsed.data.role;
    }
    member.updatedAt = new Date().toISOString();
    return { member };
  });

  if ("error" in result) {
    return jsonError(result.error || "Gagal memperbarui anggota", result.status);
  }
  return jsonOk({ member: sanitizeMember(result.member) });
}
