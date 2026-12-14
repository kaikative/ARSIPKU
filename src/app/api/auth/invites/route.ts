import crypto from "crypto";
import { NextRequest } from "next/server";
import { z } from "zod";
import { getActorFromRequest } from "@/lib/auth/session";
import { generateToken, sha256Hex } from "@/lib/crypto";
import { readDatabase, updateDatabase } from "@/lib/db/store";
import { jsonError, jsonOk } from "@/lib/http";

const inviteSchema = z.object({
  email: z.string().email("Format email tidak valid"),
  fullName: z.string().min(2, "Nama lengkap minimal 2 karakter"),
  relationship: z.string().min(1).default("Anggota Keluarga"),
  role: z.enum(["admin", "member"]).default("member"),
  expiresInDays: z.number().int().min(1).max(30).default(7),
});

export async function GET(req: NextRequest) {
  const { actor } = await getActorFromRequest(req);
  if (!actor) return jsonError("Silakan login terlebih dahulu.", 401);
  if (actor.role !== "admin") {
    return jsonError("Hanya Admin Keluarga yang dapat mengelola undangan.", 403);
  }

  const db = await readDatabase();
  const invites = db.invites.map(({ tokenHash: _hash, ...rest }) => rest);
  return jsonOk({ invites });
}

export async function POST(req: NextRequest) {
  const { actor } = await getActorFromRequest(req);
  if (!actor) return jsonError("Silakan login terlebih dahulu.", 401);
  if (actor.role !== "admin") {
    return jsonError("Hanya Admin Keluarga yang dapat mengundang anggota baru.", 403);
  }

  const body = await req.json().catch(() => null);
  const parsed = inviteSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(parsed.error.issues[0]?.message || "Data undangan tidak valid", 400);
  }

  const email = parsed.data.email.trim().toLowerCase();
  const rawToken = generateToken(24);
  const tokenHash = sha256Hex(rawToken);
  const now = new Date();
  const expiresAt = new Date(
    now.getTime() + parsed.data.expiresInDays * 24 * 60 * 60 * 1000
  ).toISOString();

  const result = await updateDatabase((state) => {
    const exists = state.familyMembers.some(
      (m) => m.hasLogin && m.email?.toLowerCase() === email
    );
    if (exists) {
      return { conflict: true as const };
    }
    const invite = {
      id: crypto.randomUUID(),
      email,
      fullName: parsed.data.fullName.trim(),
      relationship: parsed.data.relationship.trim(),
      role: parsed.data.role,
      tokenHash,
      invitedBy: actor.id,
      expiresAt,
      acceptedAt: null,
      createdAt: now.toISOString(),
    };
    state.invites.push(invite);
    return { conflict: false as const, invite };
  });

  if (result.conflict) {
    return jsonError("Email tersebut sudah terdaftar sebagai akun keluarga.", 409);
  }

  const { tokenHash: _hash, ...safeInvite } = result.invite;
  return jsonOk(
    {
      invite: safeInvite,
      inviteToken: rawToken,
      invitePath: `/login?invite=${rawToken}`,
    },
    201
  );
}
