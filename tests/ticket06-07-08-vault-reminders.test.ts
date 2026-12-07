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
import { POST as createDoc, GET as listDocs } from "@/app/api/documents/route";
import { GET as getDocDetail } from "@/app/api/documents/[id]/route";
import { POST as renewDoc } from "@/app/api/documents/[id]/renew/route";
import { POST as setupVault } from "@/app/api/vault/setup/route";
import { POST as unlockVault } from "@/app/api/vault/unlock/route";
import { POST as lockVault } from "@/app/api/vault/lock/route";
import { PUT as saveNotificationSettings } from "@/app/api/settings/notifications/route";
import { GET as cronEndpoint } from "@/app/api/cron/reminders/route";
import { runDueReminders } from "@/lib/notifications/reminderRunner";
import type { NotificationTransport } from "@/lib/notifications/dispatcher";

describe("Tickets 06, 07 & 08: Brankas PIN, Jatuh Tempo & Pengingat Cron", () => {
  let dataDir = "";
  let adminCookies: Record<string, string> = {};
  let memberCookies: Record<string, string> = {};
  let adminId = "";
  let catPropertiId = "";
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
        { email: "adik@keluarga.id", fullName: "Adik Sari", role: "member" },
        adminCookies
      )
    );
    const { inviteToken } = await invRes.json();
    const accRes = await acceptInvite(
      buildJsonRequest("http://localhost/api/auth/accept-invite", "POST", {
        token: inviteToken,
        password: "PasswordAdik123",
      })
    );
    memberCookies = extractCookies(accRes);

    const catsRes = await getCategories(
      buildGetRequest("http://localhost/api/categories", adminCookies)
    );
    const { categories } = await catsRes.json();
    catPropertiId = categories.find(
      (c: { slug: string }) => c.slug === "properti-hunian"
    ).id;
    catKendaraanId = categories.find((c: { slug: string }) => c.slug === "kendaraan").id;
  });

  afterEach(() => {
    cleanupDataDir(dataDir);
  });

  it("mengunci dokumen Brankas di balik PIN Admin dan memblokir Anggota biasa", async () => {
    const setupRes = await setupVault(
      buildJsonRequest(
        "http://localhost/api/vault/setup",
        "POST",
        { pin: "123456" },
        adminCookies
      )
    );
    expect(setupRes.status).toBe(200);

    const shmRes = await createDoc(
      buildJsonRequest(
        "http://localhost/api/documents",
        "POST",
        {
          title: "SHM Rumah Bekasi",
          documentNumber: "SHM-00981",
          categoryId: catPropertiId,
          ownerId: adminId,
          physicalLocation: "Brankas Utama",
          isVault: true,
        },
        adminCookies
      )
    );
    expect(shmRes.status).toBe(201);
    const { document: shmDoc } = await shmRes.json();

    // Admin sebelum unlock ditolak mengakses detail/signed URL
    const lockedRes = await getDocDetail(
      buildGetRequest(`http://localhost/api/documents/${shmDoc.id}`, adminCookies),
      { params: Promise.resolve({ id: shmDoc.id }) }
    );
    expect(lockedRes.status).toBe(403);

    // PIN salah ditolak
    const wrongPin = await unlockVault(
      buildJsonRequest(
        "http://localhost/api/vault/unlock",
        "POST",
        { pin: "999999" },
        adminCookies
      )
    );
    expect(wrongPin.status).toBe(403);

    // Unlock dengan PIN benar berhasil membuka dokumen Brankas
    const unlockRes = await unlockVault(
      buildJsonRequest(
        "http://localhost/api/vault/unlock",
        "POST",
        { pin: "123456" },
        adminCookies
      )
    );
    expect(unlockRes.status).toBe(200);
    const unlockedAdminCookies = { ...adminCookies, ...extractCookies(unlockRes) };

    const openRes = await getDocDetail(
      buildGetRequest(`http://localhost/api/documents/${shmDoc.id}`, unlockedAdminCookies),
      { params: Promise.resolve({ id: shmDoc.id }) }
    );
    expect(openRes.status).toBe(200);

    // Kunci kembali
    const lockRes = await lockVault();
    expect(lockRes.status).toBe(200);

    // Member ditolak melihat di list, membuka detail, maupun unlock Brankas
    const memberList = await (
      await listDocs(buildGetRequest("http://localhost/api/documents", memberCookies))
    ).json();
    expect(memberList.documents).toHaveLength(0);

    const memberUnlock = await unlockVault(
      buildJsonRequest(
        "http://localhost/api/vault/unlock",
        "POST",
        { pin: "123456" },
        memberCookies
      )
    );
    expect(memberUnlock.status).toBe(403);
  });

  it("mengelola siklus perpanjangan dokumen dan mengirim reminder H-30/H-7/H-1 tanpa duplikasi", async () => {
    const docRes = await createDoc(
      buildJsonRequest(
        "http://localhost/api/documents",
        "POST",
        {
          title: "Pajak STNK Motor",
          documentNumber: "B 4455 KLM",
          categoryId: catKendaraanId,
          ownerId: adminId,
          physicalLocation: "Bantex Biru",
          expiryDate: "2027-01-06",
          renewalCycle: "annual",
        },
        adminCookies
      )
    );
    const { document: stnkDoc } = await docRes.json();

    // Pengaturan notifikasi Admin
    const setRes = await saveNotificationSettings(
      buildJsonRequest(
        "http://localhost/api/settings/notifications",
        "PUT",
        {
          emailEnabled: true,
          emailRecipients: ["ayah@keluarga.id"],
          telegramEnabled: true,
          telegramChatId: "-100999888",
        },
        adminCookies
      )
    );
    expect(setRes.status).toBe(200);

    // Cron endpoint menolak tanpa secret
    const unauthCron = await cronEndpoint(
      new NextRequest("http://localhost/api/cron/reminders?date=2026-12-07")
    );
    expect(unauthCron.status).toBe(401);

    // Notification Dispatcher Seam ter-stub untuk menangkap email & telegram
    const sentEmails: Array<{ subject: string; bodyText: string }> = [];
    const sentTelegrams: Array<{ chatId: string; text: string }> = [];
    const stubTransport: NotificationTransport = {
      async sendEmail(payload) {
        sentEmails.push({ subject: payload.subject, bodyText: payload.bodyText });
      },
      async sendTelegram(payload) {
        sentTelegrams.push(payload);
      },
    };

    // H-30 dari 2027-01-06 adalah 2026-12-07
    const h30Date = new Date("2026-12-07T00:00:00Z");
    const run1 = await runDueReminders(h30Date, stubTransport);
    expect(run1.sentCount).toBe(2); // 1 email + 1 telegram
    expect(sentEmails[0].subject).toContain("H-30");
    expect(sentTelegrams[0].text).toContain("Pajak STNK Motor");

    // Run kedua di hari yang sama tidak boleh kirim duplikat
    const run2 = await runDueReminders(h30Date, stubTransport);
    expect(run2.sentCount).toBe(0);
    expect(run2.skippedDuplicateCount).toBe(2);

    // H-7 (2026-12-30) dan H-1 (2027-01-05)
    const runH7 = await runDueReminders(new Date("2026-12-30T00:00:00Z"), stubTransport);
    expect(runH7.sentCount).toBe(2);
    const runH1 = await runDueReminders(new Date("2027-01-05T00:00:00Z"), stubTransport);
    expect(runH1.sentCount).toBe(2);

    // Tandai "Sudah Diperpanjang" -> maju 1 tahun ke 2028-01-06
    const renewRes = await renewDoc(
      buildJsonRequest(
        `http://localhost/api/documents/${stnkDoc.id}/renew`,
        "POST",
        {},
        adminCookies
      ),
      { params: Promise.resolve({ id: stnkDoc.id }) }
    );
    expect(renewRes.status).toBe(200);
    const renewed = await renewRes.json();
    expect(renewed.document.expiryDate).toBe("2028-01-06");
  });
});
