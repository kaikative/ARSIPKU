import type { PublicFamilyMember } from "@/lib/types";

export interface SessionState {
  initialized: boolean;
  authenticated: boolean;
  member: PublicFamilyMember | null;
  vaultConfigured: boolean;
  vaultUnlocked: boolean;
}

let cachedSession: SessionState | null = null;
let cachedAlertCount: number | null = null;
let alertFetchedAt = 0;

export function getCachedSession(): SessionState | null {
  return cachedSession;
}

export function setCachedSession(s: SessionState | null) {
  cachedSession = s;
}

export function getCachedAlertCount(): number | null {
  return cachedAlertCount;
}

export function setCachedAlertCount(n: number) {
  cachedAlertCount = n;
  alertFetchedAt = Date.now();
}

export function isAlertCountFresh(maxAgeMs = 60_000): boolean {
  return cachedAlertCount !== null && Date.now() - alertFetchedAt < maxAgeMs;
}

export function clearSessionCache() {
  cachedSession = null;
  cachedAlertCount = null;
  alertFetchedAt = 0;
}
