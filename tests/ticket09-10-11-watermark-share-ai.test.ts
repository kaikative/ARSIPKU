import zlib from "zlib";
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
import { GET as getCategories } from "@/app/api/categories/route";
import { POST as createDoc } from "@/app/api/documents/route";
import { POST as uploadAttachment } from "@/app/api/documents/[id]/attachments/route";
import { POST as watermarkDoc } from "@/app/api/documents/[id]/watermark/route";
import { POST as createBundle } from "@/app/api/bundles/route";
import { POST as revokeBundle } from "@/app/api/bundles/[id]/revoke/route";
import { GET as getShare, POST as unlockShare } from "@/app/api/share/[token]/route";
import { GET as getShareFile } from "@/app/api/share/[token]/file/[attachmentId]/route";
import { runOptInAiExtraction, type AiVisionProvider } from "@/lib/ai/vision";
import { updateDatabase } from "@/lib/db/store";

function extractPdfStreamsText(pdfBytes: Buffer): string {
  const raw = pdfBytes.toString("latin1");
  const chunks: string[] = [raw];
  const regex = /stream\r?\n([\s\S]*?)\r?\nendstream/g;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(raw)) !== null) {
    try {
      const inflated = zlib.inflateSync(Buffer.from(match[1], "latin1")).toString("latin1");
      chunks.push(inflated);
      const hexMatches = inflated.match(/<([0-9A-Fa-f]{4,})>/g) || [];
      for (const hm of hexMatches) {
        chunks.push(Buffer.from(hm.slice(1, -1), "hex").toString("latin1"));
      }
    } catch {
      // Abaikan stream yang tidak terkompresi zlib
    }
  }
  return chunks.join("\n");
}

describe("Tickets 09, 10 & 11: Watermark Dinamis, Paket Berkas Share Link & AI Vision Opt-in", () => {
  let dataDir = "";
  let adminCookies: Record<string, string> = {};
  let adminId = "";
  let catIdentitasId = "";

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

    const catsRes = await getCategories(
      buildGetRequest("http://localhost/api/categories", adminCookies)
    );
    const { categories } = await catsRes.json();
    catIdentitasId = categories.find(
      (c: { slug: string }) => c.slug === "identitas-kependudukan"
    ).id;
  });

  afterEach(() => {
    cleanupDataDir(dataDir);
  });

  it("membubuhkan watermark dinamis pada PDF unduhan serta mendukung Share Bundle ber-password & revoke", async () => {
    const docRes = await createDoc(
      buildJsonRequest(
        "http://localhost/api/documents",
        "POST",
        {
          title: "KTP Ayah Budi",
          documentNumber: "3275010101850001",
          categoryId: catIdentitasId,
          ownerId: adminId,
          physicalLocation: "Dompet Utama",
        },
        adminCookies
      )
    );
    const { document: ktpDoc } = await docRes.json();

    // Buat PDF valid dengan pdf-lib
    const samplePdf = await PDFDocument.create();
    samplePdf.addPage([400, 300]);
    const pdfBytes = Buffer.from(await samplePdf.save());

    const fd = new FormData();
    fd.append("files", new File([pdfBytes], "ktp-ayah.pdf", { type: "application/pdf" }));
    const cookieHeader = Object.entries(adminCookies)
      .map(([k, v]) => `${k}=${v}`)
      .join("; ");
    const upRes = await uploadAttachment(
      new NextRequest(`http://localhost/api/documents/${ktpDoc.id}/attachments`, {
        method: "POST",
        headers: { cookie: cookieHeader },
        body: fd,
      }),
      { params: Promise.resolve({ id: ktpDoc.id }) }
    );
    const { attachments } = await upRes.json();
    const attId = attachments[0].id as string;

    // Ticket 09: Unduh ber-watermark
    const wmText = "KHUSUS PENGAJUAN KPR BCA - 07/12/2026";
    const wmRes = await watermarkDoc(
      buildJsonRequest(
        `http://localhost/api/documents/${ktpDoc.id}/watermark`,
        "POST",
        { attachmentId: attId, watermarkText: wmText },
        adminCookies
      ),
      { params: Promise.resolve({ id: ktpDoc.id }) }
    );
    expect(wmRes.status).toBe(200);
    expect(wmRes.headers.get("content-type")).toBe("application/pdf");
    const wmBuffer = Buffer.from(await wmRes.arrayBuffer());
    expect(extractPdfStreamsText(wmBuffer)).toContain("KHUSUS PENGAJUAN KPR BCA");

    // Ticket 10: Paket Berkas ber-password + watermark wajib
    const bundleRes = await createBundle(
      buildJsonRequest(
        "http://localhost/api/bundles",
        "POST",
        {
          title: "Paket KPR Bank",
          documentIds: [ktpDoc.id],
          watermarkText: wmText,
          password: "RahasiaKPR2026",
          expiresInHours: 24,
        },
        adminCookies
      )
    );
    expect(bundleRes.status).toBe(201);
    const { bundle } = await bundleRes.json();

    // Akses tanpa password diminta password
    const promptRes = await getShare(
      buildGetRequest(`http://localhost/api/share/${bundle.token}`),
      { params: Promise.resolve({ token: bundle.token }) }
    );
    expect(promptRes.status).toBe(200);
    expect((await promptRes.json()).requiresPassword).toBe(true);

    // Unduh file sebelum verifikasi password ditolak
    const blockedFile = await getShareFile(
      buildGetRequest(`http://localhost/api/share/${bundle.token}/file/${attId}`),
      { params: Promise.resolve({ token: bundle.token, attachmentId: attId }) }
    );
    expect(blockedFile.status).toBe(403);

    // Password salah ditolak
    const wrongPass = await unlockShare(
      buildJsonRequest(`http://localhost/api/share/${bundle.token}`, "POST", {
        password: "salah",
      }),
      { params: Promise.resolve({ token: bundle.token }) }
    );
    expect(wrongPass.status).toBe(403);

    // Password benar membuka tautan & mengizinkan unduhan ber-watermark
    const unlockOk = await unlockShare(
      buildJsonRequest(`http://localhost/api/share/${bundle.token}`, "POST", {
        password: "RahasiaKPR2026",
      }),
      { params: Promise.resolve({ token: bundle.token }) }
    );
    expect(unlockOk.status).toBe(200);
    const unlockedBody = await unlockOk.json();
    const accessToken = unlockedBody.accessToken as string;

    const okFile = await getShareFile(
      buildGetRequest(
        `http://localhost/api/share/${bundle.token}/file/${attId}?access=${encodeURIComponent(
          accessToken
        )}`
      ),
      { params: Promise.resolve({ token: bundle.token, attachmentId: attId }) }
    );
    expect(okFile.status).toBe(200);
    const sharedBytes = Buffer.from(await okFile.arrayBuffer());
    expect(extractPdfStreamsText(sharedBytes)).toContain("KHUSUS PENGAJUAN KPR BCA");

    // Revoke link memblokir akses berikutnya
    const revRes = await revokeBundle(
      buildJsonRequest(
        `http://localhost/api/bundles/${bundle.id}/revoke`,
        "POST",
        {},
        adminCookies
      ),
      { params: Promise.resolve({ id: bundle.id }) }
    );
    expect(revRes.status).toBe(200);

    const afterRevoke = await getShare(
      buildGetRequest(`http://localhost/api/share/${bundle.token}`),
      { params: Promise.resolve({ token: bundle.token }) }
    );
    expect(afterRevoke.status).toBe(410);

    // Simulasi kedaluwarsa (expired)
    await updateDatabase((state) => {
      const target = state.shareBundles.find((b) => b.id === bundle.id)!;
      target.revokedAt = null;
      target.expiresAt = new Date(Date.now() - 60000).toISOString();
    });
    const afterExpire = await getShare(
      buildGetRequest(`http://localhost/api/share/${bundle.token}`),
      { params: Promise.resolve({ token: bundle.token }) }
    );
    expect(afterExpire.status).toBe(410);
  });

  it("menjalankan AI Vision Auto-Fill secara opt-in dengan fallback error yang aman", async () => {
    const stubProvider: AiVisionProvider = {
      async extractDocumentMetadata() {
        return {
          title: "STNK Mobil Keluarga",
          documentNumber: "B 1234 XYZ",
          ownerName: "Ayah Budi",
          issueDate: "2024-02-01",
          expiryDate: "2027-02-01",
          categorySlug: "kendaraan",
        };
      },
    };

    const draft = await runOptInAiExtraction(
      Buffer.from("dummy-image"),
      "image/jpeg",
      stubProvider
    );
    expect(draft.title).toBe("STNK Mobil Keluarga");
    expect(draft.documentNumber).toBe("B 1234 XYZ");
    expect(draft.expiryDate).toBe("2027-02-01");
    expect(draft.categorySlug).toBe("kendaraan");

    const failingProvider: AiVisionProvider = {
      async extractDocumentMetadata() {
        throw new Error("Gemini API timeout");
      },
    };
    await expect(
      runOptInAiExtraction(Buffer.from("dummy"), "image/jpeg", failingProvider)
    ).rejects.toThrow("Gemini API timeout");
  });
});
