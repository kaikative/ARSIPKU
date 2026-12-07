import { NextRequest } from "next/server";
import { z } from "zod";
import { SESSION_COOKIE_NAME } from "@/lib/constants";
import { verifySecret } from "@/lib/crypto";
import { readDatabase, sanitizeMember } from "@/lib/db/store";
import { createSessionToken, getSessionCookieOptions } from "@/lib/auth/session";
import { jsonError, jsonOk } from "@/lib/http";

const loginSchema = z.object({
  email: z.string().email("Format email tidak valid"),
  password: z.string().min(1, "Password wajib diisi"),
});

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null);
  const parsed = loginSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(parsed.error.issues[0]?.message || "Data login tidak valid", 400);
  }

  const email = parsed.data.email.trim().toLowerCase();
  const db = readDatabase();
  const member = db.familyMembers.find(
    (m) => m.hasLogin && m.email?.toLowerCase() === email
  );

  if (!member || !member.passwordHash) {
    return jsonError("Email atau password salah.", 401);
  }

  const valid = await verifySecret(parsed.data.password, member.passwordHash);
  if (!valid) {
    return jsonError("Email atau password salah.", 401);
  }

  const res = jsonOk({ member: sanitizeMember(member) });
  res.cookies.set(
    SESSION_COOKIE_NAME,
    createSessionToken(member.id),
    getSessionCookieOptions()
  );
  return res;
}
