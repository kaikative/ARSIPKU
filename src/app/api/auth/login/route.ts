import { NextRequest } from "next/server";
import { z } from "zod";
import {
  clearRateLimit,
  getClientIp,
  isRateLimited,
  recordRateLimitFailure,
} from "@/lib/auth/rateLimit";
import { createSessionToken, getSessionCookieOptions } from "@/lib/auth/session";
import { SESSION_COOKIE_NAME } from "@/lib/constants";
import { verifySecret } from "@/lib/crypto";
import { readDatabase, sanitizeMember } from "@/lib/db/store";
import { jsonError, jsonOk } from "@/lib/http";

const loginSchema = z.object({
  email: z.string().email("Format email tidak valid"),
  password: z.string().min(1, "Password wajib diisi"),
});

const LOGIN_MAX_FAILS = 10;
const LOGIN_WINDOW_MS = 15 * 60 * 1000;

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null);
  const parsed = loginSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(parsed.error.issues[0]?.message || "Data login tidak valid", 400);
  }

  const email = parsed.data.email.trim().toLowerCase();
  const limitKey = `login:${getClientIp(req)}:${email}`;
  const check = isRateLimited(limitKey, LOGIN_MAX_FAILS, LOGIN_WINDOW_MS);
  if (check.limited) {
    return jsonError(
      `Terlalu banyak percobaan login gagal. Coba lagi dalam ${check.retryAfterSeconds} detik.`,
      429
    );
  }

  const db = await readDatabase();
  const member = db.familyMembers.find(
    (m) => m.hasLogin && m.email?.toLowerCase() === email
  );

  if (!member || !member.passwordHash) {
    recordRateLimitFailure(limitKey, LOGIN_WINDOW_MS);
    return jsonError("Email atau password salah.", 401);
  }

  const valid = await verifySecret(parsed.data.password, member.passwordHash);
  if (!valid) {
    recordRateLimitFailure(limitKey, LOGIN_WINDOW_MS);
    return jsonError("Email atau password salah.", 401);
  }

  clearRateLimit(limitKey);

  const res = jsonOk({ member: sanitizeMember(member) });
  res.cookies.set(
    SESSION_COOKIE_NAME,
    createSessionToken(member.id),
    getSessionCookieOptions()
  );
  return res;
}
