import crypto from "crypto";
import { NextRequest } from "next/server";
import { z } from "zod";
import { getActorFromRequest } from "@/lib/auth/session";
import { canManageMembers } from "@/lib/db/rls";
import { readDatabase, sanitizeMember, updateDatabase } from "@/lib/db/store";
import { jsonError, jsonOk } from "@/lib/http";

const createProfileSchema = z.object({
  fullName: z.string().min(2, "Nama lengkap minimal 2 karakter"),
  relationship: z.string().min(1, "Hubungan keluarga wajib diisi"),
  birthDate: z.string().nullable().optional(),
  email: z.string().email().nullable().optional(),
});

export async function GET(req: NextRequest) {
  const { actor, db: actorDb } = await getActorFromRequest(req);
  if (!actor) return jsonError("Silakan login terlebih dahulu.", 401);

  const db = actorDb ?? (await readDatabase());
  const members = db.familyMembers.map(sanitizeMember);
  return jsonOk({ members });
}

export async function POST(req: NextRequest) {
  const { actor } = await getActorFromRequest(req);
  if (!actor) return jsonError("Silakan login terlebih dahulu.", 401);
  if (!canManageMembers(actor)) {
    return jsonError("Hanya Admin Keluarga yang dapat menambah profil anggota.", 403);
  }

  const body = await req.json().catch(() => null);
  const parsed = createProfileSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(parsed.error.issues[0]?.message || "Data anggota tidak valid", 400);
  }

  const now = new Date().toISOString();
  const profile = await updateDatabase((state) => {
    const item = {
      id: crypto.randomUUID(),
      email: parsed.data.email ? parsed.data.email.trim().toLowerCase() : null,
      passwordHash: null,
      fullName: parsed.data.fullName.trim(),
      relationship: parsed.data.relationship.trim(),
      birthDate: parsed.data.birthDate || null,
      role: "member" as const,
      hasLogin: false,
      createdAt: now,
      updatedAt: now,
    };
    state.familyMembers.push(item);
    return item;
  });

  return jsonOk({ member: sanitizeMember(profile) }, 201);
}
