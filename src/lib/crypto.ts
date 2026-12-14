import crypto from "crypto";
import bcrypt from "bcryptjs";

function getSecret(): string {
  const configured = process.env.ARSIPKU_SESSION_SECRET?.trim();
  if (configured && configured.length >= 32) {
    return configured;
  }
  if (
    process.env.NODE_ENV === "production" &&
    process.env.NEXT_PHASE !== "phase-production-build"
  ) {
    throw new Error(
      "ARSIPKU_SESSION_SECRET wajib disetel (minimal 32 karakter) di environment production."
    );
  }
  return configured || "arsipku-local-dev-secret-change-in-production-min-32";
}

export async function hashSecret(value: string): Promise<string> {
  return bcrypt.hash(value, 10);
}

export async function verifySecret(value: string, hash: string): Promise<boolean> {
  return bcrypt.compare(value, hash);
}

export function sha256Hex(value: string): string {
  return crypto.createHash("sha256").update(value).digest("hex");
}

export function generateToken(bytes = 24): string {
  return crypto.randomBytes(bytes).toString("hex");
}

export interface SignedPayload {
  exp: number;
  [key: string]: unknown;
}

/** Membuat token HMAC-SHA256 berbatas waktu (dipakai untuk cookie sesi, sesi Brankas, dan signed URL privat). */
export function signPayload<T extends Record<string, unknown>>(
  data: T,
  ttlSeconds: number
): string {
  const payload: SignedPayload = {
    ...data,
    exp: Math.floor(Date.now() / 1000) + ttlSeconds,
  };
  const encoded = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const signature = crypto
    .createHmac("sha256", getSecret())
    .update(encoded)
    .digest("base64url");
  return `${encoded}.${signature}`;
}

export function verifySignedPayload<T extends SignedPayload>(
  token: string | undefined | null
): T | null {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [encoded, providedSig] = parts;
  const expectedSig = crypto
    .createHmac("sha256", getSecret())
    .update(encoded)
    .digest("base64url");

  const a = Buffer.from(providedSig);
  const b = Buffer.from(expectedSig);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return null;
  }

  try {
    const parsed = JSON.parse(
      Buffer.from(encoded, "base64url").toString("utf8")
    ) as T;
    if (!parsed.exp || parsed.exp < Math.floor(Date.now() / 1000)) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}
