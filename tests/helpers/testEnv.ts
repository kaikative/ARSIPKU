import fs from "fs";
import os from "os";
import path from "path";
import { NextRequest } from "next/server";

export function createIsolatedDataDir(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "arsipku-test-"));
  process.env.ARSIPKU_DATA_DIR = dir;
  process.env.ARSIPKU_SESSION_SECRET = "test-secret-arsipku-minimal-32-chars-ok";
  for (const key of [
    "DATABASE_URL",
    "R2_BUCKET_NAME",
    "R2_ACCOUNT_ID",
    "R2_ENDPOINT",
    "R2_ACCESS_KEY_ID",
    "R2_SECRET_ACCESS_KEY",
    "AWS_ENDPOINT_URL_S3",
    "AWS_ACCESS_KEY_ID",
    "AWS_SECRET_ACCESS_KEY",
  ]) {
    delete process.env[key];
  }
  return dir;
}

export function cleanupDataDir(dir: string): void {
  if (fs.existsSync(dir)) {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

export function extractCookies(res: Response): Record<string, string> {
  const result: Record<string, string> = {};
  const setCookieHeader = res.headers.getSetCookie
    ? res.headers.getSetCookie()
    : [];
  for (const entry of setCookieHeader) {
    const [pair] = entry.split(";");
    const idx = pair.indexOf("=");
    if (idx > 0) {
      const key = pair.slice(0, idx).trim();
      const val = pair.slice(idx + 1).trim();
      if (val) result[key] = val;
      else delete result[key];
    }
  }
  return result;
}

export function buildJsonRequest(
  url: string,
  method: string,
  body?: unknown,
  cookies: Record<string, string> = {},
  headers: Record<string, string> = {}
): NextRequest {
  const cookieHeader = Object.entries(cookies)
    .map(([k, v]) => `${k}=${v}`)
    .join("; ");

  return new NextRequest(url, {
    method,
    headers: {
      "content-type": "application/json",
      ...(cookieHeader ? { cookie: cookieHeader } : {}),
      ...headers,
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
}

export function buildGetRequest(
  url: string,
  cookies: Record<string, string> = {},
  headers: Record<string, string> = {}
): NextRequest {
  const cookieHeader = Object.entries(cookies)
    .map(([k, v]) => `${k}=${v}`)
    .join("; ");

  return new NextRequest(url, {
    method: "GET",
    headers: {
      ...(cookieHeader ? { cookie: cookieHeader } : {}),
      ...headers,
    },
  });
}
