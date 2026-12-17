import { NextRequest } from "next/server";
import { z } from "zod";
import { getActorFromRequest } from "@/lib/auth/session";
import { updateDatabase } from "@/lib/db/store";
import { jsonError, jsonOk } from "@/lib/http";
import { createSignedReceiptUrl, deletePrivateFile } from "@/lib/storage/privateFiles";
import {
  addUniqueFuelStation,
  computeFuelLitersFromCost,
  computeVehicleCostSummary,
  computeVehicleFuelAnalytics,
  computeVehicleMaintenanceAlerts,
  enrichFuelLogsWithEfficiency,
} from "@/lib/vehicles/logbook";

const updateFuelSchema = z.object({
  fuelDate: z.string().min(8).optional(),
  stationName: z.string().trim().optional(),
  fuelType: z.string().trim().min(2).optional(),
  totalCost: z.number().min(1).optional(),
  liters: z.number().positive().nullable().optional(),
  pricePerLiter: z.number().positive().nullable().optional(),
  odometerKm: z.number().int().min(0).nullable().optional(),
  isFullTank: z.boolean().optional(),
  notes: z.string().optional(),
});

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string; logId: string }> }
) {
  const { actor } = await getActorFromRequest(req);
  if (!actor) return jsonError("Silakan login terlebih dahulu.", 401);

  const { id, logId } = await context.params;
  const body = await req.json().catch(() => null);
  const parsed = updateFuelSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(parsed.error.issues[0]?.message || "Data pembaruan tidak valid", 400);
  }

  const updated = await updateDatabase((state) => {
    const asset = state.assets.find((a) => a.id === id);
    const log = state.vehicleFuelLogs.find(
      (f) => f.id === logId && f.assetId === id
    );
    if (!log || !asset) return null;

    if (parsed.data.fuelDate !== undefined) log.fuelDate = parsed.data.fuelDate.slice(0, 10);
    if (parsed.data.stationName !== undefined) {
      log.stationName = parsed.data.stationName.trim() || "SPBU";
    }
    if (parsed.data.fuelType !== undefined) {
      log.fuelType = parsed.data.fuelType.trim();
    }
    if (parsed.data.totalCost !== undefined) {
      log.totalCost = Math.round(parsed.data.totalCost);
    }

    if (parsed.data.pricePerLiter !== undefined) {
      log.pricePerLiter =
        parsed.data.pricePerLiter != null ? Math.round(parsed.data.pricePerLiter) : null;
    } else if (parsed.data.fuelType !== undefined) {
      const matched = (state.fuelPricePresets || []).find(
        (p) => p.name.trim().toLowerCase() === log.fuelType.toLowerCase()
      );
      if (matched) {
        log.pricePerLiter = matched.pricePerLiter;
      }
    }

    if (parsed.data.liters !== undefined) {
      log.liters =
        parsed.data.liters != null
          ? Number(parsed.data.liters.toFixed(2))
          : computeFuelLitersFromCost(log.totalCost, log.pricePerLiter);
    } else if (
      (parsed.data.totalCost !== undefined ||
        parsed.data.fuelType !== undefined ||
        parsed.data.pricePerLiter !== undefined) &&
      log.pricePerLiter != null
    ) {
      const auto = computeFuelLitersFromCost(log.totalCost, log.pricePerLiter);
      if (auto != null) log.liters = auto;
    }

    if (parsed.data.odometerKm !== undefined) log.odometerKm = parsed.data.odometerKm;
    if (parsed.data.isFullTank !== undefined) log.isFullTank = parsed.data.isFullTank;
    if (parsed.data.notes !== undefined) log.notes = parsed.data.notes.trim();
    log.updatedAt = new Date().toISOString();

    state.fuelStations = addUniqueFuelStation(state.fuelStations, log.stationName);

    const vehicleServices = state.vehicleServiceLogs.filter((s) => s.assetId === id);
    const vehicleFuel = state.vehicleFuelLogs.filter((f) => f.assetId === id);
    const enrichedList = enrichFuelLogsWithEfficiency(vehicleFuel);
    const enrichedItem = enrichedList.find((item) => item.id === log.id) || {
      ...log,
      kmPerLiter: null,
    };

    return {
      fuelLog: enrichedItem,
      summary: computeVehicleCostSummary(vehicleServices, vehicleFuel),
      fuelAnalytics: computeVehicleFuelAnalytics(vehicleFuel),
      alerts: computeVehicleMaintenanceAlerts(asset, vehicleServices, vehicleFuel),
      stations: state.fuelStations,
    };
  });

  if (!updated) return jsonError("Catatan BBM tidak ditemukan.", 404);
  return jsonOk({
    fuelLog: {
      ...updated.fuelLog,
      receiptPreviewUrl: updated.fuelLog.receiptStorageKey
        ? createSignedReceiptUrl(updated.fuelLog.id, actor.id, "fuel_receipt", "preview")
        : null,
      receiptDownloadUrl: updated.fuelLog.receiptStorageKey
        ? createSignedReceiptUrl(updated.fuelLog.id, actor.id, "fuel_receipt", "download")
        : null,
    },
    summary: updated.summary,
    fuelAnalytics: updated.fuelAnalytics,
    alerts: updated.alerts,
    stations: updated.stations,
  });
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string; logId: string }> }
) {
  const { actor } = await getActorFromRequest(req);
  if (!actor) return jsonError("Silakan login terlebih dahulu.", 401);
  if (actor.role !== "admin") {
    return jsonError("Hanya Admin Keluarga yang dapat menghapus catatan BBM.", 403);
  }

  const { id, logId } = await context.params;
  const removed = await updateDatabase((state) => {
    const idx = state.vehicleFuelLogs.findIndex(
      (f) => f.id === logId && f.assetId === id
    );
    if (idx === -1) return null;
    const [target] = state.vehicleFuelLogs.splice(idx, 1);
    return target;
  });

  if (!removed) return jsonError("Catatan BBM tidak ditemukan.", 404);
  if (removed.receiptStorageKey) {
    await deletePrivateFile(removed.receiptStorageKey);
  }
  return jsonOk({ ok: true });
}
