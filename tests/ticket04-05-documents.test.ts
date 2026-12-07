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
import { POST as createAsset } from "@/app/api/assets/route";
import { GET as listDocs, POST as createDoc } from "@/app/api/documents/route";
import { GET as getDocDetail, DELETE as deleteDoc } from "@/app/api/documents/[id]/route";
import {
  POST as uploadAttachment,
  PATCH as reorderAttachments,
} from "@/app/api/documents/[id]/attachments/route";
import { GET as fetchPrivateFile } from "@/app/api/files/[token]/route";
import { GET as getMemberDetail } from "@/app/api/members/[id]/route";
import { GET as getAssetDetail } from "@/app/api/assets/[id]/route";

describe("Tickets 04 & 05: Arsip Dokumen Multi-Lampiran, Signed URL, Pencarian & Filter", () => {
  let dataDir = "";
  let adminCookies: Record<string, string> = {};
  let memberCookies: Record<string, string> = {};
  let adminId = "";
  let memberId = "";
  let catKendaraanId = "";
  let catIdentitasId = "";
  let assetMobilId = "";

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
    memberId = (await accRes.json()).member.id;

    const catsRes = await getCategories(
      buildGetRequest("http://localhost/api/categories", adminCookies)
    );
    const { categories } = await catsRes.json();
    catIdentitasId = categories.find(
      (c: { slug: string }) => c.slug === "identitas-kependudukan"
    ).id;
    catKendaraanId = categories.find((c: { slug: string }) => c.slug === "kendaraan").id;

    const assetRes = await createAsset(
      buildJsonRequest(
        "http://localhost/api/assets",
        "POST",
        { type: "vehicle", name: "Avanza Hitam", plateNumber: "B 1234 XYZ" },
        adminCookies
      )
    );
    assetMobilId = (await assetRes.json()).asset.id;
  });

  afterEach(() => {
    cleanupDataDir(dataDir);
  });

  it("mendukung multi-lampiran, urutan halaman, signed URL privat, dan isolasi visibilitas owner_only", async () => {
    // Dokumen bersama keluarga + multi lampiran
    const stnkRes = await createDoc(
      buildJsonRequest(
        "http://localhost/api/documents",
        "POST",
        {
          title: "STNK Avanza Hitam",
          documentNumber: "STNK-998877",
          categoryId: catKendaraanId,
          ownerId: adminId,
          assetId: assetMobilId,
          physicalLocation: "Bantex Biru - Sekat 2",
          tags: ["pajak", "mobil"],
          visibility: "family_shared",
        },
        adminCookies
      )
    );
    expect(stnkRes.status).toBe(201);
    const { document: stnkDoc } = await stnkRes.json();

    // Dokumen rahasia milik Admin (owner_only)
    const privateDocRes = await createDoc(
      buildJsonRequest(
        "http://localhost/api/documents",
        "POST",
        {
          title: "Slip Gaji Rahasia Ayah",
          documentNumber: "SLIP-001",
          categoryId: catIdentitasId,
          ownerId: adminId,
          visibility: "owner_only",
        },
        adminCookies
      )
    );
    expect(privateDocRes.status).toBe(201);
    const { document: privateDoc } = await privateDocRes.json();

    // Upload 2 lampiran ke STNK
    const formData = new FormData();
    formData.append(
      "files",
      new File([Buffer.from("%PDF-1.4 page1")], "stnk-depan.pdf", {
        type: "application/pdf",
      })
    );
    formData.append(
      "files",
      new File([Buffer.from([0x89, 0x50, 0x4e, 0x47])], "notice-pajak.png", {
        type: "image/png",
      })
    );
    const cookieHeader = Object.entries(adminCookies)
      .map(([k, v]) => `${k}=${v}`)
      .join("; ");
    const uploadReq = new NextRequest(
      `http://localhost/api/documents/${stnkDoc.id}/attachments`,
      {
        method: "POST",
        headers: { cookie: cookieHeader },
        body: formData,
      }
    );
    const uploadRes = await uploadAttachment(uploadReq, {
      params: Promise.resolve({ id: stnkDoc.id }),
    });
    expect(uploadRes.status).toBe(201);
    const { attachments } = await uploadRes.json();
    expect(attachments).toHaveLength(2);

    // Reorder halaman lampiran
    const reorderRes = await reorderAttachments(
      buildJsonRequest(
        `http://localhost/api/documents/${stnkDoc.id}/attachments`,
        "PATCH",
        { attachmentIds: [attachments[1].id, attachments[0].id] },
        adminCookies
      ),
      { params: Promise.resolve({ id: stnkDoc.id }) }
    );
    expect(reorderRes.status).toBe(200);
    const reordered = await reorderRes.json();
    expect(reordered.attachments[0].id).toBe(attachments[1].id);

    // Signed URL dapat dibuka oleh pemilik sesi
    const token = attachments[0].previewUrl.split("/api/files/")[1];
    const fileRes = await fetchPrivateFile(
      buildGetRequest(`http://localhost/api/files/${token}`, adminCookies),
      { params: Promise.resolve({ token }) }
    );
    expect(fileRes.status).toBe(200);

    // Signed URL ditolak tanpa login
    const anonFileRes = await fetchPrivateFile(
      buildGetRequest(`http://localhost/api/files/${token}`),
      { params: Promise.resolve({ token }) }
    );
    expect(anonFileRes.status).toBe(403);

    // Member hanya melihat family_shared, tidak melihat owner_only milik Admin
    const memberList = await (
      await listDocs(buildGetRequest("http://localhost/api/documents", memberCookies))
    ).json();
    expect(memberList.documents).toHaveLength(1);
    expect(memberList.documents[0].id).toBe(stnkDoc.id);

    const memberAccessPrivate = await getDocDetail(
      buildGetRequest(`http://localhost/api/documents/${privateDoc.id}`, memberCookies),
      { params: Promise.resolve({ id: privateDoc.id }) }
    );
    expect(memberAccessPrivate.status).toBe(403);

    // Member tidak boleh menghapus dokumen permanen
    const memberDel = await deleteDoc(
      buildJsonRequest(
        `http://localhost/api/documents/${stnkDoc.id}`,
        "DELETE",
        undefined,
        memberCookies
      ),
      { params: Promise.resolve({ id: stnkDoc.id }) }
    );
    expect(memberDel.status).toBe(403);
  });

  it("mendukung pencarian cepat (judul, nomor, tag, lokasi fisik) & filter multi-dimensi", async () => {
    await createDoc(
      buildJsonRequest(
        "http://localhost/api/documents",
        "POST",
        {
          title: "BPKB Avanza",
          documentNumber: "BPKB-777111",
          categoryId: catKendaraanId,
          ownerId: adminId,
          assetId: assetMobilId,
          physicalLocation: "Brankas Atas",
          tags: ["kendaraan", "asli"],
        },
        adminCookies
      )
    );

    await createDoc(
      buildJsonRequest(
        "http://localhost/api/documents",
        "POST",
        {
          title: "KTP Ibu Ani",
          documentNumber: "3275010101900001",
          categoryId: catIdentitasId,
          ownerId: memberId,
          physicalLocation: "Dompet Ibu",
          tags: ["identitas"],
        },
        memberCookies
      )
    );

    const byLocation = await (
      await listDocs(
        buildGetRequest(
          "http://localhost/api/documents?q=Brankas%20Atas",
          adminCookies
        )
      )
    ).json();
    expect(byLocation.documents).toHaveLength(1);
    expect(byLocation.documents[0].title).toBe("BPKB Avanza");

    const byOwnerAndCat = await (
      await listDocs(
        buildGetRequest(
          `http://localhost/api/documents?ownerId=${memberId}&categoryId=${catIdentitasId}`,
          adminCookies
        )
      )
    ).json();
    expect(byOwnerAndCat.documents).toHaveLength(1);
    expect(byOwnerAndCat.documents[0].title).toBe("KTP Ibu Ani");

    const memberDetail = await (
      await getMemberDetail(
        buildGetRequest(`http://localhost/api/members/${memberId}`, adminCookies),
        { params: Promise.resolve({ id: memberId }) }
      )
    ).json();
    expect(memberDetail.documents).toHaveLength(1);

    const assetDetail = await (
      await getAssetDetail(
        buildGetRequest(`http://localhost/api/assets/${assetMobilId}`, adminCookies),
        { params: Promise.resolve({ id: assetMobilId }) }
      )
    ).json();
    expect(assetDetail.documents).toHaveLength(1);
  });
});
