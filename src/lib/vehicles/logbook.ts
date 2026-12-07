import { diffCalendarDays } from "@/lib/documents/query";
import type {
  Asset,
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
