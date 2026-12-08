import fs from "fs";
import path from "path";
import JSZip from "jszip";
import { NextRequest } from "next/server";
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
import { GET as getCategories } from "@/app/api/categories/route";
import { GET as listAssets, POST as createAsset } from "@/app/api/assets/route";
import { DELETE as deleteAsset } from "@/app/api/assets/[id]/route";
import {
  POST as uploadAssetPhoto,
  DELETE as deleteAssetPhoto,
} from "@/app/api/assets/[id]/photo/route";
import { POST as createServiceLog } from "@/app/api/assets/[id]/services/route";
import { POST as createFuelLog } from "@/app/api/assets/[id]/fuel/route";
import { POST as createDoc } from "@/app/api/documents/route";
import { POST as setupVault } from "@/app/api/vault/setup/route";
import { GET as resolveVehicleQr } from "@/app/api/vehicles/qr/[token]/route";
import { GET as fetchPrivateFile } from "@/app/api/files/[token]/route";
import { GET as exportBackup } from "@/app/api/backup/export/route";

const PNG_1X1 = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8/5+hHgAHggJ/PchI7wAAAABJRU5ErkJggg==",
  "base64"
);

function cookieHeader(cookies: Record<string, string>): string {
  return Object.entries(cookies)
    .map(([k, v]) => `${k}=${v}`)
    .join("; ");
}

describe("Foto Utama Aset & Riwayat Lengkap QR Kendaraan", () => {
  let dataDir = "";
  let adminCookies: Record<string, string> = {};
  let adminId = "";
  let memberCookies: Record<string, string> = {};
  let catKendaraanId = "";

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
    adminId = (await bootRes.json()).member.id;

    const invRes = await createInvite(
      buildJsonRequest(
        "http://localhost/api/auth/invites",
        "POST",
        { email: "ibu@keluarga.id", fullName: "Ibu Ani", role: "member" },
        adminCookies
      )
    );
    const invJson = await invRes.json();
    const accRes = await acceptInvite(
      buildJsonRequest("http://localhost/api/auth/accept-invite", "POST", {
        token: invJson.inviteToken,
        password: "PasswordIbu123",
      })
    );
    memberCookies = extractCookies(accRes);

    const catRes = await getCategories(
      buildGetRequest("http://localhost/api/categories", adminCookies)
    );
    const { categories } = await catRes.json();
    catKendaraanId = categories.find((c: { slug: string }) => c.slug === "kendaraan").id;
  });

  afterEach(() => {
    cleanupDataDir(dataDir);
  });

  it("mendukung upload, ganti, hapus foto utama aset privat, membersihkan storage, dan masuk ke Backup ZIP", async () => {
    const fd = new FormData();
    fd.append(
      "payload",
      JSON.stringify({
        type: "vehicle",
        name: "Honda Vario 160",
        plateNumber: "B 5555 VAR",
        year: 2024,
        notes: "Motor harian keluarga",
      })
    );
    fd.append("photo", new File([new Uint8Array(PNG_1X1)], "vario-depan.png", { type: "image/png" }));

    const createRes = await createAsset(
      new NextRequest("http://localhost/api/assets", {
        method: "POST",
        headers: { cookie: cookieHeader(memberCookies) },
        body: fd,
      })
    );
    expect(createRes.status).toBe(201);
    const { asset: created } = await createRes.json();
    expect(created.photoUrl).toMatch(/^\/api\/files\//);
    const firstKey = created.photoStorageKey as string;
    expect(fs.existsSync(path.join(dataDir, "files", firstKey))).toBe(true);

    // Anonim ditolak (403) saat mengakses signed URL foto aset
    const token1 = created.photoUrl.split("/api/files/")[1];
    const anonPhotoRes = await fetchPrivateFile(
      buildGetRequest(`http://localhost/api/files/${token1}`),
      { params: Promise.resolve({ token: token1 }) }
    );
    expect(anonPhotoRes.status).toBe(403);

    // Anggota keluarga login berhasil mengakses foto aset (200)
    const authPhotoRes = await fetchPrivateFile(
      buildGetRequest(`http://localhost/api/files/${token1}`, memberCookies),
      { params: Promise.resolve({ token: token1 }) }
    );
    expect(authPhotoRes.status).toBe(200);
    expect(authPhotoRes.headers.get("content-type")).toBe("image/png");

    // Ganti foto aset lewat endpoint /photo -> file lama harus terhapus dari disk
    const replaceFd = new FormData();
    replaceFd.append(
      "photo",
      new File([new Uint8Array(PNG_1X1)], "vario-samping.png", { type: "image/png" })
    );
    const replaceRes = await uploadAssetPhoto(
      new NextRequest(`http://localhost/api/assets/${created.id}/photo`, {
        method: "POST",
        headers: { cookie: cookieHeader(memberCookies) },
        body: replaceFd,
      }),
      { params: Promise.resolve({ id: created.id }) }
    );
    expect(replaceRes.status).toBe(200);
    const { asset: replaced } = await replaceRes.json();
    const secondKey = replaced.photoStorageKey as string;
    expect(secondKey).not.toBe(firstKey);
    expect(fs.existsSync(path.join(dataDir, "files", firstKey))).toBe(false);
    expect(fs.existsSync(path.join(dataDir, "files", secondKey))).toBe(true);

    // Daftar /api/assets ikut memuat photoUrl bertanda tangan
    const listRes = await listAssets(
      buildGetRequest("http://localhost/api/assets", memberCookies)
    );
    expect(listRes.status).toBe(200);
    const listedAsset = (await listRes.json()).assets.find(
      (a: { id: string }) => a.id === created.id
    );
    expect(listedAsset.photoUrl).toMatch(/^\/api\/files\//);

    // Backup ZIP menyertakan foto aset di folder aset/
    const zipRes = await exportBackup(
      buildGetRequest("http://localhost/api/backup/export?includeVault=false", adminCookies)
    );
    expect(zipRes.status).toBe(200);
    const zip = await JSZip.loadAsync(Buffer.from(await zipRes.arrayBuffer()));
    const zipNames = Object.keys(zip.files);
    expect(zipNames.some((n) => n.startsWith("aset/") && n.endsWith("vario-samping.png"))).toBe(
      true
    );

    // Hapus foto aset lewat DELETE /photo -> file fisik terhapus
    const delPhotoRes = await deleteAssetPhoto(
      buildJsonRequest(`http://localhost/api/assets/${created.id}/photo`, "DELETE", {}, memberCookies),
      { params: Promise.resolve({ id: created.id }) }
    );
    expect(delPhotoRes.status).toBe(200);
    const afterDelPhoto = (await delPhotoRes.json()).asset;
    expect(afterDelPhoto.photoUrl).toBeNull();
    expect(fs.existsSync(path.join(dataDir, "files", secondKey))).toBe(false);

    // Upload lagi lalu hapus aset langsung oleh Admin -> file fisik baru ikut terhapus
    const thirdFd = new FormData();
    thirdFd.append(
      "photo",
      new File([new Uint8Array(PNG_1X1)], "vario-akhir.png", { type: "image/png" })
    );
    const up3Res = await uploadAssetPhoto(
      new NextRequest(`http://localhost/api/assets/${created.id}/photo`, {
        method: "POST",
        headers: { cookie: cookieHeader(adminCookies) },
        body: thirdFd,
      }),
      { params: Promise.resolve({ id: created.id }) }
    );
    const thirdKey = (await up3Res.json()).asset.photoStorageKey as string;
    expect(fs.existsSync(path.join(dataDir, "files", thirdKey))).toBe(true);

    const delAssetRes = await deleteAsset(
      buildJsonRequest(`http://localhost/api/assets/${created.id}`, "DELETE", {}, adminCookies),
      { params: Promise.resolve({ id: created.id }) }
    );
    expect(delAssetRes.status).toBe(200);
    expect(fs.existsSync(path.join(dataDir, "files", thirdKey))).toBe(false);
  });

  it("mengembalikan riwayat servis & BBM lengkap (> 3 entri), foto kendaraan, nota privat & dokumen aman pada QR kendaraan", async () => {
    // Buat kendaraan dengan foto
    const fd = new FormData();
    fd.append(
      "payload",
      JSON.stringify({
        type: "vehicle",
        name: "Toyota Avanza Hitam",
        plateNumber: "B 7788 AVZ",
        year: 2022,
      })
    );
    fd.append("photo", new File([new Uint8Array(PNG_1X1)], "avanza.png", { type: "image/png" }));
    const createRes = await createAsset(
      new NextRequest("http://localhost/api/assets", {
        method: "POST",
        headers: { cookie: cookieHeader(adminCookies) },
        body: fd,
      })
    );
    const vehicle = (await createRes.json()).asset;

    // Tambahkan 4 log servis (1 dengan foto nota)
    for (let i = 1; i <= 4; i++) {
      const sFd = new FormData();
      sFd.append(
        "payload",
        JSON.stringify({
          serviceDate: `2026-0${i}-10`,
          odometerKm: 10000 + i * 2500,
          workshopName: `Bengkel Auto ${i}`,
          category: i === 4 ? "sparepart" : "routine_service",
          items: [
            {
              name: i === 4 ? "Vanbelt & Kampas Rem" : `Oli & Tune Up #${i}`,
              itemType: i === 4 ? "sparepart" : "oil",
              cost: 250000 * i,
            },
          ],
          notes: `Servis ke-${i}`,
        })
      );
      if (i === 4) {
        sFd.append(
          "receipt",
          new File([new Uint8Array(PNG_1X1)], "nota-vanbelt.png", { type: "image/png" })
        );
      }
      const sRes = await createServiceLog(
        new NextRequest(`http://localhost/api/assets/${vehicle.id}/services`, {
          method: "POST",
          headers: { cookie: cookieHeader(memberCookies) },
          body: sFd,
        }),
        { params: Promise.resolve({ id: vehicle.id }) }
      );
      expect(sRes.status).toBe(201);
    }

    // Tambahkan 4 log BBM
    for (let i = 1; i <= 4; i++) {
      const fRes = await createFuelLog(
        buildJsonRequest(
          `http://localhost/api/assets/${vehicle.id}/fuel`,
          "POST",
          {
            fuelDate: `2026-0${i}-15`,
            stationName: `Pertamina SPBU ${i}`,
            fuelType: "Pertamax",
            totalCost: 200000,
            liters: 16,
            odometerKm: 10200 + i * 2500,
            isFullTank: true,
          },
          memberCookies
        ),
        { params: Promise.resolve({ id: vehicle.id }) }
      );
      expect(fRes.status).toBe(201);
    }

    // Setup Vault lalu tautkan 3 dokumen (shared, owner_only Admin, vault_only Admin)
    await setupVault(
      buildJsonRequest("http://localhost/api/vault/setup", "POST", { pin: "135790" }, adminCookies)
    );

    await createDoc(
      buildJsonRequest(
        "http://localhost/api/documents",
        "POST",
        {
          title: "STNK Avanza Hitam",
          documentNumber: "STNK-7788",
          categoryId: catKendaraanId,
          ownerId: adminId,
          assetId: vehicle.id,
          expiryDate: "2027-07-01",
          visibility: "family_shared",
        },
        adminCookies
      )
    );
    await createDoc(
      buildJsonRequest(
        "http://localhost/api/documents",
        "POST",
        {
          title: "Catatan Asuransi Pribadi Ayah",
          categoryId: catKendaraanId,
          ownerId: adminId,
          assetId: vehicle.id,
          visibility: "owner_only",
        },
        adminCookies
      )
    );
    await createDoc(
      buildJsonRequest(
        "http://localhost/api/documents",
        "POST",
        {
          title: "BPKB Asli Avanza",
          categoryId: catKendaraanId,
          ownerId: adminId,
          assetId: vehicle.id,
          visibility: "vault_only",
          isVault: true,
        },
        adminCookies
      )
    );

    // Resolve QR oleh member biasa
    const qrRes = await resolveVehicleQr(
      buildGetRequest(`http://localhost/api/vehicles/qr/${vehicle.qrToken}`, memberCookies),
      { params: Promise.resolve({ token: vehicle.qrToken }) }
    );
    expect(qrRes.status).toBe(200);
    const qrData = await qrRes.json();

    expect(qrData.asset.photoUrl).toMatch(/^\/api\/files\//);
    expect(qrData.serviceLogs).toHaveLength(4);
    expect(qrData.recentServices).toHaveLength(3);
    expect(qrData.fuelLogs).toHaveLength(4);
    expect(qrData.recentFuel).toHaveLength(3);

    // Nota servis terbaru memiliki signed receiptUrl yang dapat dibuka oleh member
    const latestService = qrData.serviceLogs[0];
    expect(latestService.workshopName).toBe("Bengkel Auto 4");
    expect(latestService.receiptUrl).toMatch(/^\/api\/files\//);
    const receiptToken = latestService.receiptUrl.split("/api/files/")[1];
    const receiptFetch = await fetchPrivateFile(
      buildGetRequest(`http://localhost/api/files/${receiptToken}`, memberCookies),
      { params: Promise.resolve({ token: receiptToken }) }
    );
    expect(receiptFetch.status).toBe(200);

    // Dokumen hanya mengembalikan STNK shared, bukan BPKB Brankas atau owner_only milik Ayah
    expect(qrData.documents).toHaveLength(1);
    expect(qrData.documents[0].title).toBe("STNK Avanza Hitam");
  });
});
