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
import { POST as createAsset } from "@/app/api/assets/route";
import {
  GET as listServices,
  POST as createService,
} from "@/app/api/assets/[id]/services/route";
import { DELETE as deleteService } from "@/app/api/assets/[id]/services/[logId]/route";
import {
  GET as listFuel,
  POST as createFuel,
} from "@/app/api/assets/[id]/fuel/route";
import { DELETE as deleteFuel } from "@/app/api/assets/[id]/fuel/[logId]/route";
import { GET as fetchPrivateFile } from "@/app/api/files/[token]/route";
import { GET as getVehicleAlerts } from "@/app/api/vehicles/alerts/route";
import { PUT as saveNotificationSettings } from "@/app/api/settings/notifications/route";
import { GET as exportBackup } from "@/app/api/backup/export/route";
import { runDueReminders } from "@/lib/notifications/reminderRunner";
import type { NotificationTransport } from "@/lib/notifications/dispatcher";
import { runOptInReceiptExtraction, type AiVisionProvider } from "@/lib/ai/vision";

describe("Vehicle Logbook: Servis, Sparepart, Oli, BBM & Peringatan Ganda", () => {
  let dataDir = "";
  let adminCookies: Record<string, string> = {};
  let memberCookies: Record<string, string> = {};
  let vehicleId = "";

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

    const vehRes = await createAsset(
      buildJsonRequest(
        "http://localhost/api/assets",
        "POST",
        {
          type: "vehicle",
          name: "Toyota Avanza Hitam",
          plateNumber: "B 1234 XYZ",
          year: 2022,
        },
        adminCookies
      )
    );
    vehicleId = (await vehRes.json()).asset.id;
  });

  afterEach(() => {
    cleanupDataDir(dataDir);
  });

  it("mencatat servis multi-item + foto nota privat, pencarian sparepart, dan penghapusan khusus Admin", async () => {
    const cookieHeader = Object.entries(memberCookies)
      .map(([k, v]) => `${k}=${v}`)
      .join("; ");

    const fd = new FormData();
    fd.append(
      "payload",
      JSON.stringify({
        serviceDate: "2026-11-01",
        odometerKm: 40000,
        workshopName: "Auto2000 Bekasi",
        category: "oil_change",
        items: [
          { name: "Oli TMO 4L", itemType: "oil", cost: 480000 },
          { name: "Filter Oli", itemType: "sparepart", cost: 65000 },
          { name: "Jasa Ganti Oli", itemType: "labor", cost: 100000 },
        ],
        nextServiceDate: "2027-01-06",
        nextServiceKm: 45000,
      })
    );
    fd.append(
      "receipt",
      new File([Buffer.from("nota-bengkel-img")], "nota-auto2000.jpg", {
        type: "image/jpeg",
      })
    );

    // Member dapat mencatat riwayat servis
    const createRes = await createService(
      new NextRequest(`http://localhost/api/assets/${vehicleId}/services`, {
        method: "POST",
        headers: { cookie: cookieHeader },
        body: fd,
      }),
      { params: Promise.resolve({ id: vehicleId }) }
    );
    expect(createRes.status).toBe(201);
    const { service } = await createRes.json();
    expect(service.totalCost).toBe(645000);
    expect(service.receiptPreviewUrl).toContain("/api/files/");

    // Signed URL foto nota dapat dibuka dengan sesi pembuat permintaan dan ditolak anonim
    const token = service.receiptPreviewUrl.split("/api/files/")[1];
    const okReceipt = await fetchPrivateFile(
      buildGetRequest(`http://localhost/api/files/${token}`, memberCookies),
      { params: Promise.resolve({ token }) }
    );
    expect(okReceipt.status).toBe(200);

    const anonReceipt = await fetchPrivateFile(
      buildGetRequest(`http://localhost/api/files/${token}`),
      { params: Promise.resolve({ token }) }
    );
    expect(anonReceipt.status).toBe(403);

    // Pencarian item sparepart ("Filter Oli")
    const searchRes = await (
      await listServices(
        buildGetRequest(
          `http://localhost/api/assets/${vehicleId}/services?q=Filter%20Oli`,
          memberCookies
        ),
        { params: Promise.resolve({ id: vehicleId }) }
      )
    ).json();
    expect(searchRes.services).toHaveLength(1);

    // Member ditolak menghapus catatan servis; Admin diperbolehkan
    const memberDel = await deleteService(
      buildJsonRequest(
        `http://localhost/api/assets/${vehicleId}/services/${service.id}`,
        "DELETE",
        undefined,
        memberCookies
      ),
      { params: Promise.resolve({ id: vehicleId, logId: service.id }) }
    );
    expect(memberDel.status).toBe(403);

    const adminDel = await deleteService(
      buildJsonRequest(
        `http://localhost/api/assets/${vehicleId}/services/${service.id}`,
        "DELETE",
        undefined,
        adminCookies
      ),
      { params: Promise.resolve({ id: vehicleId, logId: service.id }) }
    );
    expect(adminDel.status).toBe(200);
  });

  it("menghitung konsumsi km/liter antar Full Tank, memicu alert Target KM, Cron H-30, AI & Backup ZIP", async () => {
    // 1. Catat servis dengan target 2027-01-06 dan 45.000 km
    await createService(
      buildJsonRequest(
        `http://localhost/api/assets/${vehicleId}/services`,
        "POST",
        {
          serviceDate: "2026-10-01",
          odometerKm: 40000,
          workshopName: "Bengkel Resmi",
          category: "oil_change",
          items: [{ name: "Oli Mesin", itemType: "oil", cost: 450000 }],
          nextServiceDate: "2027-01-06",
          nextServiceKm: 45000,
        },
        adminCookies
      ),
      { params: Promise.resolve({ id: vehicleId }) }
    );

    // 2. Pengisian BBM: Full Tank awal (40.000 km), parsial 10L (40.150 km), Full Tank kedua 30L (40.500 km -> 500 km / 40L = 12.5 km/L)
    await createFuel(
      buildJsonRequest(
        `http://localhost/api/assets/${vehicleId}/fuel`,
        "POST",
        {
          fuelDate: "2026-10-02",
          stationName: "SPBU Kalimalang",
          fuelType: "Pertamax",
          totalCost: 300000,
          liters: 25,
          odometerKm: 40000,
          isFullTank: true,
        },
        memberCookies
      ),
      { params: Promise.resolve({ id: vehicleId }) }
    );

    await createFuel(
      buildJsonRequest(
        `http://localhost/api/assets/${vehicleId}/fuel`,
        "POST",
        {
          fuelDate: "2026-10-10",
          stationName: "SPBU Bekasi",
          fuelType: "Pertamax",
          totalCost: 130000,
          liters: 10,
          odometerKm: 40150,
          isFullTank: false,
        },
        memberCookies
      ),
      { params: Promise.resolve({ id: vehicleId }) }
    );

    const thirdFuelRes = await createFuel(
      buildJsonRequest(
        `http://localhost/api/assets/${vehicleId}/fuel`,
        "POST",
        {
          fuelDate: "2026-10-20",
          stationName: "SPBU Pondok Indah",
          fuelType: "Pertamax",
          totalCost: 390000,
          liters: 30,
          odometerKm: 40500,
          isFullTank: true,
        },
        memberCookies
      ),
      { params: Promise.resolve({ id: vehicleId }) }
    );
    expect(thirdFuelRes.status).toBe(201);
    const thirdFuel = await thirdFuelRes.json();
    expect(thirdFuel.fuelLog.kmPerLiter).toBe(12.5);

    // 3. Pengisian terbaru di 44.650 km (<= 500 km dari target 45.000 km) memicu alert Target KM
    const fdFuel = new FormData();
    fdFuel.append(
      "payload",
      JSON.stringify({
        fuelDate: "2026-12-01",
        stationName: "Shell Kemang",
        fuelType: "Shell Super",
        totalCost: 400000,
        liters: 28,
        odometerKm: 44650,
        isFullTank: true,
      })
    );
    fdFuel.append(
      "receipt",
      new File([Buffer.from("struk-shell")], "struk-shell.jpg", {
        type: "image/jpeg",
      })
    );
    const cookieHeader = Object.entries(memberCookies)
      .map(([k, v]) => `${k}=${v}`)
      .join("; ");
    const fourthFuelRes = await createFuel(
      new NextRequest(`http://localhost/api/assets/${vehicleId}/fuel`, {
        method: "POST",
        headers: { cookie: cookieHeader },
        body: fdFuel,
      }),
      { params: Promise.resolve({ id: vehicleId }) }
    );
    expect(fourthFuelRes.status).toBe(201);
    const fourthFuelBody = await fourthFuelRes.json();
    expect(fourthFuelBody.alerts[0].kmStatus).toBe("due_soon");
    expect(fourthFuelBody.alerts[0].isUrgent).toBe(true);

    const alertsRes = await (
      await getVehicleAlerts(
        buildGetRequest("http://localhost/api/vehicles/alerts", memberCookies)
      )
    ).json();
    expect(alertsRes.alerts).toHaveLength(1);

    const fuelListBody = await (
      await listFuel(
        buildGetRequest(`http://localhost/api/assets/${vehicleId}/fuel`, memberCookies),
        { params: Promise.resolve({ id: vehicleId }) }
      )
    ).json();
    expect(fuelListBody.summary.latestOdometerKm).toBe(44650);
    expect(fuelListBody.summary.allTimeFuelCost).toBe(1220000);

    // Member ditolak hapus log BBM
    const memberDelFuel = await deleteFuel(
      buildJsonRequest(
        `http://localhost/api/assets/${vehicleId}/fuel/${fourthFuelBody.fuelLog.id}`,
        "DELETE",
        undefined,
        memberCookies
      ),
      { params: Promise.resolve({ id: vehicleId, logId: fourthFuelBody.fuelLog.id }) }
    );
    expect(memberDelFuel.status).toBe(403);

    // 4. Cron H-30 untuk jadwal servis 2027-01-06 pada 2026-12-07
    await saveNotificationSettings(
      buildJsonRequest(
        "http://localhost/api/settings/notifications",
        "PUT",
        {
          emailEnabled: true,
          emailRecipients: ["ayah@keluarga.id"],
          telegramEnabled: true,
          telegramChatId: "-100777",
        },
        adminCookies
      )
    );
    const sentMsgs: string[] = [];
    const stubTransport: NotificationTransport = {
      async sendEmail(p) {
        sentMsgs.push(p.subject);
      },
      async sendTelegram(p) {
        sentMsgs.push(p.text);
      },
    };
    const cron1 = await runDueReminders(new Date("2026-12-07T00:00:00Z"), stubTransport);
    expect(cron1.checkedVehicleServices).toBe(1);
    expect(cron1.sentCount).toBe(2);
    expect(sentMsgs[0]).toContain("Ganti Oli");

    const cron2 = await runDueReminders(new Date("2026-12-07T00:00:00Z"), stubTransport);
    expect(cron2.sentCount).toBe(0);
    expect(cron2.skippedDuplicateCount).toBe(2);

    // 5. Opt-in AI Vision Receipt Seam (servis & BBM)
    const aiStub: AiVisionProvider = {
      async extractDocumentMetadata() {
        throw new Error("unused");
      },
      async extractServiceReceipt() {
        return {
          serviceDate: "2026-12-01",
          workshopName: "Shop&Drive",
          odometerKm: 45000,
          category: "tire_battery",
          items: [{ name: "Aki GS Astra", itemType: "sparepart", cost: 1100000 }],
          totalCost: 1100000,
        };
      },
      async extractFuelReceipt() {
        return {
          fuelDate: "2026-12-01",
          stationName: "SPBU Pertamina 34",
          fuelType: "Pertamax",
          liters: 22.5,
          totalCost: 290000,
          odometerKm: null,
        };
      },
    };
    const svcDraft = await runOptInReceiptExtraction(
      "service",
      Buffer.from("nota"),
      "image/jpeg",
      aiStub
    );
    expect("workshopName" in svcDraft && svcDraft.workshopName).toBe("Shop&Drive");

    const fuelDraft = await runOptInReceiptExtraction(
      "fuel",
      Buffer.from("struk"),
      "image/jpeg",
      aiStub
    );
    expect("stationName" in fuelDraft && fuelDraft.stationName).toBe("SPBU Pertamina 34");

    // 6. Export Backup ZIP menyertakan CSV servis, CSV BBM, metadata.json & foto struk
    const zipRes = await exportBackup(
      buildGetRequest("http://localhost/api/backup/export?includeVault=false", adminCookies)
    );
    expect(zipRes.status).toBe(200);
    const zip = await JSZip.loadAsync(Buffer.from(await zipRes.arrayBuffer()));
    expect(zip.file("vehicle_services.csv")).toBeTruthy();
    expect(zip.file("vehicle_fuel.csv")).toBeTruthy();
    const meta = JSON.parse(await zip.file("metadata.json")!.async("string"));
    expect(meta.vehicleServiceLogs).toHaveLength(1);
    expect(meta.vehicleFuelLogs).toHaveLength(4);
    expect(
      zip.file("kendaraan/Toyota_Avanza_Hitam/bbm/2026-12-01-struk-shell.jpg")
    ).toBeTruthy();
  });
});
