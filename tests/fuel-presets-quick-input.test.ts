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
import { PATCH as updateAsset } from "@/app/api/assets/[id]/route";
import {
  GET as listFuelPresets,
  POST as createFuelPreset,
} from "@/app/api/vehicles/fuel-presets/route";
import {
  PATCH as updateFuelPreset,
  DELETE as deleteFuelPreset,
} from "@/app/api/vehicles/fuel-presets/[id]/route";
import {
  GET as listFuelStations,
  POST as createFuelStation,
} from "@/app/api/vehicles/fuel-stations/route";
import {
  GET as listFuel,
  POST as createFuel,
} from "@/app/api/assets/[id]/fuel/route";
import { PATCH as updateFuel } from "@/app/api/assets/[id]/fuel/[logId]/route";
import {
  formatNumberDots,
  formatRupiah,
  parseFormattedInt,
} from "@/lib/format";
import {
  addUniqueFuelStation,
  computeFuelLitersFromCost,
  computeVehicleFuelAnalytics,
  getQuickFuelAmountsForVehicle,
  resolveVehicleCategory,
} from "@/lib/vehicles/logbook";

describe("Isi Bensin Cepat & Pengaturan Harga BBM", () => {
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

    const assetRes = await createAsset(
      buildJsonRequest(
        "http://localhost/api/assets",
        "POST",
        {
          type: "vehicle",
          name: "Honda Vario 160",
          plateNumber: "B 1234 XYZ",
          year: 2023,
        },
        adminCookies
      )
    );
    vehicleId = (await assetRes.json()).asset.id;
  });

  afterEach(() => {
    cleanupDataDir(dataDir);
  });

  it("menyediakan 3 preset default (Pertalite, Pertamax, Pertamax Turbo) dan CRUD penuh oleh Admin maupun Member", async () => {
    const anonRes = await listFuelPresets(
      buildGetRequest("http://localhost/api/vehicles/fuel-presets")
    );
    expect(anonRes.status).toBe(401);

    const listRes = await listFuelPresets(
      buildGetRequest("http://localhost/api/vehicles/fuel-presets", memberCookies)
    );
    expect(listRes.status).toBe(200);
    const listData = await listRes.json();
    expect(listData.presets).toHaveLength(3);
    expect(
      listData.presets.map((p: { name: string; pricePerLiter: number }) => ({
        name: p.name,
        pricePerLiter: p.pricePerLiter,
      }))
    ).toEqual([
      { name: "Pertalite", pricePerLiter: 10000 },
      { name: "Pertamax", pricePerLiter: 15800 },
      { name: "Pertamax Turbo", pricePerLiter: 19600 },
    ]);

    // Member dapat menambah jenis BBM baru
    const addRes = await createFuelPreset(
      buildJsonRequest(
        "http://localhost/api/vehicles/fuel-presets",
        "POST",
        { name: "Shell Super", pricePerLiter: 16200 },
        memberCookies
      )
    );
    expect(addRes.status).toBe(201);
    const added = await addRes.json();
    expect(added.presets).toHaveLength(4);

    // Duplikat case-insensitive ditolak 409
    const dupRes = await createFuelPreset(
      buildJsonRequest(
        "http://localhost/api/vehicles/fuel-presets",
        "POST",
        { name: "pertalite", pricePerLiter: 10000 },
        adminCookies
      )
    );
    expect(dupRes.status).toBe(409);

    // Harga <= 0 atau < 100 ditolak 400
    const badPriceRes = await createFuelPreset(
      buildJsonRequest(
        "http://localhost/api/vehicles/fuel-presets",
        "POST",
        { name: "Dexlite", pricePerLiter: 0 },
        adminCookies
      )
    );
    expect(badPriceRes.status).toBe(400);

    // Member & Admin dapat mengubah harga preset
    const pertamax = listData.presets.find((p: { name: string }) => p.name === "Pertamax");
    const patchRes = await updateFuelPreset(
      buildJsonRequest(
        `http://localhost/api/vehicles/fuel-presets/${pertamax.id}`,
        "PATCH",
        { pricePerLiter: 16100 },
        memberCookies
      ),
      { params: Promise.resolve({ id: pertamax.id }) }
    );
    expect(patchRes.status).toBe(200);
    const patched = await patchRes.json();
    expect(patched.preset.pricePerLiter).toBe(16100);

    // Hapus hingga tinggal 1 preset, preset terakhir wajib ditolak (400)
    const afterPatchPresets: Array<{ id: string; name: string }> = patched.presets;
    for (let i = 0; i < afterPatchPresets.length - 1; i++) {
      const delRes = await deleteFuelPreset(
        buildJsonRequest(
          `http://localhost/api/vehicles/fuel-presets/${afterPatchPresets[i].id}`,
          "DELETE",
          {},
          adminCookies
        ),
        { params: Promise.resolve({ id: afterPatchPresets[i].id }) }
      );
      expect(delRes.status).toBe(200);
    }

    const lastOne = afterPatchPresets[afterPatchPresets.length - 1];
    const blockLastDel = await deleteFuelPreset(
      buildJsonRequest(
        `http://localhost/api/vehicles/fuel-presets/${lastOne.id}`,
        "DELETE",
        {},
        adminCookies
      ),
      { params: Promise.resolve({ id: lastOne.id }) }
    );
    expect(blockLastDel.status).toBe(400);
  });

  it("menghitung liter otomatis dari total Rp & harga preset, menyimpan snapshot harga historis, mendukung SPBU opsional & efisiensi km/L", async () => {
    expect(computeFuelLitersFromCost(100000, 15800)).toBe(6.33);
    expect(computeFuelLitersFromCost(50000, 10000)).toBe(5);
    expect(computeFuelLitersFromCost(50000, 0)).toBeNull();
    expect(computeFuelLitersFromCost(0, 15800)).toBeNull();

    // 1. Isi Pertalite Rp 50.000 tanpa mengetik liter & tanpa nama SPBU -> default "SPBU", liter = 5 L
    const fill1Res = await createFuel(
      buildJsonRequest(
        `http://localhost/api/assets/${vehicleId}/fuel`,
        "POST",
        {
          fuelDate: "2026-12-01",
          stationName: "",
          fuelType: "Pertalite",
          totalCost: 50000,
          odometerKm: 1000,
          isFullTank: true,
        },
        memberCookies
      ),
      { params: Promise.resolve({ id: vehicleId }) }
    );
    expect(fill1Res.status).toBe(201);
    const fill1 = (await fill1Res.json()).fuelLog;
    expect(fill1.stationName).toBe("SPBU");
    expect(fill1.liters).toBe(5);
    expect(fill1.pricePerLiter).toBe(10000);

    // 2. Isi Pertamax Rp 100.000 otomatis 6.33 L pada Full Tank odometer 1300 -> 300 / 6.33 = 47.39 km/L
    const fill2Res = await createFuel(
      buildJsonRequest(
        `http://localhost/api/assets/${vehicleId}/fuel`,
        "POST",
        {
          fuelDate: "2026-12-05",
          fuelType: "Pertamax",
          totalCost: 100000,
          odometerKm: 1300,
          isFullTank: true,
        },
        adminCookies
      ),
      { params: Promise.resolve({ id: vehicleId }) }
    );
    expect(fill2Res.status).toBe(201);
    const fill2 = (await fill2Res.json()).fuelLog;
    expect(fill2.stationName).toBe("SPBU");
    expect(fill2.liters).toBe(6.33);
    expect(fill2.pricePerLiter).toBe(15800);
    expect(fill2.kmPerLiter).toBe(Number((300 / 6.33).toFixed(2)));

    // 3. Edit manual liter tetap dipertahankan (tidak ditimpa oleh perhitungan otomatis)
    const fill3Res = await createFuel(
      buildJsonRequest(
        `http://localhost/api/assets/${vehicleId}/fuel`,
        "POST",
        {
          fuelDate: "2026-12-08",
          stationName: "SPBU Pertamina 34",
          fuelType: "Pertamax Turbo",
          totalCost: 100000,
          liters: 5.25,
          odometerKm: 1500,
          isFullTank: false,
        },
        adminCookies
      ),
      { params: Promise.resolve({ id: vehicleId }) }
    );
    expect(fill3Res.status).toBe(201);
    const fill3 = (await fill3Res.json()).fuelLog;
    expect(fill3.liters).toBe(5.25);
    expect(fill3.pricePerLiter).toBe(19600);

    // 4. Ubah harga Pertamax & hapus Pertamax Turbo -> snapshot historis TIDAK ikut berubah
    const presetsRes = await listFuelPresets(
      buildGetRequest("http://localhost/api/vehicles/fuel-presets", adminCookies)
    );
    const presets: Array<{ id: string; name: string }> = (await presetsRes.json()).presets;
    const pertamax = presets.find((p) => p.name === "Pertamax")!;
    const turbo = presets.find((p) => p.name === "Pertamax Turbo")!;

    await updateFuelPreset(
      new NextRequest(`http://localhost/api/vehicles/fuel-presets/${pertamax.id}`, {
        method: "PATCH",
        headers: {
          "content-type": "application/json",
          cookie: Object.entries(adminCookies)
            .map(([k, v]) => `${k}=${v}`)
            .join("; "),
        },
        body: JSON.stringify({ pricePerLiter: 17000 }),
      }),
      { params: Promise.resolve({ id: pertamax.id }) }
    );
    await deleteFuelPreset(
      buildJsonRequest(
        `http://localhost/api/vehicles/fuel-presets/${turbo.id}`,
        "DELETE",
        {},
        adminCookies
      ),
      { params: Promise.resolve({ id: turbo.id }) }
    );

    const historyRes = await listFuel(
      buildGetRequest(`http://localhost/api/assets/${vehicleId}/fuel`, adminCookies),
      { params: Promise.resolve({ id: vehicleId }) }
    );
    expect(historyRes.status).toBe(200);
    const historyJson = await historyRes.json();
    const historyLogs = historyJson.fuelLogs;
    const oldPertamax = historyLogs.find((l: { id: string }) => l.id === fill2.id);
    const oldTurbo = historyLogs.find((l: { id: string }) => l.id === fill3.id);
    expect(oldPertamax.pricePerLiter).toBe(15800);
    expect(oldPertamax.liters).toBe(6.33);
    expect(oldTurbo.pricePerLiter).toBe(19600);
    expect(oldTurbo.liters).toBe(5.25);

    // 5. Verifikasi analitik pengeluaran BBM kendaraan dari GET /api/assets/[id]/fuel
    expect(historyJson.fuelAnalytics).toBeDefined();
    expect(historyJson.fuelAnalytics.monthFuelCost).toBe(250000);
    expect(historyJson.fuelAnalytics.yearFuelCost).toBe(250000);
    expect(historyJson.fuelAnalytics.allTimeFuelCost).toBe(250000);
    expect(historyJson.fuelAnalytics.totalFills).toBe(3);
    expect(historyJson.fuelAnalytics.totalLiters).toBe(16.58);
    expect(historyJson.fuelAnalytics.averageCostPerFill).toBe(Math.round(250000 / 3));
    expect(historyJson.fuelAnalytics.costPerKm).toBe(400);
    expect(historyJson.fuelAnalytics.monthlyFuelSpend).toHaveLength(6);
    expect(historyJson.fuelAnalytics.byFuelType).toHaveLength(3);
    const shareSum = historyJson.fuelAnalytics.byFuelType.reduce(
      (s: number, i: { sharePercent: number }) => s + i.sharePercent,
      0
    );
    expect(shareSum).toBe(100);
  });

  it("menghitung analitik BBM kosong & beberapa bulan dengan akurat di computeVehicleFuelAnalytics", () => {
    const refNow = new Date("2026-12-17T10:00:00Z");
    const emptyAnalytics = computeVehicleFuelAnalytics([], refNow);
    expect(emptyAnalytics.allTimeFuelCost).toBe(0);
    expect(emptyAnalytics.totalFills).toBe(0);
    expect(emptyAnalytics.totalLiters).toBe(0);
    expect(emptyAnalytics.averageCostPerFill).toBe(0);
    expect(emptyAnalytics.averagePricePerLiter).toBeNull();
    expect(emptyAnalytics.costPerKm).toBeNull();
    expect(emptyAnalytics.monthlyFuelSpend).toHaveLength(6);
    expect(emptyAnalytics.byFuelType).toEqual([]);

    const sampleAnalytics = computeVehicleFuelAnalytics(
      [
        {
          id: "f1",
          assetId: "v1",
          fuelDate: "2026-10-12",
          stationName: "SPBU",
          fuelType: "Pertalite",
          totalCost: 40000,
          liters: 4,
          pricePerLiter: 10000,
          odometerKm: 10000,
          isFullTank: false,
          notes: "",
          receiptStorageKey: null,
          receiptFileName: null,
          receiptMimeType: null,
          createdBy: "u1",
          createdAt: "2026-10-12T08:00:00Z",
          updatedAt: "2026-10-12T08:00:00Z",
        },
        {
          id: "f2",
          assetId: "v1",
          fuelDate: "2026-12-03",
          stationName: "SPBU",
          fuelType: "Pertamax",
          totalCost: 158000,
          liters: 10,
          pricePerLiter: 15800,
          odometerKm: 10316,
          isFullTank: true,
          notes: "",
          receiptStorageKey: null,
          receiptFileName: null,
          receiptMimeType: null,
          createdBy: "u1",
          createdAt: "2026-12-03T08:00:00Z",
          updatedAt: "2026-12-03T08:00:00Z",
        },
      ],
      refNow
    );

    expect(sampleAnalytics.monthFuelCost).toBe(158000);
    expect(sampleAnalytics.yearFuelCost).toBe(198000);
    expect(sampleAnalytics.allTimeFuelCost).toBe(198000);
    expect(sampleAnalytics.totalLiters).toBe(14);
    expect(sampleAnalytics.costPerKm).toBe(500);
    expect(sampleAnalytics.monthlyFuelSpend.find((m) => m.monthKey === "2026-10")?.cost).toBe(40000);
    expect(sampleAnalytics.monthlyFuelSpend.find((m) => m.monthKey === "2026-12")?.cost).toBe(158000);
    expect(sampleAnalytics.byFuelType[0].fuelType).toBe("Pertamax");
  });

  it("mendukung edit riwayat BBM (PATCH), riwayat SPBU tersimpan, vehicleCategory Motor/Mobil, serta format akunting Rp. dan odometer", async () => {
    // Format akunting & parser
    expect(formatRupiah(150000)).toBe("Rp. 150.000");
    expect(formatNumberDots(45400)).toBe("45.400");
    expect(formatNumberDots("")).toBe("");
    expect(parseFormattedInt("Rp. 150.000")).toBe(150000);
    expect(parseFormattedInt("45.400")).toBe(45400);
    expect(parseFormattedInt("")).toBeNull();

    // Deteksi Motor vs Mobil + batas nominal cepat
    expect(resolveVehicleCategory({ name: "Honda Vario 160", brandModel: null, vehicleCategory: null })).toBe("motorcycle");
    expect(resolveVehicleCategory({ name: "Toyota Avanza", brandModel: null, vehicleCategory: null })).toBe("car");
    expect(resolveVehicleCategory({ name: "Kendaraan Keluarga", brandModel: null, vehicleCategory: "motorcycle" })).toBe("motorcycle");

    const motorAmounts = getQuickFuelAmountsForVehicle("motorcycle");
    expect(Math.max(...motorAmounts)).toBe(50000);
    const carAmounts = getQuickFuelAmountsForVehicle("car");
    expect(Math.max(...carAmounts)).toBe(300000);

    expect(addUniqueFuelStation(["SPBU Pertamina 34"], "spbu pertamina 34")).toEqual([
      "SPBU Pertamina 34",
    ]);
    expect(addUniqueFuelStation([], "SPBU")).toEqual([]);

    // Asset vehicleCategory persist on POST & PATCH
    const carAssetRes = await createAsset(
      buildJsonRequest(
        "http://localhost/api/assets",
        "POST",
        { type: "vehicle", vehicleCategory: "car", name: "Brio Kuning" },
        adminCookies
      )
    );
    expect(carAssetRes.status).toBe(201);
    const carAsset = (await carAssetRes.json()).asset;
    expect(carAsset.vehicleCategory).toBe("car");

    const patchAssetRes = await updateAsset(
      buildJsonRequest(
        `http://localhost/api/assets/${carAsset.id}`,
        "PATCH",
        { vehicleCategory: "motorcycle" },
        adminCookies
      ),
      { params: Promise.resolve({ id: carAsset.id }) }
    );
    expect(patchAssetRes.status).toBe(200);
    expect((await patchAssetRes.json()).asset.vehicleCategory).toBe("motorcycle");

    // Riwayat SPBU API + auto-simpan saat isi bensin & edit BBM
    const anonStation = await listFuelStations(
      buildGetRequest("http://localhost/api/vehicles/fuel-stations")
    );
    expect(anonStation.status).toBe(401);

    const addStationRes = await createFuelStation(
      buildJsonRequest(
        "http://localhost/api/vehicles/fuel-stations",
        "POST",
        { name: "Shell Kalimalang" },
        memberCookies
      )
    );
    expect(addStationRes.status).toBe(201);
    expect((await addStationRes.json()).stations).toContain("Shell Kalimalang");

    const fillRes = await createFuel(
      buildJsonRequest(
        `http://localhost/api/assets/${vehicleId}/fuel`,
        "POST",
        {
          fuelDate: "2026-12-10",
          stationName: "SPBU Pertamina 34.171",
          fuelType: "Pertalite",
          totalCost: 20000,
          odometerKm: 12000,
        },
        memberCookies
      ),
      { params: Promise.resolve({ id: vehicleId }) }
    );
    expect(fillRes.status).toBe(201);
    const createdLog = (await fillRes.json()).fuelLog;
    expect(createdLog.liters).toBe(2);

    // Edit BBM oleh Member: ubah totalCost ke 30000 tanpa liters -> auto recalc 3 L + update station + kembalikan fuelAnalytics
    const editRes = await updateFuel(
      buildJsonRequest(
        `http://localhost/api/assets/${vehicleId}/fuel/${createdLog.id}`,
        "PATCH",
        {
          fuelDate: "2026-12-09",
          stationName: "SPBU Jl. Ahmad Yani",
          totalCost: 30000,
          liters: null,
          odometerKm: 12150,
          notes: "Input susulan kemarin",
        },
        memberCookies
      ),
      { params: Promise.resolve({ id: vehicleId, logId: createdLog.id }) }
    );
    expect(editRes.status).toBe(200);
    const edited = await editRes.json();
    expect(edited.fuelLog.totalCost).toBe(30000);
    expect(edited.fuelLog.liters).toBe(3);
    expect(edited.fuelLog.fuelDate).toBe("2026-12-09");
    expect(edited.fuelLog.stationName).toBe("SPBU Jl. Ahmad Yani");
    expect(edited.fuelLog.odometerKm).toBe(12150);
    expect(edited.fuelAnalytics.allTimeFuelCost).toBe(30000);

    const stationsAfterRes = await listFuelStations(
      buildGetRequest("http://localhost/api/vehicles/fuel-stations", memberCookies)
    );
    const stationsList: string[] = (await stationsAfterRes.json()).stations;
    expect(stationsList).toContain("Shell Kalimalang");
    expect(stationsList).toContain("SPBU Pertamina 34.171");
    expect(stationsList).toContain("SPBU Jl. Ahmad Yani");
  });
});
