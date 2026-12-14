import { NextRequest } from "next/server";
import { z } from "zod";
import { recordActivity } from "@/lib/audit/activityLog";
import { getActorFromRequest } from "@/lib/auth/session";
import { hashSecret, verifySecret } from "@/lib/crypto";
import { readDatabase, updateDatabase } from "@/lib/db/store";
import { jsonError, jsonOk } from "@/lib/http";

const setupPinSchema = z.object({
  pin: z.string().regex(/^\d{6}$/, "PIN Brankas harus terdiri dari tepat 6 angka."),
  currentPin: z.string().optional(),
});

export async function POST(req: NextRequest) {
  const { actor } = await getActorFromRequest(req);
  if (!actor) return jsonError("Silakan login terlebih dahulu.", 401);
  if (actor.role !== "admin") {
    return jsonError("Hanya Admin Keluarga yang dapat mengatur PIN Brankas.", 403);
  }

  const body = await req.json().catch(() => null);
  const parsed = setupPinSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(parsed.error.issues[0]?.message || "Format PIN tidak valid", 400);
  }

  const db = await readDatabase();
  if (db.vaultConfig) {
    if (!parsed.data.currentPin) {
      return jsonError("Masukkan PIN Brankas lama untuk mengganti PIN.", 400);
    }
    const validOld = await verifySecret(parsed.data.currentPin, db.vaultConfig.pinHash);
    if (!validOld) {
      return jsonError("PIN Brankas lama salah.", 403);
    }
  }

  const pinHash = await hashSecret(parsed.data.pin);
  await updateDatabase((state) => {
    const isChange = Boolean(state.vaultConfig);
    state.vaultConfig = {
      pinHash,
      updatedBy: actor.id,
      updatedAt: new Date().toISOString(),
    };
    recordActivity(state, {
      actor,
      action: "vault.setup",
      targetType: "vault",
      targetId: null,
      targetLabel: "Brankas PIN Keluarga",
      detail: isChange ? "PIN Brankas diperbarui" : "PIN Brankas baru diaktifkan",
    });
  });

  return jsonOk({ ok: true, vaultConfigured: true });
}
