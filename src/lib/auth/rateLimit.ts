import type { NextRequest } from "next/server";

interface RateLimitBucket {
  timestamps: number[];
}

const buckets = new Map<string, RateLimitBucket>();

export function getClientIp(req: NextRequest): string {
  const fwd = req.headers.get("x-forwarded-for");
  if (fwd) {
    return fwd.split(",")[0]?.trim() || "unknown";
  }
  return req.headers.get("x-real-ip")?.trim() || "local";
}

function pruneWindow(key: string, windowMs: number, now: number): number[] {
  const existing = buckets.get(key);
  if (!existing) return [];
  const valid = existing.timestamps.filter((t) => now - t < windowMs);
  if (valid.length === 0) {
    buckets.delete(key);
  } else {
    existing.timestamps = valid;
  }
  return valid;
}

export function isRateLimited(
  key: string,
  maxAttempts: number,
  windowMs: number,
  now = Date.now()
): { limited: boolean; retryAfterSeconds: number } {
  const valid = pruneWindow(key, windowMs, now);
  if (valid.length < maxAttempts) {
    return { limited: false, retryAfterSeconds: 0 };
  }
  const oldest = valid[0] ?? now;
  const retryAfterSeconds = Math.max(1, Math.ceil((oldest + windowMs - now) / 1000));
  return { limited: true, retryAfterSeconds };
}

export function recordRateLimitFailure(
  key: string,
  windowMs: number,
  now = Date.now()
): void {
  const valid = pruneWindow(key, windowMs, now);
  valid.push(now);
  buckets.set(key, { timestamps: valid });
}

export function clearRateLimit(key: string): void {
  buckets.delete(key);
}

export function resetRateLimitsForTest(): void {
  buckets.clear();
}
