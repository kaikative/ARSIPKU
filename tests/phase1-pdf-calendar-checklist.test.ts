import { NextRequest } from "next/server";
import { PDFDocument } from "pdf-lib";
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
import { POST as createDoc } from "@/app/api/documents/route";
import { POST as uploadAttachment } from "@/app/api/documents/[id]/attachments/route";
import { POST as mergePdf } from "@/app/api/documents/merge-pdf/route";
import { GET as getCalendar } from "@/app/api/calendar/route";
import { GET as getCalendarIcs } from "@/app/api/calendar/ics/route";
import { POST as setupVault } from "@/app/api/vault/setup/route";
import { POST as lockVault } from "@/app/api/vault/lock/route";
import { POST as unlockVault } from "@/app/api/vault/unlock/route";
import { POST as createAsset } from "@/app/api/assets/route";
import { POST as createServiceLog } from "@/app/api/assets/[id]/services/route";
import { CHECKLIST_TEMPLATES, matchChecklistDocuments } from "@/lib/checklist/templates";
import type { Category, DocumentRecord } from "@/lib/types";

const PNG_1X1 = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8/5+hHgAHggJ/PchI7wAAAABJRU5ErkJggg==",
  "base64"
);

function cookieHeader(cookies: Record<string, string>): string {
  return Object.entries(cookies)
    .map(([k, v]) => `${k}=${v}`)
    .join("; ");
}

async function createSamplePdf(pageCount: number): Promise<Buffer> {
  const pdf = await PDFDocument.create();
  for (let i = 0; i < pageCount; i++) {
    pdf.addPage([420, 595]);
  }
  return Buffer.from(await pdf.save());
}

describe("Fase 1: Gabung PDF, Kalender Jatuh Tempo & Ceklis Administrasi", () => {
  let dataDir = "";
  let adminCookies: Record<string, string> = {};
  let adminId = "";
  let memberCookies: Record<string, string> = {};
  let memberId = "";
  let catIdentitasId = "";
  let catKendaraanId = "";
  let categories: Category[] = [];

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
    const bootJson = await bootRes.json();
    adminId = bootJson.member.id;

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
    const accJson = await accRes.json();
    memberId = accJson.member.id;

    const catRes = await getCategories(
      buildGetRequest("http://localhost/api/categories", adminCookies)
    );
    categories = (await catRes.json()).categories;
    catIdentitasId = categories.find((c) => c.slug === "identitas-kependudukan")!.id;
    catKendaraanId = categories.find((c) => c.slug === "kendaraan")!.id;
  });

  afterEach(() => {
    cleanupDataDir(dataDir);
  });

  async function uploadSingleFile(
    docId: string,
    fileBuffer: Buffer,
    fileName: string,
    mimeType: string,
    cookies: Record<string, string>
  ) {
    const fd = new FormData();
    fd.append("files", new File([new Uint8Array(fileBuffer)], fileName, { type: mimeType }));
    const res = await uploadAttachment(
      new NextRequest(`http://localhost/api/documents/${docId}/attachments`, {
        method: "POST",
        headers: { cookie: cookieHeader(cookies) },
        body: fd,
      }),
      { params: Promise.resolve({ id: docId }) }
    );
    expect(res.status).toBe(201);
  }

  it("menggabungkan dokumen gambar + PDF menjadi 1 PDF A4 ber-watermark dan menegakkan akses Brankas & owner_only", async () => {
    // Dokumen 1: milik keluarga (PNG 1 halaman)
    const doc1Res = await createDoc(
      buildJsonRequest(
        "http://localhost/api/documents",
        "POST",
        {
          title: "KTP Ayah Budi",
          documentNumber: "3275010101850001",
          categoryId: catIdentitasId,
          ownerId: adminId,
          visibility: "family_shared",
        },
        adminCookies
      )
    );
    const doc1 = (await doc1Res.json()).document;
    await uploadSingleFile(doc1.id, PNG_1X1, "ktp.png", "image/png", adminCookies);

    // Dokumen 2: milik keluarga (PDF 2 halaman)
    const doc2Res = await createDoc(
      buildJsonRequest(
        "http://localhost/api/documents",
        "POST",
        {
          title: "Kartu Keluarga Budi",
          documentNumber: "3275011212100002",
          categoryId: catIdentitasId,
          ownerId: adminId,
          visibility: "family_shared",
        },
        adminCookies
      )
    );
    const doc2 = (await doc2Res.json()).document;
    const pdf2Buf = await createSamplePdf(2);
    await uploadSingleFile(doc2.id, pdf2Buf, "kk.pdf", "application/pdf", adminCookies);

    // Dokumen 3: Pribadi milik Admin (owner_only)
    const privateRes = await createDoc(
      buildJsonRequest(
        "http://localhost/api/documents",
        "POST",
        {
          title: "Catatan Pribadi Ayah",
          categoryId: catIdentitasId,
          ownerId: adminId,
          visibility: "owner_only",
        },
        adminCookies
      )
    );
    const privateDoc = (await privateRes.json()).document;
    await uploadSingleFile(privateDoc.id, PNG_1X1, "private.png", "image/png", adminCookies);

    // Gabung oleh member atas doc1 + doc2 (3 halaman total) dengan watermark
    const mergeOkRes = await mergePdf(
      buildJsonRequest(
        "http://localhost/api/documents/merge-pdf",
        "POST",
        {
          documentIds: [doc1.id, doc2.id],
          watermarkText: "UNTUK KPR BANK 2026",
          fileName: "berkas kpr",
        },
        memberCookies
      )
    );
    expect(mergeOkRes.status).toBe(200);
    expect(mergeOkRes.headers.get("content-type")).toBe("application/pdf");
    expect(mergeOkRes.headers.get("x-page-count")).toBe("3");
    expect(mergeOkRes.headers.get("content-disposition")).toContain("berkas-kpr.pdf");

    const mergedBuf = Buffer.from(await mergeOkRes.arrayBuffer());
    const parsedPdf = await PDFDocument.load(mergedBuf);
    expect(parsedPdf.getPageCount()).toBe(3);

    // Member ditolak menggabungkan dokumen owner_only milik Admin
    const mergeForbiddenOwner = await mergePdf(
      buildJsonRequest(
        "http://localhost/api/documents/merge-pdf",
        "POST",
        { documentIds: [doc1.id, privateDoc.id] },
        memberCookies
      )
    );
    expect(mergeForbiddenOwner.status).toBe(403);

    // Setup & lock Brankas PIN lalu buat dokumen Brankas
    const vaultSetupRes = await setupVault(
      buildJsonRequest(
        "http://localhost/api/vault/setup",
        "POST",
        { pin: "246810" },
        adminCookies
      )
    );
    expect(vaultSetupRes.status).toBe(200);
    adminCookies = { ...adminCookies, ...extractCookies(vaultSetupRes) };

    const vaultDocRes = await createDoc(
      buildJsonRequest(
        "http://localhost/api/documents",
        "POST",
        {
          title: "Sertifikat SHM Rumah",
          categoryId: catIdentitasId,
          ownerId: adminId,
          visibility: "vault_only",
          isVault: true,
        },
        adminCookies
      )
    );
    const vaultDoc = (await vaultDocRes.json()).document;
    await uploadSingleFile(vaultDoc.id, PNG_1X1, "shm.png", "image/png", adminCookies);

    // Kunci brankas -> Admin pun harus ditolak (403) sebelum membuka PIN
    const lockRes = await lockVault();
    adminCookies = { ...adminCookies, ...extractCookies(lockRes) };

    const mergeLockedRes = await mergePdf(
      buildJsonRequest(
        "http://localhost/api/documents/merge-pdf",
        "POST",
        { documentIds: [doc1.id, vaultDoc.id] },
        adminCookies
      )
    );
    expect(mergeLockedRes.status).toBe(403);

    // Buka brankas -> Admin berhasil menggabungkan doc1 + vaultDoc
    const unlockRes = await unlockVault(
      buildJsonRequest(
        "http://localhost/api/vault/unlock",
        "POST",
        { pin: "246810" },
        adminCookies
      )
    );
    expect(unlockRes.status).toBe(200);
    adminCookies = { ...adminCookies, ...extractCookies(unlockRes) };

    const mergeUnlockedRes = await mergePdf(
      buildJsonRequest(
        "http://localhost/api/documents/merge-pdf",
        "POST",
        { documentIds: [doc1.id, vaultDoc.id] },
        adminCookies
      )
    );
    expect(mergeUnlockedRes.status).toBe(200);
    expect(mergeUnlockedRes.headers.get("x-page-count")).toBe("2");
  });

  it("mengagregasi jatuh tempo dokumen & jadwal servis kendaraan ke kalender + ekspor .ics yang valid", async () => {
    // Dokumen keluarga dengan jatuh tempo
    await createDoc(
      buildJsonRequest(
        "http://localhost/api/documents",
        "POST",
        {
          title: "STNK Motor Vario",
          documentNumber: "B 4321 XYZ",
          categoryId: catKendaraanId,
          ownerId: memberId,
          expiryDate: "2027-03-15",
          visibility: "family_shared",
        },
        memberCookies
      )
    );

    // Kendaraan + log servis dengan nextServiceDate
    const assetRes = await createAsset(
      buildJsonRequest(
        "http://localhost/api/assets",
        "POST",
        {
          type: "vehicle",
          name: "Honda Vario 160",
          plateNumber: "B 4321 XYZ",
          brandModel: "Honda 2024",
        },
        adminCookies
      )
    );
    expect(assetRes.status).toBe(201);
    const vehicle = (await assetRes.json()).asset;

    const srvRes = await createServiceLog(
      buildJsonRequest(
        `http://localhost/api/assets/${vehicle.id}/services`,
        "POST",
        {
          serviceDate: "2026-11-20",
          category: "oil_change",
          workshopName: "AHASS Depok",
          odometerKm: 5200,
          nextServiceDate: "2027-02-20",
          nextServiceKm: 7500,
          items: [{ name: "Oli MPX2", itemType: "oil", cost: 85000 }],
        },
        adminCookies
      ),
      { params: Promise.resolve({ id: vehicle.id }) }
    );
    expect(srvRes.status).toBe(201);

    // Setup vault & buat dokumen brankas dengan expiryDate
    const setupRes = await setupVault(
      buildJsonRequest("http://localhost/api/vault/setup", "POST", { pin: "112233" }, adminCookies)
    );
    adminCookies = { ...adminCookies, ...extractCookies(setupRes) };

    await createDoc(
      buildJsonRequest(
        "http://localhost/api/documents",
        "POST",
        {
          title: "Polis Rahasia Brankas",
          categoryId: catIdentitasId,
          ownerId: adminId,
          expiryDate: "2027-04-01",
          visibility: "vault_only",
          isVault: true,
        },
        adminCookies
      )
    );

    // Member biasa tidak boleh melihat agenda dokumen Brankas di kalender
    const calMemberRes = await getCalendar(
      buildGetRequest("http://localhost/api/calendar", memberCookies)
    );
    expect(calMemberRes.status).toBe(200);
    const memberEvents = (await calMemberRes.json()).events;
    expect(memberEvents).toHaveLength(2);
    expect(memberEvents[0].source).toBe("vehicle_service");
    expect(memberEvents[0].date).toBe("2027-02-20");
    expect(memberEvents[1].source).toBe("document_expiry");
    expect(memberEvents[1].date).toBe("2027-03-15");

    // Admin dengan Brankas terkunci hanya melihat 2 agenda non-brankas
    const calAdminLockedRes = await getCalendar(
      buildGetRequest("http://localhost/api/calendar", adminCookies)
    );
    expect((await calAdminLockedRes.json()).events).toHaveLength(2);

    // Setelah Admin membuka Brankas, ketiganya tampil
    const calUnlockRes = await unlockVault(
      buildJsonRequest("http://localhost/api/vault/unlock", "POST", { pin: "112233" }, adminCookies)
    );
    expect(calUnlockRes.status).toBe(200);
    adminCookies = { ...adminCookies, ...extractCookies(calUnlockRes) };

    const calAdminRes = await getCalendar(
      buildGetRequest("http://localhost/api/calendar", adminCookies)
    );
    expect((await calAdminRes.json()).events).toHaveLength(3);

    // Ekspor .ics menghasilkan format RFC 5545 yang valid
    const icsRes = await getCalendarIcs(
      buildGetRequest("http://localhost/api/calendar/ics", memberCookies)
    );
    expect(icsRes.status).toBe(200);
    expect(icsRes.headers.get("content-type")).toContain("text/calendar");
    const icsText = await icsRes.text();
    expect(icsText).toContain("BEGIN:VCALENDAR");
    expect(icsText).toContain("BEGIN:VEVENT");
    expect(icsText).toContain("DTSTART;VALUE=DATE:20270220");
    expect(icsText).toContain("DTSTART;VALUE=DATE:20270315");
    expect(icsText).not.toContain("Polis Rahasia Brankas");
    expect(icsText).toContain("END:VCALENDAR");
  });

  it("menyediakan 5 template Ceklis Indonesia dan mencocokkan dokumen secara otomatis", () => {
    expect(CHECKLIST_TEMPLATES.map((t) => t.id)).toEqual([
      "stnk",
      "paspor",
      "sekolah",
      "kpr",
      "darurat",
    ]);

    const fakeDocs: DocumentRecord[] = [
      {
        id: "d-ktp",
        title: "KTP Ayah Budi",
        documentNumber: "327501001",
        categoryId: catIdentitasId,
        ownerId: adminId,
        assetId: null,
        physicalLocation: "Map 1",
        issueDate: null,
        expiryDate: null,
        renewalCycle: "none",
        customRenewalMonths: null,
        reminderOffsets: [30, 7, 1],
        tags: ["ktp"],
        notes: "",
        visibility: "family_shared",
        isVault: false,
        isEmergencyOffline: false,
        createdBy: adminId,
        createdAt: "2026-01-01T00:00:00Z",
        updatedAt: "2026-01-01T00:00:00Z",
      },
      {
        id: "d-stnk",
        title: "STNK Mobil Avanza",
        documentNumber: "B 1234 ABC",
        categoryId: catKendaraanId,
        ownerId: adminId,
        assetId: null,
        physicalLocation: "Map 2",
        issueDate: null,
        expiryDate: "2027-05-01",
        renewalCycle: "annual",
        customRenewalMonths: null,
        reminderOffsets: [30, 7, 1],
        tags: ["stnk"],
        notes: "",
        visibility: "family_shared",
        isVault: false,
        isEmergencyOffline: false,
        createdBy: adminId,
        createdAt: "2026-01-01T00:00:00Z",
        updatedAt: "2026-01-01T00:00:00Z",
      },
    ];

    const stnkTemplate = CHECKLIST_TEMPLATES.find((t) => t.id === "stnk")!;
    const summary = matchChecklistDocuments(stnkTemplate, fakeDocs, categories);

    expect(summary.totalCount).toBe(4);
    expect(summary.matchedCount).toBe(2);
    expect(summary.requiredTotal).toBe(3);
    expect(summary.requiredMatched).toBe(2);
    expect(summary.items.find((i) => i.item.id === "stnk-ktp")?.matchedDocumentId).toBe("d-ktp");
    expect(summary.items.find((i) => i.item.id === "stnk-stnk")?.matchedDocumentId).toBe("d-stnk");
    expect(summary.items.find((i) => i.item.id === "stnk-bpkb")?.matchedDocumentId).toBeNull();
  });
});
