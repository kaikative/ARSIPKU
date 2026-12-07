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
import { GET as getDocDetail, PATCH as patchDoc } from "@/app/api/documents/[id]/route";
import {
  POST as uploadAttachment,
  DELETE as deleteAttachment,
} from "@/app/api/documents/[id]/attachments/route";
import { GET as fetchPrivateFile } from "@/app/api/files/[token]/route";

describe("Bantex Dokumen: Edit Metadata, Hapus Lampiran & PDF Viewer Signed URL", () => {
  let dataDir = "";
  let adminCookies: Record<string, string> = {};
  let ownerCookies: Record<string, string> = {};
  let otherMemberCookies: Record<string, string> = {};
  let ownerId = "";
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

    const inv1 = await createInvite(
      buildJsonRequest(
        "http://localhost/api/auth/invites",
        "POST",
        { email: "ibu@keluarga.id", fullName: "Ibu Ani", role: "member" },
        adminCookies
      )
    );
    const acc1 = await acceptInvite(
      buildJsonRequest("http://localhost/api/auth/accept-invite", "POST", {
        token: (await inv1.json()).inviteToken,
        password: "PasswordIbu123",
      })
    );
    ownerCookies = extractCookies(acc1);
    ownerId = (await acc1.json()).member.id;

    const inv2 = await createInvite(
      buildJsonRequest(
        "http://localhost/api/auth/invites",
        "POST",
        { email: "adik@keluarga.id", fullName: "Adik Sari", role: "member" },
        adminCookies
      )
    );
    const acc2 = await acceptInvite(
      buildJsonRequest("http://localhost/api/auth/accept-invite", "POST", {
        token: (await inv2.json()).inviteToken,
        password: "PasswordAdik123",
      })
    );
    otherMemberCookies = extractCookies(acc2);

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

  it("mengizinkan Admin & pemilik edit metadata, hapus lampiran bersih dari storage, dan melayani PDF signed URL", async () => {
    const docRes = await createDoc(
      buildJsonRequest(
        "http://localhost/api/documents",
        "POST",
        {
          title: "Paspor Ibu Ani",
          documentNumber: "C1234567",
          categoryId: catIdentitasId,
          ownerId,
          physicalLocation: "Bantex Hijau - Sekat 1",
          visibility: "family_shared",
        },
        ownerCookies
      )
    );
    expect(docRes.status).toBe(201);
    const { document: doc } = await docRes.json();

    // Buat 2 lampiran PDF valid
    const pdf = await PDFDocument.create();
    pdf.addPage([400, 300]);
    const pdfBytes = Buffer.from(await pdf.save());

    const fd = new FormData();
    fd.append("files", new File([pdfBytes], "paspor-hal1.pdf", { type: "application/pdf" }));
    fd.append("files", new File([pdfBytes], "paspor-hal2-buram.pdf", { type: "application/pdf" }));
    const ownerCookieHeader = Object.entries(ownerCookies)
      .map(([k, v]) => `${k}=${v}`)
      .join("; ");
    const upRes = await uploadAttachment(
      new NextRequest(`http://localhost/api/documents/${doc.id}/attachments`, {
        method: "POST",
        headers: { cookie: ownerCookieHeader },
        body: fd,
      }),
      { params: Promise.resolve({ id: doc.id }) }
    );
    expect(upRes.status).toBe(201);
    const { attachments } = await upRes.json();
    expect(attachments).toHaveLength(2);

    // Signed URL mengembalikan binary PDF valid untuk PDF.js viewer
    const token1 = attachments[0].previewUrl.split("/api/files/")[1];
    const pdfFetch = await fetchPrivateFile(
      buildGetRequest(`http://localhost/api/files/${token1}`, ownerCookies),
      { params: Promise.resolve({ token: token1 }) }
    );
    expect(pdfFetch.status).toBe(200);
    expect(pdfFetch.headers.get("content-type")).toBe("application/pdf");
    expect(pdfFetch.headers.get("cache-control")).toBe("private, no-store, max-age=0");
    const fetchedBuf = Buffer.from(await pdfFetch.arrayBuffer());
    expect(fetchedBuf.toString("latin1").startsWith("%PDF-")).toBe(true);

    // Transport JSON base64 (?encoding=base64) agar tidak dicegat IDM di browser
    const pdfBase64Res = await fetchPrivateFile(
      buildGetRequest(`http://localhost/api/files/${token1}?encoding=base64`, ownerCookies),
      { params: Promise.resolve({ token: token1 }) }
    );
    expect(pdfBase64Res.status).toBe(200);
    expect(pdfBase64Res.headers.get("content-type")).toContain("application/json");
    const pdfBase64Json = await pdfBase64Res.json();
    expect(Buffer.from(pdfBase64Json.data, "base64").toString("latin1").startsWith("%PDF-")).toBe(
      true
    );

    // Pemilik dapat edit metadata; anggota lain ditolak; member tidak boleh ubah jadi Brankas
    const ownerPatch = await patchDoc(
      buildJsonRequest(
        `http://localhost/api/documents/${doc.id}`,
        "PATCH",
        {
          title: "Paspor Baru Ibu Ani",
          physicalLocation: "Brankas Kecil",
          expiryDate: "2031-12-07",
          tags: ["paspor", "perjalanan"],
        },
        ownerCookies
      ),
      { params: Promise.resolve({ id: doc.id }) }
    );
    expect(ownerPatch.status).toBe(200);
    expect((await ownerPatch.json()).document.title).toBe("Paspor Baru Ibu Ani");

    const otherPatch = await patchDoc(
      buildJsonRequest(
        `http://localhost/api/documents/${doc.id}`,
        "PATCH",
        { title: "Diubah Orang Lain" },
        otherMemberCookies
      ),
      { params: Promise.resolve({ id: doc.id }) }
    );
    expect(otherPatch.status).toBe(403);

    const vaultPatch = await patchDoc(
      buildJsonRequest(
        `http://localhost/api/documents/${doc.id}`,
        "PATCH",
        { isVault: true },
        ownerCookies
      ),
      { params: Promise.resolve({ id: doc.id }) }
    );
    expect(vaultPatch.status).toBe(403);

    // Anggota lain ditolak menghapus lampiran
    const otherDeleteAtt = await deleteAttachment(
      buildJsonRequest(
        `http://localhost/api/documents/${doc.id}/attachments?attachmentId=${attachments[1].id}`,
        "DELETE",
        undefined,
        otherMemberCookies
      ),
      { params: Promise.resolve({ id: doc.id }) }
    );
    expect(otherDeleteAtt.status).toBe(403);

    // Pemilik berhasil menghapus lampiran ke-2, dan file fisiknya ikut terhapus (404 saat diakses)
    const token2 = attachments[1].previewUrl.split("/api/files/")[1];
    const ownerDeleteAtt = await deleteAttachment(
      buildJsonRequest(
        `http://localhost/api/documents/${doc.id}/attachments?attachmentId=${attachments[1].id}`,
        "DELETE",
        undefined,
        ownerCookies
      ),
      { params: Promise.resolve({ id: doc.id }) }
    );
    expect(ownerDeleteAtt.status).toBe(200);

    const afterDeleteFetch = await fetchPrivateFile(
      buildGetRequest(`http://localhost/api/files/${token2}`, ownerCookies),
      { params: Promise.resolve({ token: token2 }) }
    );
    expect(afterDeleteFetch.status).toBe(404);

    // Admin juga bisa menghapus lampiran tersisa
    const adminDeleteAtt = await deleteAttachment(
      buildJsonRequest(
        `http://localhost/api/documents/${doc.id}/attachments?attachmentId=${attachments[0].id}`,
        "DELETE",
        undefined,
        adminCookies
      ),
      { params: Promise.resolve({ id: doc.id }) }
    );
    expect(adminDeleteAtt.status).toBe(200);

    const detailAfter = await (
      await getDocDetail(
        buildGetRequest(`http://localhost/api/documents/${doc.id}`, adminCookies),
        { params: Promise.resolve({ id: doc.id }) }
      )
    ).json();
    expect(detailAfter.attachments).toHaveLength(0);
  });
});
