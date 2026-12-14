import crypto from "crypto";
import { NextRequest } from "next/server";
import { z } from "zod";
import { SESSION_COOKIE_NAME } from "@/lib/constants";
import { hashSecret, sha256Hex } from "@/lib/crypto";
import { sanitizeMember, updateDatabase } from "@/lib/db/store";
import { createSessionToken, getSessionCookieOptions } from "@/lib/auth/session";
import { jsonError, jsonOk } from "@/lib/http";

const acceptSchema = z.object({
  token: z.string().min(10, "Token undangan tidak valid"),
  password: z.string().min(8, "Password minimal 8 karakter"),
  fullName: z.string().min(2).optional(),
});

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null);
  const parsed = acceptSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(parsed.error.issues[0]?.message || "Data tidak valid", 400);
  }

  const tokenHash = sha256Hex(parsed.data.token.trim());
  const passwordHash = await hashSecret(parsed.data.password);
  const now = new Date();

  const result = await updateDatabase((state) => {
    const invite = state.invites.find((inv) => inv.tokenHash === tokenHash);
    if (!invite) return { error: "Undangan tidak ditemukan.", status: 404 as const };
    if (invite.acceptedAt) {
      return { error: "Undangan ini sudah pernah digunakan.", status: 409 as const };
    }
    if (new Date(invite.expiresAt).getTime() < now.getTime()) {
      return { error: "Undangan sudah kedaluwarsa.", status: 410 as const };
    }

    const emailExists = state.familyMembers.some(
      (m) => m.hasLogin && m.email?.toLowerCase() === invite.email.toLowerCase()
    );
    if (emailExists) {
      return { error: "Email sudah aktif di ruang keluarga.", status: 409 as const };
    }

    invite.acceptedAt = now.toISOString();

    const existingProfile = state.familyMembers.find(
      (m) => !m.hasLogin && m.email?.toLowerCase() === invite.email.toLowerCase()
    );

    if (existingProfile) {
      existingProfile.hasLogin = true;
      existingProfile.passwordHash = passwordHash;
      existingProfile.role = invite.role;
      existingProfile.fullName = parsed.data.fullName?.trim() || existingProfile.fullName;
      existingProfile.updatedAt = now.toISOString();
      return { member: existingProfile };
    }

    const member = {
      id: crypto.randomUUID(),
      email: invite.email,
      passwordHash,
      fullName: parsed.data.fullName?.trim() || invite.fullName,
      relationship: invite.relationship,
      birthDate: null,
      role: invite.role,
      hasLogin: true,
      createdAt: now.toISOString(),
      updatedAt: now.toISOString(),
    };
    state.familyMembers.push(member);
    return { member };
  });

  if ("error" in result) {
    return jsonError(result.error || "Undangan tidak valid", result.status);
  }

  const res = jsonOk({ member: sanitizeMember(result.member) }, 201);
  res.cookies.set(
    SESSION_COOKIE_NAME,
    createSessionToken(result.member.id),
    getSessionCookieOptions()
  );
  return res;
}
