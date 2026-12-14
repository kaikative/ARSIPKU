import crypto from "crypto";
import { NextRequest } from "next/server";
import { z } from "zod";
import { getActorFromRequest } from "@/lib/auth/session";
import { readDatabase, updateDatabase } from "@/lib/db/store";
import { jsonError, jsonOk } from "@/lib/http";
import { createSignedReceiptUrl, deletePrivateFile } from "@/lib/storage/privateFiles";
import {
  computeVehicleCostSummary,
  computeVehicleMaintenanceAlerts,
  enrichFuelLogsWithEfficiency,
} from "@/lib/vehicles/logbook";
import { parseLogWithOptionalReceipt } from "@/lib/vehicles/parseLogRequest";

const createFuelSchema = z.object({
  fuelDate: z.string().min(8, "Tanggal isi bensin wajib diisi"),
  stationName: z.string().min(2, "Lokasi / nama SPBU wajib diisi"),
  fuelType: z.string().min(2, "Jenis BBM wajib diisi"),
  totalCost: z.number().min(1, "Total rupiah wajib diisi"),
  liters: z.number().positive().nullable().optional(),
  odometerKm: z.number().int().min(0).nullable().optional(),
  isFullTank: z.boolean().default(false),
  notes: z.string().default(""),
});

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { actor } = await getActorFromRequest(req);
  if (!actor) return jsonError("Silakan login terlebih dahulu.", 401);

  const { id } = await context.params;
  const db = await readDatabase();
  const asset = db.assets.find((a) => a.id === id);
  if (!asset) return jsonError("Aset tidak ditemukan.", 404);
  if (asset.type !== "vehicle") {
    return jsonError("Riwayat isi bensin hanya tersedia untuk aset Kendaraan.", 400);
  }

  const allServices = db.vehicleServiceLogs.filter((s) => s.assetId === id);
  const allFuel = db.vehicleFuelLogs.filter((f) => f.assetId === id);
  const enriched = enrichFuelLogsWithEfficiency(allFuel).map((f) => ({
    ...f,
    receiptPreviewUrl: f.receiptStorageKey
      ? createSignedReceiptUrl(f.id, actor.id, "fuel_receipt", "preview")
      : null,
    receiptDownloadUrl: f.receiptStorageKey
      ? createSignedReceiptUrl(f.id, actor.id, "fuel_receipt", "download")
      : null,
  }));

  return jsonOk({
    fuelLogs: enriched,
    summary: computeVehicleCostSummary(allServices, allFuel),
    alerts: computeVehicleMaintenanceAlerts(asset, allServices, allFuel),
  });
}

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { actor } = await getActorFromRequest(req);
  if (!actor) return jsonError("Silakan login terlebih dahulu.", 401);

  const { id } = await context.params;
  const parsedReq = await parseLogWithOptionalReceipt(req);
  if (parsedReq.error) {
    return jsonError(parsedReq.error, 400);
  }

  const parsed = createFuelSchema.safeParse(parsedReq.body);
  if (!parsed.success) {
    if (parsedReq.receipt) await deletePrivateFile(parsedReq.receipt.storageKey);
    return jsonError(parsed.error.issues[0]?.message || "Data BBM tidak valid", 400);
  }

  const now = new Date().toISOString();
  const result = await updateDatabase((state) => {
    const asset = state.assets.find((a) => a.id === id);
    if (!asset) return { error: "Aset tidak ditemukan.", status: 404 as const };
    if (asset.type !== "vehicle") {
      return { error: "Riwayat isi bensin hanya untuk aset Kendaraan.", status: 400 as const };
    }

    const log = {
      id: crypto.randomUUID(),
      assetId: id,
      fuelDate: parsed.data.fuelDate.slice(0, 10),
      stationName: parsed.data.stationName.trim(),
      fuelType: parsed.data.fuelType.trim(),
      totalCost: Math.round(parsed.data.totalCost),
      liters:
        parsed.data.liters != null
          ? Number(parsed.data.liters.toFixed(2))
          : null,
      odometerKm: parsed.data.odometerKm ?? null,
      isFullTank: parsed.data.isFullTank,
      notes: parsed.data.notes.trim(),
      receiptStorageKey: parsedReq.receipt?.storageKey ?? null,
      receiptFileName: parsedReq.receipt?.fileName ?? null,
      receiptMimeType: parsedReq.receipt?.mimeType ?? null,
      createdBy: actor.id,
      createdAt: now,
      updatedAt: now,
    };

    state.vehicleFuelLogs.push(log);

    const vehicleServices = state.vehicleServiceLogs.filter((s) => s.assetId === id);
    const vehicleFuel = state.vehicleFuelLogs.filter((f) => f.assetId === id);
    const enrichedList = enrichFuelLogsWithEfficiency(vehicleFuel);
    const enrichedItem = enrichedList.find((item) => item.id === log.id) || {
      ...log,
      kmPerLiter: null,
    };
    const alerts = computeVehicleMaintenanceAlerts(
      asset,
      vehicleServices,
      vehicleFuel
    );

    return { log: enrichedItem, alerts };
  });

  if ("error" in result) {
    if (parsedReq.receipt) await deletePrivateFile(parsedReq.receipt.storageKey);
    return jsonError(result.error || "Gagal menyimpan catatan BBM", result.status);
  }

  return jsonOk(
    {
      fuelLog: {
        ...result.log,
        receiptPreviewUrl: result.log.receiptStorageKey
          ? createSignedReceiptUrl(result.log.id, actor.id, "fuel_receipt", "preview")
          : null,
        receiptDownloadUrl: result.log.receiptStorageKey
          ? createSignedReceiptUrl(result.log.id, actor.id, "fuel_receipt", "download")
          : null,
      },
      alerts: result.alerts,
    },
    201
  );
}
