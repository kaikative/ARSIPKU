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
import { DELETE as deleteAsset } from "@/app/api/assets/[id]/route";
import { POST as createDoc } from "@/app/api/documents/route";
import { PATCH as patchDoc } from "@/app/api/documents/[id]/route";
import { POST as setupVault } from "@/app/api/vault/setup/route";
import { POST as unlockVault } from "@/app/api/vault/unlock/route";
import { GET as getCalendar } from "@/app/api/calendar/route";
import { GET as getCalendarIcs } from "@/app/api/calendar/ics/route";
import { GET as getAuditLogs } from "@/app/api/audit/route";
import {
  GET as getPushStatus,
  POST as savePushSub,
  DELETE as deletePushSub,
} from "@/app/api/notifications/push/route";

describe("Fase 2: Elektronik & Garansi, Audit Keamanan Admin & PWA Push", () => {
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
    catIdentitasId = categories.find(
      (c: { slug: string }) => c.slug === "identitas-kependudukan"
    ).id;
  });

  afterEach(() => {
    cleanupDataDir(dataDir);
  });

  it("mendukung aset Elektronik & Garansi serta menyinkronkannya ke Kalender dan .ics", async () => {
    const elRes = await createAsset(
      buildJsonRequest(
        "http://localhost/api/assets",
        "POST",
        {
          type: "electronics",
          name: "AC Kamar Utama",
          brandModel: "Daikin Inverter 1 PK",
          serialNumber: "DK-2026-8891",
          purchaseDate: "2026-01-10",
          warrantyExpiryDate: "2028-01-10",
          nextMaintenanceDate: "2027-03-01",
          notes: "Cuci AC berkala setiap 3 bulan",
        },
        memberCookies
      )
    );
    expect(elRes.status).toBe(201);
    const { asset } = await elRes.json();
    expect(asset.type).toBe("electronics");
    expect(asset.qrToken).toBeNull();
    expect(asset.brandModel).toBe("Daikin Inverter 1 PK");
    expect(asset.warrantyExpiryDate).toBe("2028-01-10");

    const calRes = await getCalendar(
      buildGetRequest("http://localhost/api/calendar?source=electronics_warranty", memberCookies)
    );
    expect(calRes.status).toBe(200);
    const { events } = await calRes.json();
    expect(events).toHaveLength(2);
    expect(events.map((e: { date: string }) => e.date)).toEqual([
      "2027-03-01",
      "2028-01-10",
    ]);

    const icsRes = await getCalendarIcs(
      buildGetRequest(
        "http://localhost/api/calendar/ics?source=electronics_warranty",
        memberCookies
      )
    );
    const icsText = await icsRes.text();
    expect(icsText).toContain("Akhir Garansi: AC Kamar Utama");
    expect(icsText).toContain("Perawatan Rutin: AC Kamar Utama");

    const delRes = await deleteAsset(
      buildJsonRequest(`http://localhost/api/assets/${asset.id}`, "DELETE", {}, adminCookies),
      { params: Promise.resolve({ id: asset.id }) }
    );
    expect(delRes.status).toBe(200);
  });

  it("mencatat riwayat aktivitas penting tanpa membocorkan PIN dan membatasi akses Audit hanya untuk Admin", async () => {
    const docRes = await createDoc(
      buildJsonRequest(
        "http://localhost/api/documents",
        "POST",
        {
          title: "KTP Ayah",
          categoryId: catIdentitasId,
          ownerId: adminId,
          visibility: "family_shared",
        },
        adminCookies
      )
    );
    const doc = (await docRes.json()).document;

    await patchDoc(
      buildJsonRequest(
        `http://localhost/api/documents/${doc.id}`,
        "PATCH",
        { physicalLocation: "Map Biru Rak 1" },
        adminCookies
      ),
      { params: Promise.resolve({ id: doc.id }) }
    );

    const setupRes = await setupVault(
      buildJsonRequest("http://localhost/api/vault/setup", "POST", { pin: "987654" }, adminCookies)
    );
    expect(setupRes.status).toBe(200);

    const unlockRes = await unlockVault(
      buildJsonRequest(
        "http://localhost/api/vault/unlock",
        "POST",
        { pin: "987654" },
        adminCookies
      )
    );
    expect(unlockRes.status).toBe(200);

    // Anggota biasa ditolak melihat /api/audit
    const memberAuditRes = await getAuditLogs(
      buildGetRequest("http://localhost/api/audit", memberCookies)
    );
    expect(memberAuditRes.status).toBe(403);

    // Admin melihat seluruh catatan audit secara terurut terbaru -> terlama, tanpa PIN
    const adminAuditRes = await getAuditLogs(
      buildGetRequest("http://localhost/api/audit", adminCookies)
    );
    expect(adminAuditRes.status).toBe(200);
    const { logs } = await adminAuditRes.json();
    expect(logs.length).toBeGreaterThanOrEqual(4);
    expect(logs[0].action).toBe("vault.unlock");
    expect(JSON.stringify(logs)).not.toContain("987654");

    // Filter prefix vault
    const vaultFilterRes = await getAuditLogs(
      buildGetRequest("http://localhost/api/audit?prefix=vault", adminCookies)
    );
    const vaultLogs = (await vaultFilterRes.json()).logs;
    expect(vaultLogs).toHaveLength(2);
    expect(vaultLogs.every((l: { action: string }) => l.action.startsWith("vault."))).toBe(true);
  });

  it("mengelola langganan Web Push per anggota keluarga (GET/POST/DELETE)", async () => {
    const anonRes = await getPushStatus(buildGetRequest("http://localhost/api/notifications/push"));
    expect(anonRes.status).toBe(401);

    const initialRes = await getPushStatus(
      buildGetRequest("http://localhost/api/notifications/push", memberCookies)
    );
    expect(initialRes.status).toBe(200);
    expect((await initialRes.json()).subscribed).toBe(false);

    const postRes = await savePushSub(
      buildJsonRequest(
        "http://localhost/api/notifications/push",
        "POST",
        {
          endpoint: "https://push.example.test/sub/member-1",
          keys: {
            p256dh: "BNcRdreALRFXTkOOUHK1EtK2wtaz5Ry4YfYCA_0QTpQtUbVlUls0VJXg7A8u-Ts1XbjhazAkj7I99e8QcYP7DkM",
            auth: "tBHItJI5svbpez7KI4CCXg",
          },
        },
        memberCookies
      )
    );
    expect(postRes.status).toBe(201);

    // Upsert endpoint yang sama tidak menambah duplikat
    await savePushSub(
      buildJsonRequest(
        "http://localhost/api/notifications/push",
        "POST",
        {
          endpoint: "https://push.example.test/sub/member-1",
          keys: {
            p256dh: "BNcRdreALRFXTkOOUHK1EtK2wtaz5Ry4YfYCA_0QTpQtUbVlUls0VJXg7A8u-Ts1XbjhazAkj7I99e8QcYP7DkM",
            auth: "tBHItJI5svbpez7KI4CCXg",
          },
        },
        memberCookies
      )
    );

    const afterPost = await getPushStatus(
      buildGetRequest("http://localhost/api/notifications/push", memberCookies)
    );
    const afterJson = await afterPost.json();
    expect(afterJson.subscribed).toBe(true);
    expect(afterJson.subscriptionCount).toBe(1);

    const delRes = await deletePushSub(
      buildJsonRequest(
        "http://localhost/api/notifications/push",
        "DELETE",
        { endpoint: "https://push.example.test/sub/member-1" },
        memberCookies
      )
    );
    expect(delRes.status).toBe(200);
    expect((await delRes.json()).removed).toBe(1);

    const afterDel = await getPushStatus(
      buildGetRequest("http://localhost/api/notifications/push", memberCookies)
    );
    expect((await afterDel.json()).subscribed).toBe(false);
  });
});
