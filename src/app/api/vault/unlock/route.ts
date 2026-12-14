import { NextRequest } from "next/server";
import { z } from "zod";
import { recordActivity } from "@/lib/audit/activityLog";
import {
  clearRateLimit,
  isRateLimited,
  recordRateLimitFailure,
} from "@/lib/auth/rateLimit";
import {
  createVaultToken,
  getActorFromRequest,
  getVaultCookieOptions,
} from "@/lib/auth/session";
import { VAULT_COOKIE_NAME } from "@/lib/constants";
import { verifySecret } from "@/lib/crypto";
import { readDatabase, updateDatabase } from "@/lib/db/store";
import { jsonError, jsonOk } from "@/lib/http";

const unlockSchema = z.object({
  pin: z.string().min(4, "Masukkan PIN Brankas."),
});

const VAULT_MAX_FAILS = 5;
const VAULT_WINDOW_MS = 15 * 60 * 1000;

export async function POST(req: NextRequest) {
  const { actor } = await getActorFromRequest(req);
  if (!actor) return jsonError("Silakan login terlebih dahulu.", 401);
  if (actor.role !== "admin") {
    return jsonError("Anggota biasa tidak memiliki akses ke Brankas.", 403);
  }

  const body = await req.json().catch(() => null);
  const parsed = unlockSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(parsed.error.issues[0]?.message || "PIN wajib diisi", 400);
  }

  const limitKey = `vault:${actor.id}`;
  const check = isRateLimited(limitKey, VAULT_MAX_FAILS, VAULT_WINDOW_MS);
  if (check.limited) {
    return jsonError(
      `Terlalu banyak percobaan PIN salah. Tunggu ${check.retryAfterSeconds} detik sebelum mencoba lagi.`,
      429
    );
  }

  const db = await readDatabase();
  if (!db.vaultConfig) {
    return jsonError("PIN Brankas belum diatur oleh Admin Keluarga.", 400);
  }

  const valid = await verifySecret(parsed.data.pin, db.vaultConfig.pinHash);
  if (!valid) {
    recordRateLimitFailure(limitKey, VAULT_WINDOW_MS);
    return jsonError("PIN Brankas salah.", 403);
  }

  clearRateLimit(limitKey);

  await updateDatabase((state) => {
    recordActivity(state, {
      actor,
      action: "vault.unlock",
      targetType: "vault",
      targetId: null,
      targetLabel: "Brankas PIN Keluarga",
      detail: "Sesi Brankas dibuka sementara",
    });
  });

  const res = jsonOk({ unlocked: true });
  res.cookies.set(
    VAULT_COOKIE_NAME,
    createVaultToken(actor.id),
    getVaultCookieOptions()
  );
  return res;
}
