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
import { GET as listDocs, POST as createDoc } from "@/app/api/documents/route";
import { POST as uploadAttachment } from "@/app/api/documents/[id]/attachments/route";
import { POST as setupVault } from "@/app/api/vault/setup/route";
import { POST as unlockVault } from "@/app/api/vault/unlock/route";
import { GET as exportBackup } from "@/app/api/backup/export/route";

describe("Tickets 12 & 13: Mode Offline Darurat & Export Backup ZIP", () => {
  let dataDir = "";
  let adminCookies: Record<string, string> = {};
  let memberCookies: Record<string, string> = {};
  let adminId = "";
  let catIdentitasId = "";
  let catPropertiId = "";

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
    const { inviteToken } = await invRes.json();
    const accRes = await acceptInvite(
      buildJsonRequest("http://localhost/api/auth/accept-invite", "POST", {
        token: inviteToken,
        password: "PasswordIbu123",
      })
    );
    memberCookies = extractCookies(accRes);

    const catsRes = await getCategories(
      buildGetRequest("http://localhost/api/categories", adminCookies)
    );
    const { categories } = await catsRes.json();
    catIdentitasId = categories.find(
      (c: { slug: string }) => c.slug === "identitas-kependudukan"
    ).id;
    catPropertiId = categories.find(
      (c: { slug: string }) => c.slug === "properti-hunian"
    ).id;
  });

  afterEach(() => {
    cleanupDataDir(dataDir);
  });

  it("mendukung penandaan Dokumen Darurat Offline dan mengekspor Backup ZIP penuh dengan proteksi Brankas", async () => {
    // Dokumen darurat (KTP)
    const ktpRes = await createDoc(
      buildJsonRequest(
        "http://localhost/api/documents",
        "POST",
        {
          title: "KTP Ayah",
          documentNumber: "3275010101850001",
          categoryId: catIdentitasId,
          ownerId: adminId,
          physicalLocation: "Dompet",
          isEmergencyOffline: true,
        },
        adminCookies
      )
    );
    const { document: ktpDoc } = await ktpRes.json();

    // Dokumen Brankas (SHM) tidak boleh masuk darurat offline
    const shmRes = await createDoc(
      buildJsonRequest(
        "http://localhost/api/documents",
        "POST",
        {
          title: "SHM Rumah Utama",
          documentNumber: "SHM-554433",
          categoryId: catPropertiId,
          ownerId: adminId,
          physicalLocation: "Brankas",
          isVault: true,
          isEmergencyOffline: true,
        },
        adminCookies
      )
    );
    const { document: shmDoc } = await shmRes.json();
    expect(shmDoc.isEmergencyOffline).toBe(false);

    // Upload lampiran ke keduanya
    const cookieHeader = Object.entries(adminCookies)
      .map(([k, v]) => `${k}=${v}`)
      .join("; ");

    const fd1 = new FormData();
    fd1.append("files", new File([Buffer.from("ktp-bytes")], "ktp.jpg", { type: "image/jpeg" }));
    await uploadAttachment(
      new NextRequest(`http://localhost/api/documents/${ktpDoc.id}/attachments`, {
        method: "POST",
        headers: { cookie: cookieHeader },
        body: fd1,
      }),
      { params: Promise.resolve({ id: ktpDoc.id }) }
    );

    const fd2 = new FormData();
    fd2.append("files", new File([Buffer.from("shm-bytes")], "shm.pdf", { type: "application/pdf" }));
    await uploadAttachment(
      new NextRequest(`http://localhost/api/documents/${shmDoc.id}/attachments`, {
        method: "POST",
        headers: { cookie: cookieHeader },
        body: fd2,
      }),
      { params: Promise.resolve({ id: shmDoc.id }) }
    );

    // Filter emergencyOnly hanya mengembalikan KTP
    const emergencyList = await (
      await listDocs(
        buildGetRequest("http://localhost/api/documents?emergencyOnly=1", memberCookies)
      )
    ).json();
    expect(emergencyList.documents).toHaveLength(1);
    expect(emergencyList.documents[0].id).toBe(ktpDoc.id);

    // Member ditolak export backup
    const memberExport = await exportBackup(
      buildGetRequest("http://localhost/api/backup/export?includeVault=false", memberCookies)
    );
    expect(memberExport.status).toBe(403);

    // Admin includeVault=true saat Brankas terkunci ditolak
    await setupVault(
      buildJsonRequest("http://localhost/api/vault/setup", "POST", { pin: "123456" }, adminCookies)
    );
    const lockedExport = await exportBackup(
      buildGetRequest("http://localhost/api/backup/export?includeVault=true", adminCookies)
    );
    expect(lockedExport.status).toBe(403);

    // Admin includeVault=false menghasilkan ZIP valid tanpa dokumen Brankas
    const nonVaultRes = await exportBackup(
      buildGetRequest("http://localhost/api/backup/export?includeVault=false", adminCookies)
    );
    expect(nonVaultRes.status).toBe(200);
    const zip1 = await JSZip.loadAsync(Buffer.from(await nonVaultRes.arrayBuffer()));
    expect(zip1.file("metadata.json")).toBeTruthy();
    expect(zip1.file("metadata.csv")).toBeTruthy();
    const meta1 = JSON.parse(await zip1.file("metadata.json")!.async("string"));
    expect(meta1.documents).toHaveLength(1);
    expect(zip1.file("dokumen/identitas-kependudukan/KTP_Ayah/1-ktp.jpg")).toBeTruthy();

    // Admin unlock Brankas lalu includeVault=true menyertakan SHM
    const unlockRes = await unlockVault(
      buildJsonRequest("http://localhost/api/vault/unlock", "POST", { pin: "123456" }, adminCookies)
    );
    const unlockedCookies = { ...adminCookies, ...extractCookies(unlockRes) };
    const fullExport = await exportBackup(
      buildGetRequest("http://localhost/api/backup/export?includeVault=true", unlockedCookies)
    );
    expect(fullExport.status).toBe(200);
    const zip2 = await JSZip.loadAsync(Buffer.from(await fullExport.arrayBuffer()));
    const meta2 = JSON.parse(await zip2.file("metadata.json")!.async("string"));
    expect(meta2.documents).toHaveLength(2);
    expect(zip2.file("dokumen/properti-hunian/SHM_Rumah_Utama/1-shm.pdf")).toBeTruthy();
  });
});
