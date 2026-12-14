import fs from "fs";
import path from "path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  buildGetRequest,
  buildJsonRequest,
  cleanupDataDir,
  createIsolatedDataDir,
  extractCookies,
} from "./helpers/testEnv";
import { POST as bootstrapAdmin } from "@/app/api/auth/bootstrap/route";
import { POST as createInvite } from "@/app/api/auth/invites/route";
import { POST as acceptInvite } from "@/app/api/auth/accept-invite/route";
import { POST as createAsset } from "@/app/api/assets/route";
import { GET as resolveQr } from "@/app/api/vehicles/qr/[token]/route";
import { POST as resetQr } from "@/app/api/assets/[id]/qr-reset/route";
import { POST as createService } from "@/app/api/assets/[id]/services/route";
import { POST as createFuel } from "@/app/api/assets/[id]/fuel/route";
import { readDatabase } from "@/lib/db/store";
import { computeSmartNextSchedule } from "@/lib/vehicles/logbook";

describe("QR Code Stiker Kendaraan & Catat Cepat", () => {
  let dataDir = "";
  let adminCookies: Record<string, string> = {};
  let memberCookies: Record<string, string> = {};

  beforeEach(async () => {
    dataDir = createIsolatedDataDir();
    const bootRes = await bootstrapAdmin(
      buildJsonRequest("http://localhost/api/auth/bootstrap", "POST", {
        email: "ayah@keluarga.id",
        password: "PasswordKuat123",
        fullName: "Ayah Budi",
      })
    );
    adminCookies = extractCookies(bootRes);

    const invRes = await createInvite(
      buildJsonRequest(
        "http://localhost/api/auth/invites",
        "POST",
        { email: "ibu@keluarga.id", fullName: "Ibu Ani", role: "member" },
        adminCookies
      )
    );
    const { inviteToken } = await invRes.json();
    const accRes = await acceptInvite(
      buildJsonRequest("http://localhost/api/auth/accept-invite", "POST", {
        token: inviteToken,
        password: "PasswordIbu123",
      })
    );
    memberCookies = extractCookies(accRes);
  });

  afterEach(() => {
    cleanupDataDir(dataDir);
  });

  it("otomatis membuat qrToken untuk Kendaraan (bukan Properti) serta backfill kendaraan lama", async () => {
    const vehRes = await createAsset(
      buildJsonRequest(
        "http://localhost/api/assets",
        "POST",
        { type: "vehicle", name: "Honda Vario 160", plateNumber: "B 6789 VRO", year: 2023 },
        adminCookies
      )
    );
    expect(vehRes.status).toBe(201);
    const { asset: vehicle } = await vehRes.json();
    expect(vehicle.qrToken).toBeTruthy();

    const propRes = await createAsset(
      buildJsonRequest(
        "http://localhost/api/assets",
        "POST",
        { type: "property", name: "Rumah Utama", address: "Bekasi" },
        adminCookies
      )
    );
    expect(propRes.status).toBe(201);
    const { asset: property } = await propRes.json();
    expect(property.qrToken).toBeNull();

    // Simulasi kendaraan lama di db.json tanpa qrToken
    const dbPath = path.join(dataDir, "db.json");
    const raw = JSON.parse(fs.readFileSync(dbPath, "utf8"));
    raw.assets.push({
      id: "legacy-veh-1",
      type: "vehicle",
      name: "Motor Lama",
      plateNumber: "B 1111 OLD",
      year: 2018,
      address: null,
      nopPbb: null,
      notes: "",
      createdBy: null,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });
    fs.writeFileSync(dbPath, JSON.stringify(raw, null, 2), "utf8");

    const db = await readDatabase();
    const backfilled = db.assets.find((a) => a.id === "legacy-veh-1");
    expect(backfilled?.qrToken).toBeTruthy();
  });

  it("melindungi resolusi QR (401 anonim, 404 invalid, 200 keluarga), mendukung Mode Cepat & Reset QR Admin", async () => {
    const vehRes = await createAsset(
      buildJsonRequest(
        "http://localhost/api/assets",
        "POST",
        { type: "vehicle", name: "Avanza Hitam", plateNumber: "B 1234 XYZ", year: 2022 },
        adminCookies
      )
    );
    const { asset: vehicle } = await vehRes.json();
    const oldToken = vehicle.qrToken as string;

    // 1. Anonim ditolak 401 tanpa membocorkan nama/plat
    const anonRes = await resolveQr(
      buildGetRequest(`http://localhost/api/vehicles/qr/${oldToken}`),
      { params: Promise.resolve({ token: oldToken }) }
    );
    expect(anonRes.status).toBe(401);
    const anonBody = await anonRes.json();
    expect(JSON.stringify(anonBody)).not.toContain("Avanza");
    expect(JSON.stringify(anonBody)).not.toContain("B 1234 XYZ");

    // 2. Token tidak dikenal -> 404
    const missingRes = await resolveQr(
      buildGetRequest("http://localhost/api/vehicles/qr/tidak-ada", memberCookies),
      { params: Promise.resolve({ token: "tidak-ada" }) }
    );
    expect(missingRes.status).toBe(404);

    // 3. Anggota keluarga terautentikasi -> 200
    const okRes = await resolveQr(
      buildGetRequest(`http://localhost/api/vehicles/qr/${oldToken}`, memberCookies),
      { params: Promise.resolve({ token: oldToken }) }
    );
    expect(okRes.status).toBe(200);
    const okData = await okRes.json();
    expect(okData.asset.id).toBe(vehicle.id);

    // 4. Mode Cepat Servis (tanpa baris items) + Chip Pintar Jadwal Berikutnya
    const smart = computeSmartNextSchedule("2026-12-07", 45000, "5000km_6m");
    expect(smart).toEqual({ nextServiceDate: "2027-06-07", nextServiceKm: 50000 });

    const smartMotor = computeSmartNextSchedule("2026-12-07", null, "2000km_2m");
    expect(smartMotor).toEqual({ nextServiceDate: "2027-02-07", nextServiceKm: null });

    const smart10k = computeSmartNextSchedule("2026-12-07", 50000, "10000km_6m");
    expect(smart10k).toEqual({ nextServiceDate: "2027-06-07", nextServiceKm: 60000 });

    const quickSvcRes = await createService(
      buildJsonRequest(
        `http://localhost/api/assets/${vehicle.id}/services`,
        "POST",
        {
          serviceDate: "2026-12-07",
          odometerKm: 45000,
          workshopName: "Shop&Drive Bekasi",
          category: "oil_change",
          items: [],
          totalCost: 450000,
          notes: "Ganti oli Shell HX7 4L",
          nextServiceDate: smart.nextServiceDate,
          nextServiceKm: smart.nextServiceKm,
        },
        memberCookies
      ),
      { params: Promise.resolve({ id: vehicle.id }) }
    );
    expect(quickSvcRes.status).toBe(201);

    const quickFuelRes = await createFuel(
      buildJsonRequest(
        `http://localhost/api/assets/${vehicle.id}/fuel`,
        "POST",
        {
          fuelDate: "2026-12-07",
          stationName: "SPBU Kalimalang",
          fuelType: "Pertamax",
          totalCost: 250000,
          odometerKm: 45120,
        },
        memberCookies
      ),
      { params: Promise.resolve({ id: vehicle.id }) }
    );
    expect(quickFuelRes.status).toBe(201);

    // 5. Member ditolak reset QR (403); Admin berhasil reset (200) dan token lama jadi 404
    const memberReset = await resetQr(
      buildJsonRequest(
        `http://localhost/api/assets/${vehicle.id}/qr-reset`,
        "POST",
        {},
        memberCookies
      ),
      { params: Promise.resolve({ id: vehicle.id }) }
    );
    expect(memberReset.status).toBe(403);

    const adminReset = await resetQr(
      buildJsonRequest(
        `http://localhost/api/assets/${vehicle.id}/qr-reset`,
        "POST",
        {},
        adminCookies
      ),
      { params: Promise.resolve({ id: vehicle.id }) }
    );
    expect(adminReset.status).toBe(200);
    const { qrToken: newToken } = await adminReset.json();
    expect(newToken).toBeTruthy();
    expect(newToken).not.toBe(oldToken);

    const oldTokenCheck = await resolveQr(
      buildGetRequest(`http://localhost/api/vehicles/qr/${oldToken}`, adminCookies),
      { params: Promise.resolve({ token: oldToken }) }
    );
    expect(oldTokenCheck.status).toBe(404);

    const newTokenCheck = await resolveQr(
      buildGetRequest(`http://localhost/api/vehicles/qr/${newToken}`, adminCookies),
      { params: Promise.resolve({ token: newToken }) }
    );
    expect(newTokenCheck.status).toBe(200);
  });
});
