import fs from "fs";
import path from "path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  buildJsonRequest,
  cleanupDataDir,
  createIsolatedDataDir,
  extractCookies,
} from "./helpers/testEnv";
import { POST as bootstrapAdmin } from "@/app/api/auth/bootstrap/route";
import { POST as loginUser } from "@/app/api/auth/login/route";
import { POST as setupVault } from "@/app/api/vault/setup/route";
import { POST as unlockVault } from "@/app/api/vault/unlock/route";
import { resetRateLimitsForTest } from "@/lib/auth/rateLimit";
import { getDatabaseProvider } from "@/lib/db/store";
import {
  deletePrivateFile,
  getPrivateStorageUsedBytes,
  getStorageProvider,
  readPrivateFile,
  savePrivateFile,
} from "@/lib/storage/privateFiles";

describe("Cloud Adapters (Neon/R2) & Production Hardening", () => {
  let dataDir = "";

  beforeEach(() => {
    dataDir = createIsolatedDataDir();
    resetRateLimitsForTest();
  });

  afterEach(() => {
    resetRateLimitsForTest();
    cleanupDataDir(dataDir);
  });

  it("mendeteksi provider local secara default dan menjalankan roundtrip async storage", async () => {
    const prevDbUrl = process.env.DATABASE_URL;
    const prevBucket = process.env.R2_BUCKET_NAME;
    const prevAcc = process.env.R2_ACCOUNT_ID;
    const prevKey = process.env.R2_ACCESS_KEY_ID;
    const prevSec = process.env.R2_SECRET_ACCESS_KEY;
    const prevS3Endpoint = process.env.AWS_ENDPOINT_URL_S3;
    const prevS3Key = process.env.AWS_ACCESS_KEY_ID;
    const prevS3Sec = process.env.AWS_SECRET_ACCESS_KEY;

    try {
      delete process.env.DATABASE_URL;
      delete process.env.R2_BUCKET_NAME;
      expect(getDatabaseProvider()).toBe("local");
      expect(getStorageProvider()).toBe("local");

      const sample = Buffer.from("ARSIPKU-TEST-BUFFER-1234");
      const key = await savePrivateFile(sample, ".bin");
      const loaded = await readPrivateFile(key);
      expect(loaded?.equals(sample)).toBe(true);
      expect(await getPrivateStorageUsedBytes()).toBe(sample.byteLength);

      await deletePrivateFile(key);
      expect(await readPrivateFile(key)).toBeNull();
      expect(await getPrivateStorageUsedBytes()).toBe(0);

      process.env.AWS_ENDPOINT_URL_S3 = "https://storage.neon.example";
      process.env.AWS_ACCESS_KEY_ID = "awskey";
      process.env.AWS_SECRET_ACCESS_KEY = "awssec";
      expect(getStorageProvider()).toBe("s3");

      process.env.DATABASE_URL = "postgresql://user:pass@localhost:5432/db";
      process.env.R2_BUCKET_NAME = "arsipku-private";
      process.env.R2_ACCOUNT_ID = "acc123";
      process.env.R2_ACCESS_KEY_ID = "key123";
      process.env.R2_SECRET_ACCESS_KEY = "sec123";
      expect(getDatabaseProvider()).toBe("postgres");
      expect(getStorageProvider()).toBe("r2");
    } finally {
      if (prevDbUrl !== undefined) process.env.DATABASE_URL = prevDbUrl;
      else delete process.env.DATABASE_URL;
      if (prevBucket !== undefined) process.env.R2_BUCKET_NAME = prevBucket;
      else delete process.env.R2_BUCKET_NAME;
      if (prevAcc !== undefined) process.env.R2_ACCOUNT_ID = prevAcc;
      else delete process.env.R2_ACCOUNT_ID;
      if (prevKey !== undefined) process.env.R2_ACCESS_KEY_ID = prevKey;
      else delete process.env.R2_ACCESS_KEY_ID;
      if (prevSec !== undefined) process.env.R2_SECRET_ACCESS_KEY = prevSec;
      else delete process.env.R2_SECRET_ACCESS_KEY;
      if (prevS3Endpoint !== undefined) process.env.AWS_ENDPOINT_URL_S3 = prevS3Endpoint;
      else delete process.env.AWS_ENDPOINT_URL_S3;
      if (prevS3Key !== undefined) process.env.AWS_ACCESS_KEY_ID = prevS3Key;
      else delete process.env.AWS_ACCESS_KEY_ID;
      if (prevS3Sec !== undefined) process.env.AWS_SECRET_ACCESS_KEY = prevS3Sec;
      else delete process.env.AWS_SECRET_ACCESS_KEY;
    }
  });

  it("membatasi percobaan brute-force Login (429) dan Unlock Brankas PIN (429)", async () => {
    const bootRes = await bootstrapAdmin(
      buildJsonRequest("http://localhost/api/auth/bootstrap", "POST", {
        email: "admin@keluarga.id",
        password: "PasswordKuat123",
        fullName: "Admin Budi",
      })
    );
    const adminCookies = extractCookies(bootRes);

    // 10 kali gagal login -> ke-11 harus diblokir HTTP 429
    for (let i = 0; i < 10; i++) {
      const failRes = await loginUser(
        buildJsonRequest("http://localhost/api/auth/login", "POST", {
          email: "admin@keluarga.id",
          password: "SalahPassword",
        })
      );
      expect(failRes.status).toBe(401);
    }

    const blockedLogin = await loginUser(
      buildJsonRequest("http://localhost/api/auth/login", "POST", {
        email: "admin@keluarga.id",
        password: "PasswordKuat123",
      })
    );
    expect(blockedLogin.status).toBe(429);

    // Setup PIN lalu 5 kali gagal unlock -> ke-6 harus diblokir HTTP 429
    await setupVault(
      buildJsonRequest("http://localhost/api/vault/setup", "POST", { pin: "654321" }, adminCookies)
    );
    for (let i = 0; i < 5; i++) {
      const failVault = await unlockVault(
        buildJsonRequest(
          "http://localhost/api/vault/unlock",
          "POST",
          { pin: "000000" },
          adminCookies
        )
      );
      expect(failVault.status).toBe(403);
    }

    const blockedVault = await unlockVault(
      buildJsonRequest(
        "http://localhost/api/vault/unlock",
        "POST",
        { pin: "654321" },
        adminCookies
      )
    );
    expect(blockedVault.status).toBe(429);
  });

  it("menyediakan ikon PNG PWA yang valid untuk Android & iOS", () => {
    const pngSignature = [137, 80, 78, 71];
    for (const file of ["icon-192.png", "icon-512.png"]) {
      const buf = fs.readFileSync(path.join(process.cwd(), "public", "icons", file));
      expect(buf.byteLength).toBeGreaterThan(500);
      expect(Array.from(buf.subarray(0, 4))).toEqual(pngSignature);
    }
  });
});
