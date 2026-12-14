import { NextRequest } from "next/server";
import { getActorFromRequest } from "@/lib/auth/session";
import { buildDashboardSummary } from "@/lib/dashboard/summary";
import { readDatabase } from "@/lib/db/store";
import { jsonError, jsonOk } from "@/lib/http";
import { getPrivateStorageUsedBytes } from "@/lib/storage/privateFiles";

export async function GET(req: NextRequest) {
  const { actor, vaultUnlocked, db } = await getActorFromRequest(req);
  if (!actor) return jsonError("Silakan login terlebih dahulu.", 401);

  const state = db ?? (await readDatabase());
  const storageUsedBytes = await getPrivateStorageUsedBytes();
  const summary = buildDashboardSummary({
    db: state,
    actor,
    vaultUnlocked,
    storageUsedBytes,
  });

  return jsonOk(summary);
}
