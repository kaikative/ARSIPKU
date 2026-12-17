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
import { POST as createDoc } from "@/app/api/documents/route";
import { POST as uploadAttachment } from "@/app/api/documents/[id]/attachments/route";
import { POST as setupVault } from "@/app/api/vault/setup/route";
import { POST as unlockVault } from "@/app/api/vault/unlock/route";
import { GET as getDashboardSummary } from "@/app/api/dashboard/summary/route";
import { formatBytesId } from "@/lib/dashboard/summary";
import { getDesktopNavGroups } from "@/lib/navigation";

const SAMPLE_BYTES = Buffer.alloc(2048, 0x41); // 2 KB exact

function cookieHeader(cookies: Record<string, string>): string {
  return Object.entries(cookies)
    .map(([k, v]) => `${k}=${v}`)
    .join("; ");
}

describe("Redesign Dashboard & Sidebar Desktop Modern", () => {
  let dataDir = "";
  let adminCookies: Record<string, string> = {};
  let adminId = "";
  let memberCookies: Record<string, string> = {};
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

    const invRes = await createInvite(
      buildJsonRequest(
        "http://localhost/api/auth/invites",
        "POST",
        { email: "ibu@keluarga.id", fullName: "Ibu Ani", role: "member" },
        adminCookies
      )
    );
    const accRes = await acceptInvite(
      buildJsonRequest("http://localhost/api/auth/accept-invite", "POST", {
        token: (await invRes.json()).inviteToken,
        password: "PasswordIbu123",
      })
    );
    memberCookies = extractCookies(accRes);

    const catRes = await getCategories(
      buildGetRequest("http://localhost/api/categories", adminCookies)
    );
    catIdentitasId = (await catRes.json()).categories.find(
      (c: { slug: string }) => c.slug === "identitas-kependudukan"
    ).id;
  });

  afterEach(() => {
    cleanupDataDir(dataDir);
  });

  it("mengembalikan statistik penyimpanan nyata, pengingat aktif & aktivitas aman sesuai peran", async () => {
    const anonRes = await getDashboardSummary(
      buildGetRequest("http://localhost/api/dashboard/summary")
    );
    expect(anonRes.status).toBe(401);

    // Dokumen bersama dengan jatuh tempo 10 hari lagi -> masuk alert & lampiran 2 KB
    const soonDate = new Date(Date.now() + 10 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
    const sharedRes = await createDoc(
      buildJsonRequest(
        "http://localhost/api/documents",
        "POST",
        {
          title: "Paspor Ayah Budi",
          categoryId: catIdentitasId,
          ownerId: adminId,
          expiryDate: soonDate,
          visibility: "family_shared",
        },
        adminCookies
      )
    );
    const sharedDoc = (await sharedRes.json()).document;

    const fd = new FormData();
    fd.append("files", new File([new Uint8Array(SAMPLE_BYTES)], "paspor.png", { type: "image/png" }));
    const upRes = await uploadAttachment(
      new NextRequest(`http://localhost/api/documents/${sharedDoc.id}/attachments`, {
        method: "POST",
        headers: { cookie: cookieHeader(adminCookies) },
        body: fd,
      }),
      { params: Promise.resolve({ id: sharedDoc.id }) }
    );
    expect(upRes.status).toBe(201);

    // Dokumen owner_only milik Admin & setup+unlock Vault (aktivitas sensitif)
    await createDoc(
      buildJsonRequest(
        "http://localhost/api/documents",
        "POST",
        {
          title: "Catatan Pribadi Admin",
          categoryId: catIdentitasId,
          ownerId: adminId,
          visibility: "owner_only",
        },
        adminCookies
      )
    );
    await setupVault(
      buildJsonRequest("http://localhost/api/vault/setup", "POST", { pin: "112244" }, adminCookies)
    );
    await unlockVault(
      buildJsonRequest("http://localhost/api/vault/unlock", "POST", { pin: "112244" }, adminCookies)
    );

    // Member biasa melihat storageUsedBytes nyata, alert, tapi hanya aktivitas Paspor (tanpa vault & owner_only admin)
    const memberSumRes = await getDashboardSummary(
      buildGetRequest("http://localhost/api/dashboard/summary", memberCookies)
    );
    expect(memberSumRes.status).toBe(200);
    const memberSum = await memberSumRes.json();

    expect(memberSum.storageUsedBytes).toBe(2048);
    expect(memberSum.storageUsedPercent).toBeGreaterThanOrEqual(1);
    expect(memberSum.newDocumentsLast30Days).toBe(1);
    expect(memberSum.urgentAlertCount).toBe(1);
    expect(memberSum.recentActivities).toHaveLength(1);
    expect(memberSum.recentActivities[0].targetLabel).toBe("Paspor Ayah Budi");
    const memberIdentitas = memberSum.categoryDistribution.find(
      (c: { categoryId: string }) => c.categoryId === catIdentitasId
    );
    expect(memberIdentitas.count).toBe(1);
    expect(memberSum.monthlyVehicleSpend).toHaveLength(6);

    // Admin melihat semua aktivitas terbaru termasuk Vault & owner_only (tanpa PIN)
    const adminSumRes = await getDashboardSummary(
      buildGetRequest("http://localhost/api/dashboard/summary", adminCookies)
    );
    expect(adminSumRes.status).toBe(200);
    const adminSum = await adminSumRes.json();

    expect(adminSum.newDocumentsLast30Days).toBe(2);
    const adminIdentitas = adminSum.categoryDistribution.find(
      (c: { categoryId: string }) => c.categoryId === catIdentitasId
    );
    expect(adminIdentitas.count).toBe(2);
    expect(adminSum.recentActivities).toHaveLength(4);
    expect(adminSum.recentActivities[0].action).toBe("vault.unlock");
    expect(JSON.stringify(adminSum.recentActivities)).not.toContain("112244");
  });

  it("mengelompokkan navigasi Desktop menjadi 3 grup untuk Admin dan 2 grup untuk Member", () => {
    const adminGroups = getDesktopNavGroups("admin");
    expect(adminGroups.map((g) => g.id)).toEqual(["main", "management", "security"]);
    expect(adminGroups[0].items.map((i) => i.id)).toEqual([
      "dashboard",
      "documents",
      "categories",
      "emergency",
    ]);
    expect(adminGroups[2].items.map((i) => i.id)).toEqual(["vault", "settings"]);

    const memberGroups = getDesktopNavGroups("member");
    expect(memberGroups.map((g) => g.id)).toEqual(["main", "management"]);

    expect(formatBytesId(0)).toBe("0 MB");
    expect(formatBytesId(2048)).toBe("2 KB");
    expect(formatBytesId(10 * 1024 * 1024 * 1024)).toBe("10 GB");
  });
});
