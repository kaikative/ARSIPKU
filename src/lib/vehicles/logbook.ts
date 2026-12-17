import { diffCalendarDays } from "@/lib/documents/query";
import type {
  Asset,
  FuelPricePreset,
  VehicleCategory,
  VehicleFuelLog,
  VehicleServiceCategory,
  VehicleServiceLog,
} from "@/lib/types";

export const VEHICLE_SERVICE_CATEGORY_LABELS: Record<VehicleServiceCategory, string> = {
  routine_service: "Servis Berkala",
  oil_change: "Ganti Oli",
  sparepart: "Ganti Sparepart",
  tire_battery: "Ban & Aki",
  repair: "Perbaikan Lainnya",
};

export interface EnrichedFuelLog extends VehicleFuelLog {
  kmPerLiter: number | null;
}

export interface VehicleMaintenanceAlert {
  assetId: string;
  assetName: string;
  plateNumber: string | null;
  serviceLogId: string;
  category: VehicleServiceCategory;
  categoryLabel: string;
  workshopName: string;
  nextServiceDate: string | null;
  nextServiceKm: number | null;
  latestOdometerKm: number | null;
  dateStatus: "none" | "overdue" | "due_soon" | "ok";
  kmStatus: "none" | "overdue" | "due_soon" | "ok";
  isUrgent: boolean;
}

export interface VehicleCostSummary {
  latestOdometerKm: number | null;
  averageKmPerLiter: number | null;
  monthServiceCost: number;
  monthFuelCost: number;
  yearServiceCost: number;
  yearFuelCost: number;
  allTimeServiceCost: number;
  allTimeFuelCost: number;
  totalServiceVisits: number;
  totalFuelFills: number;
}

export function getLatestOdometerKm(
  serviceLogs: VehicleServiceLog[],
  fuelLogs: VehicleFuelLog[]
): number | null {
  let maxKm: number | null = null;
  for (const s of serviceLogs) {
    if (typeof s.odometerKm === "number" && Number.isFinite(s.odometerKm)) {
      maxKm = maxKm === null ? s.odometerKm : Math.max(maxKm, s.odometerKm);
    }
  }
  for (const f of fuelLogs) {
    if (typeof f.odometerKm === "number" && Number.isFinite(f.odometerKm)) {
      maxKm = maxKm === null ? f.odometerKm : Math.max(maxKm, f.odometerKm);
    }
  }
  return maxKm;
}

/**
 * Menghitung konsumsi BBM (km/liter) antar pengisian Full Tank yang memiliki odometer & liter.
 * Pengisian parsial (non-Full Tank) di antara dua Full Tank ikut dijumlahkan liternya.
 */
export function enrichFuelLogsWithEfficiency(
  fuelLogs: VehicleFuelLog[]
): EnrichedFuelLog[] {
  const asc = [...fuelLogs].sort((a, b) => {
    const dateCmp = a.fuelDate.localeCompare(b.fuelDate);
    if (dateCmp !== 0) return dateCmp;
    if (a.odometerKm != null && b.odometerKm != null && a.odometerKm !== b.odometerKm) {
      return a.odometerKm - b.odometerKm;
    }
    return a.createdAt.localeCompare(b.createdAt);
  });

  const kmPerLiterById = new Map<string, number | null>();
  let lastFullTankIdx = -1;

  for (let i = 0; i < asc.length; i++) {
    const curr = asc[i];
    if (
      !curr.isFullTank ||
      curr.odometerKm == null ||
      curr.liters == null ||
      curr.liters <= 0
    ) {
      kmPerLiterById.set(curr.id, null);
      continue;
    }

    if (lastFullTankIdx === -1) {
      kmPerLiterById.set(curr.id, null);
      lastFullTankIdx = i;
      continue;
    }

    const prevFull = asc[lastFullTankIdx];
    const distance =
      prevFull.odometerKm != null ? curr.odometerKm - prevFull.odometerKm : 0;

    if (distance <= 0) {
      kmPerLiterById.set(curr.id, null);
      lastFullTankIdx = i;
      continue;
    }

    let totalLiters = curr.liters;
    let missingIntermediateLiters = false;
    for (let j = lastFullTankIdx + 1; j < i; j++) {
      const mid = asc[j];
      if (mid.liters == null || mid.liters <= 0) {
        missingIntermediateLiters = true;
        break;
      }
      totalLiters += mid.liters;
    }

    if (missingIntermediateLiters || totalLiters <= 0) {
      kmPerLiterById.set(curr.id, null);
    } else {
      kmPerLiterById.set(curr.id, Number((distance / totalLiters).toFixed(2)));
    }
    lastFullTankIdx = i;
  }

  return [...asc]
    .reverse()
    .map((log) => ({
      ...log,
      kmPerLiter: kmPerLiterById.get(log.id) ?? null,
    }));
}

/**
 * Mengambil jadwal servis aktif terbaru per kategori untuk mengevaluasi pemicu ganda:
 * Tanggal (lewat / <= 30 hari) ATAU Target KM (odometer terbaru >= target - 500 km).
 */
export function computeVehicleMaintenanceAlerts(
  asset: Asset,
  serviceLogs: VehicleServiceLog[],
  fuelLogs: VehicleFuelLog[],
  referenceDate = new Date()
): VehicleMaintenanceAlert[] {
  const latestOdometerKm = getLatestOdometerKm(serviceLogs, fuelLogs);
  const sortedNewest = [...serviceLogs].sort((a, b) => {
    const dateCmp = b.serviceDate.localeCompare(a.serviceDate);
    if (dateCmp !== 0) return dateCmp;
    return b.createdAt.localeCompare(a.createdAt);
  });

  const latestByCategory = new Map<VehicleServiceCategory, VehicleServiceLog>();
  for (const log of sortedNewest) {
    if (!latestByCategory.has(log.category)) {
      latestByCategory.set(log.category, log);
    }
  }

  const alerts: VehicleMaintenanceAlert[] = [];
  for (const log of latestByCategory.values()) {
    if (!log.nextServiceDate && log.nextServiceKm == null) continue;

    let dateStatus: VehicleMaintenanceAlert["dateStatus"] = "none";
    if (log.nextServiceDate) {
      const days = diffCalendarDays(log.nextServiceDate, referenceDate);
      if (days < 0) dateStatus = "overdue";
      else if (days <= 30) dateStatus = "due_soon";
      else dateStatus = "ok";
    }

    let kmStatus: VehicleMaintenanceAlert["kmStatus"] = "none";
    if (log.nextServiceKm != null) {
      if (latestOdometerKm != null) {
        if (latestOdometerKm >= log.nextServiceKm) kmStatus = "overdue";
        else if (latestOdometerKm >= log.nextServiceKm - 500) kmStatus = "due_soon";
        else kmStatus = "ok";
      } else {
        kmStatus = "ok";
      }
    }

    const isUrgent =
      dateStatus === "overdue" ||
      dateStatus === "due_soon" ||
      kmStatus === "overdue" ||
      kmStatus === "due_soon";

    alerts.push({
      assetId: asset.id,
      assetName: asset.name,
      plateNumber: asset.plateNumber,
      serviceLogId: log.id,
      category: log.category,
      categoryLabel: VEHICLE_SERVICE_CATEGORY_LABELS[log.category],
      workshopName: log.workshopName,
      nextServiceDate: log.nextServiceDate,
      nextServiceKm: log.nextServiceKm,
      latestOdometerKm,
      dateStatus,
      kmStatus,
      isUrgent,
    });
  }

  return alerts;
}

export function computeVehicleCostSummary(
  serviceLogs: VehicleServiceLog[],
  fuelLogs: VehicleFuelLog[],
  referenceDate = new Date()
): VehicleCostSummary {
  const yearPrefix = referenceDate.toISOString().slice(0, 4);
  const monthPrefix = referenceDate.toISOString().slice(0, 7);

  let monthServiceCost = 0;
  let yearServiceCost = 0;
  let allTimeServiceCost = 0;
  for (const s of serviceLogs) {
    allTimeServiceCost += s.totalCost;
    if (s.serviceDate.startsWith(yearPrefix)) yearServiceCost += s.totalCost;
    if (s.serviceDate.startsWith(monthPrefix)) monthServiceCost += s.totalCost;
  }

  let monthFuelCost = 0;
  let yearFuelCost = 0;
  let allTimeFuelCost = 0;
  for (const f of fuelLogs) {
    allTimeFuelCost += f.totalCost;
    if (f.fuelDate.startsWith(yearPrefix)) yearFuelCost += f.totalCost;
    if (f.fuelDate.startsWith(monthPrefix)) monthFuelCost += f.totalCost;
  }

  const enrichedFuel = enrichFuelLogsWithEfficiency(fuelLogs);
  const validKmPerL = enrichedFuel
    .map((f) => f.kmPerLiter)
    .filter((v): v is number => v !== null);
  const averageKmPerLiter =
    validKmPerL.length > 0
      ? Number(
          (
            validKmPerL.reduce((acc, v) => acc + v, 0) / validKmPerL.length
          ).toFixed(2)
        )
      : null;

  return {
    latestOdometerKm: getLatestOdometerKm(serviceLogs, fuelLogs),
    averageKmPerLiter,
    monthServiceCost,
    monthFuelCost,
    yearServiceCost,
    yearFuelCost,
    allTimeServiceCost,
    allTimeFuelCost,
    totalServiceVisits: serviceLogs.length,
    totalFuelFills: fuelLogs.length,
  };
}

export type NextSchedulePreset = "2000km_2m" | "5000km_6m" | "10000km_6m";

export const NEXT_SCHEDULE_PRESETS: Array<{
  key: NextSchedulePreset;
  label: string;
  kmDelta: number;
  monthsDelta: number;
}> = [
  { key: "2000km_2m", label: "+2.000 km / 2 bln", kmDelta: 2000, monthsDelta: 2 },
  { key: "5000km_6m", label: "+5.000 km / 6 bln", kmDelta: 5000, monthsDelta: 6 },
  { key: "10000km_6m", label: "+10.000 km / 6 bln", kmDelta: 10000, monthsDelta: 6 },
];

/** Menghitung otomatis target tanggal dan target KM servis berikutnya dari preset interval. */
export function computeSmartNextSchedule(
  baseDateIso: string,
  currentOdometerKm: number | null,
  preset: NextSchedulePreset
): { nextServiceDate: string; nextServiceKm: number | null } {
  const config = NEXT_SCHEDULE_PRESETS.find((p) => p.key === preset)!;
  const cleanDate = baseDateIso.slice(0, 10);
  const dateObj = new Date(`${cleanDate}T00:00:00Z`);
  dateObj.setUTCMonth(dateObj.getUTCMonth() + config.monthsDelta);

  return {
    nextServiceDate: dateObj.toISOString().slice(0, 10),
    nextServiceKm:
      currentOdometerKm != null && Number.isFinite(currentOdometerKm)
        ? Math.round(currentOdometerKm + config.kmDelta)
        : null,
  };
}

export const DEFAULT_FUEL_PRICE_PRESETS: ReadonlyArray<{
  name: string;
  pricePerLiter: number;
  sortOrder: number;
}> = [
  { name: "Pertalite", pricePerLiter: 10000, sortOrder: 1 },
  { name: "Pertamax", pricePerLiter: 15800, sortOrder: 2 },
  { name: "Pertamax Turbo", pricePerLiter: 19600, sortOrder: 3 },
];

export const MOTORCYCLE_QUICK_FUEL_AMOUNTS = [
  10000,
  15000,
  20000,
  25000,
  30000,
  40000,
  50000,
] as const;

export const CAR_QUICK_FUEL_AMOUNTS = [
  50000,
  100000,
  150000,
  200000,
  250000,
  300000,
] as const;

export const QUICK_FUEL_AMOUNTS = CAR_QUICK_FUEL_AMOUNTS;

const MOTORCYCLE_NAME_KEYWORDS = [
  "motor",
  "vario",
  "beat",
  "nmax",
  "pcx",
  "scoopy",
  "supra",
  "mio",
  "vespa",
  "aerox",
  "lexi",
  "fazzio",
  "genio",
  "revo",
  "satria",
  "klx",
  "crf",
  "cb150",
  "cbr",
  "r15",
  "vixion",
  "ninja",
  "xmax",
  "adv",
  "stylo",
];

/** Menentukan kategori kendaraan (Motor/Mobil) dari field eksplisit atau nama kendaraan. */
export function resolveVehicleCategory(
  asset: Pick<Asset, "name" | "brandModel" | "vehicleCategory"> | null | undefined
): VehicleCategory {
  if (asset?.vehicleCategory === "motorcycle" || asset?.vehicleCategory === "car") {
    return asset.vehicleCategory;
  }
  const haystack = `${asset?.name || ""} ${asset?.brandModel || ""}`.toLowerCase();
  if (MOTORCYCLE_NAME_KEYWORDS.some((kw) => haystack.includes(kw))) {
    return "motorcycle";
  }
  return "car";
}

/** Mengembalikan daftar tombol nominal cepat sesuai kategori Motor (maks 50rb) atau Mobil. */
export function getQuickFuelAmountsForVehicle(category: VehicleCategory): readonly number[] {
  return category === "motorcycle" ? MOTORCYCLE_QUICK_FUEL_AMOUNTS : CAR_QUICK_FUEL_AMOUNTS;
}

/** Menambahkan nama SPBU ke riwayat SPBU tersimpan secara unik (abaikan kosong/"SPBU"). */
export function addUniqueFuelStation(
  list: string[] | undefined,
  rawName: string
): string[] {
  const existing = Array.isArray(list) ? list : [];
  const trimmed = rawName.trim();
  const seen = new Map<string, string>();
  for (const item of existing) {
    const clean = item.trim();
    if (!clean || clean.toLowerCase() === "spbu") continue;
    const key = clean.toLowerCase();
    if (!seen.has(key)) seen.set(key, clean);
  }
  if (trimmed && trimmed.toLowerCase() !== "spbu") {
    const key = trimmed.toLowerCase();
    if (!seen.has(key)) seen.set(key, trimmed);
  }
  return Array.from(seen.values()).sort((a, b) => a.localeCompare(b, "id"));
}

/** Menghitung jumlah liter otomatis dari total pembayaran dan harga per liter (dibulatkan 2 desimal). */
export function computeFuelLitersFromCost(
  totalCost: number,
  pricePerLiter: number | null | undefined
): number | null {
  if (
    !Number.isFinite(totalCost) ||
    totalCost <= 0 ||
    pricePerLiter == null ||
    !Number.isFinite(pricePerLiter) ||
    pricePerLiter <= 0
  ) {
    return null;
  }
  return Number((totalCost / pricePerLiter).toFixed(2));
}

/** Mengurutkan preset BBM berdasarkan sortOrder lalu nama secara deterministik. */
export function sortFuelPricePresets(presets: FuelPricePreset[] | undefined): FuelPricePreset[] {
  return [...(presets || [])].sort(
    (a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name, "id")
  );
}

export interface VehicleFuelMonthlyPoint {
  monthKey: string;
  label: string;
  cost: number;
  liters: number;
  fills: number;
}

export interface VehicleFuelTypeBreakdown {
  fuelType: string;
  fills: number;
  totalCost: number;
  totalLiters: number;
  sharePercent: number;
}

export interface VehicleFuelAnalytics {
  monthFuelCost: number;
  yearFuelCost: number;
  allTimeFuelCost: number;
  totalFills: number;
  totalLiters: number;
  averageCostPerFill: number;
  averagePricePerLiter: number | null;
  costPerKm: number | null;
  monthlyFuelSpend: VehicleFuelMonthlyPoint[];
  byFuelType: VehicleFuelTypeBreakdown[];
}

const FUEL_MONTH_SHORT_ID = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "Mei",
  "Jun",
  "Jul",
  "Agu",
  "Sep",
  "Okt",
  "Nov",
  "Des",
] as const;

/** Menghitung rincian analitik pengeluaran biaya BBM untuk satu kendaraan. */
export function computeVehicleFuelAnalytics(
  fuelLogs: VehicleFuelLog[],
  now = new Date()
): VehicleFuelAnalytics {
  const yearPrefix = now.toISOString().slice(0, 4);
  const monthPrefix = now.toISOString().slice(0, 7);

  let monthFuelCost = 0;
  let yearFuelCost = 0;
  let allTimeFuelCost = 0;
  let totalLitersRaw = 0;

  const monthlyMap = new Map<string, VehicleFuelMonthlyPoint>();
  const orderedMonths: string[] = [];
  for (let offset = 5; offset >= 0; offset--) {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - offset, 1));
    const y = d.getUTCFullYear();
    const m = d.getUTCMonth();
    const key = `${y}-${String(m + 1).padStart(2, "0")}`;
    orderedMonths.push(key);
    monthlyMap.set(key, {
      monthKey: key,
      label: FUEL_MONTH_SHORT_ID[m],
      cost: 0,
      liters: 0,
      fills: 0,
    });
  }

  const byTypeMap = new Map<
    string,
    { fuelType: string; fills: number; totalCost: number; totalLitersRaw: number }
  >();

  for (const log of fuelLogs) {
    const cost = Number(log.totalCost) || 0;
    const liters = log.liters != null && Number.isFinite(log.liters) ? log.liters : 0;
    allTimeFuelCost += cost;
    totalLitersRaw += liters;
    if (log.fuelDate.startsWith(yearPrefix)) yearFuelCost += cost;
    if (log.fuelDate.startsWith(monthPrefix)) monthFuelCost += cost;

    const monthBucket = monthlyMap.get((log.fuelDate || "").slice(0, 7));
    if (monthBucket) {
      monthBucket.cost += cost;
      monthBucket.liters = Number((monthBucket.liters + liters).toFixed(2));
      monthBucket.fills += 1;
    }

    const displayType = (log.fuelType || "Lainnya").trim() || "Lainnya";
    const key = displayType.toLowerCase();
    const existing = byTypeMap.get(key);
    if (existing) {
      existing.fills += 1;
      existing.totalCost += cost;
      existing.totalLitersRaw += liters;
    } else {
      byTypeMap.set(key, {
        fuelType: displayType,
        fills: 1,
        totalCost: cost,
        totalLitersRaw: liters,
      });
    }
  }

  const totalFills = fuelLogs.length;
  const totalLiters = Number(totalLitersRaw.toFixed(2));
  const averageCostPerFill = totalFills > 0 ? Math.round(allTimeFuelCost / totalFills) : 0;
  const averagePricePerLiter =
    totalLiters > 0 ? Math.round(allTimeFuelCost / totalLiters) : null;

  const withOdometer = [...fuelLogs]
    .filter((f) => typeof f.odometerKm === "number" && Number.isFinite(f.odometerKm))
    .sort((a, b) => {
      const dateCmp = a.fuelDate.localeCompare(b.fuelDate);
      if (dateCmp !== 0) return dateCmp;
      if ((a.odometerKm ?? 0) !== (b.odometerKm ?? 0)) {
        return (a.odometerKm ?? 0) - (b.odometerKm ?? 0);
      }
      return a.createdAt.localeCompare(b.createdAt);
    });

  let costPerKm: number | null = null;
  if (withOdometer.length >= 2) {
    const firstOdo = withOdometer[0].odometerKm!;
    const lastOdo = withOdometer[withOdometer.length - 1].odometerKm!;
    const distance = lastOdo - firstOdo;
    if (distance > 0) {
      const firstDate = withOdometer[0].fuelDate;
      const firstCreated = withOdometer[0].createdAt;
      const firstId = withOdometer[0].id;
      const costInSpan = fuelLogs
        .filter((f) => {
          if (f.id === firstId) return false;
          if (f.fuelDate > firstDate) return true;
          if (f.fuelDate === firstDate && f.createdAt > firstCreated) return true;
          return false;
        })
        .reduce((sum, f) => sum + (Number(f.totalCost) || 0), 0);
      if (costInSpan > 0) {
        costPerKm = Math.round(costInSpan / distance);
      }
    }
  }

  const byFuelType: VehicleFuelTypeBreakdown[] = Array.from(byTypeMap.values())
    .sort((a, b) => b.totalCost - a.totalCost || a.fuelType.localeCompare(b.fuelType, "id"))
    .map((item) => ({
      fuelType: item.fuelType,
      fills: item.fills,
      totalCost: item.totalCost,
      totalLiters: Number(item.totalLitersRaw.toFixed(2)),
      sharePercent:
        allTimeFuelCost > 0
          ? Math.round((item.totalCost / allTimeFuelCost) * 100)
          : 0,
    }));

  return {
    monthFuelCost,
    yearFuelCost,
    allTimeFuelCost,
    totalFills,
    totalLiters,
    averageCostPerFill,
    averagePricePerLiter,
    costPerKm,
    monthlyFuelSpend: orderedMonths.map((k) => monthlyMap.get(k)!),
    byFuelType,
  };
}
