import { NextRequest } from "next/server";
import { VAULT_COOKIE_NAME } from "@/lib/constants";
import { getActorFromRequest } from "@/lib/auth/session";
import { readDatabase } from "@/lib/db/store";
import { jsonError, jsonOk } from "@/lib/http";

export async function GET(req: NextRequest) {
  const { actor, vaultUnlocked, vaultExpiresAt } = await getActorFromRequest(req);
  if (!actor) return jsonError("Silakan login terlebih dahulu.", 401);
  if (actor.role !== "admin") {
    return jsonError("Anggota biasa tidak memiliki akses ke Brankas.", 403);
  }
  const db = await readDatabase();
  return jsonOk({
    vaultConfigured: Boolean(db.vaultConfig),
    vaultUnlocked,
    vaultExpiresAt,
  });
}

export async function POST() {
  const res = jsonOk({ unlocked: false });
  res.cookies.delete(VAULT_COOKIE_NAME);
  return res;
}
