import { cookies } from "next/headers";
import type { NextRequest } from "next/server";
import {
  SESSION_COOKIE_NAME,
  VAULT_COOKIE_NAME,
  VAULT_SESSION_TTL_MS,
} from "@/lib/constants";
import { signPayload, verifySignedPayload, type SignedPayload } from "@/lib/crypto";
import { readDatabase } from "@/lib/db/store";
import type { DatabaseState, FamilyMember } from "@/lib/types";

interface SessionPayload extends SignedPayload {
  memberId: string;
}

interface VaultPayload extends SignedPayload {
  memberId: string;
  unlockedAt: number;
}

export function createSessionToken(memberId: string): string {
  return signPayload({ memberId }, 60 * 60 * 24 * 7);
}

export function createVaultToken(memberId: string): string {
  return signPayload(
    { memberId, unlockedAt: Date.now() },
    Math.floor(VAULT_SESSION_TTL_MS / 1000)
  );
}

export function verifySessionToken(token: string | undefined | null): string | null {
  const payload = verifySignedPayload<SessionPayload>(token);
  return payload?.memberId ?? null;
}

export function verifyVaultToken(
  token: string | undefined | null,
  expectedMemberId: string
): { unlocked: boolean; expiresAt: number | null } {
  const payload = verifySignedPayload<VaultPayload>(token);
  if (!payload || payload.memberId !== expectedMemberId) {
    return { unlocked: false, expiresAt: null };
  }
  return { unlocked: true, expiresAt: payload.exp * 1000 };
}

export function getSessionCookieOptions() {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    path: "/",
    secure: process.env.NODE_ENV === "production",
    maxAge: 60 * 60 * 24 * 7,
  };
}

export function getVaultCookieOptions() {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    path: "/",
    secure: process.env.NODE_ENV === "production",
    maxAge: Math.floor(VAULT_SESSION_TTL_MS / 1000),
  };
}

export async function getActorFromRequest(
  req?: NextRequest,
  existingDb?: DatabaseState
): Promise<{
  actor: FamilyMember | null;
  vaultUnlocked: boolean;
  vaultExpiresAt: number | null;
  db: DatabaseState | null;
}> {
  let sessionToken: string | undefined;
  let vaultToken: string | undefined;

  if (req) {
    sessionToken = req.cookies.get(SESSION_COOKIE_NAME)?.value;
    vaultToken = req.cookies.get(VAULT_COOKIE_NAME)?.value;
  } else {
    const cookieStore = await cookies();
    sessionToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;
    vaultToken = cookieStore.get(VAULT_COOKIE_NAME)?.value;
  }

  const memberId = verifySessionToken(sessionToken);
  if (!memberId) {
    return {
      actor: null,
      vaultUnlocked: false,
      vaultExpiresAt: null,
      db: existingDb ?? null,
    };
  }

  const db = existingDb ?? (await readDatabase());
  const actor = db.familyMembers.find((m) => m.id === memberId && m.hasLogin) ?? null;
  if (!actor) {
    return { actor: null, vaultUnlocked: false, vaultExpiresAt: null, db };
  }

  if (actor.role !== "admin") {
    return { actor, vaultUnlocked: false, vaultExpiresAt: null, db };
  }

  const vaultStatus = verifyVaultToken(vaultToken, actor.id);
  return {
    actor,
    vaultUnlocked: vaultStatus.unlocked,
    vaultExpiresAt: vaultStatus.expiresAt,
    db,
  };
}
