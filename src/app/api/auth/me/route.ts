import { NextRequest } from "next/server";
import { getActorFromRequest } from "@/lib/auth/session";
import { readDatabase, sanitizeMember } from "@/lib/db/store";
import { jsonOk } from "@/lib/http";

export async function GET(req: NextRequest) {
  const db = await readDatabase();
  const initialized = db.familyMembers.some((m) => m.hasLogin);
  const { actor, vaultUnlocked, vaultExpiresAt } = await getActorFromRequest(req, db);

  if (!actor) {
    return jsonOk({
      initialized,
      authenticated: false,
      member: null,
      vaultConfigured: Boolean(db.vaultConfig),
      vaultUnlocked: false,
      vaultExpiresAt: null,
    });
  }

  return jsonOk({
    initialized,
    authenticated: true,
    member: sanitizeMember(actor),
    vaultConfigured: Boolean(db.vaultConfig),
    vaultUnlocked,
    vaultExpiresAt,
  });
}
