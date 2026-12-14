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
} from "@/lib/vehicles/logbook";
import { parseLogWithOptionalReceipt } from "@/lib/vehicles/parseLogRequest";

const serviceItemSchema = z.object({
  name: z.string().min(1, "Nama item wajib diisi"),
  itemType: z.enum(["oil", "sparepart", "labor", "other"]).default("sparepart"),
  cost: z.number().min(0, "Biaya item tidak boleh negatif").default(0),
});

const createServiceSchema = z.object({
  serviceDate: z.string().min(8, "Tanggal servis wajib diisi"),
  odometerKm: z.number().int().min(0).nullable().optional(),
  workshopName: z.string().min(2, "Nama bengkel wajib diisi"),
  category: z
    .enum(["routine_service", "oil_change", "sparepart", "tire_battery", "repair"])
    .default("routine_service"),
  items: z.array(serviceItemSchema).default([]),
  totalCost: z.number().min(0).optional(),
  notes: z.string().default(""),
  nextServiceDate: z.string().nullable().optional(),
  nextServiceKm: z.number().int().min(0).nullable().optional(),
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
    return jsonError("Logbook servis hanya tersedia untuk aset Kendaraan.", 400);
  }

  const allServices = db.vehicleServiceLogs.filter((s) => s.assetId === id);
  const allFuel = db.vehicleFuelLogs.filter((f) => f.assetId === id);

  const q = req.nextUrl.searchParams.get("q")?.trim().toLowerCase() || "";
  const categoryFilter = req.nextUrl.searchParams.get("category") || "";

  const filtered = allServices
    .filter((s) => {
      if (categoryFilter && categoryFilter !== "all" && s.category !== categoryFilter) {
        return false;
      }
      if (q) {
        const haystack = [
          s.workshopName,
          s.notes,
          ...s.items.map((item) => item.name),
        ]
          .join(" ")
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    })
    .sort((a, b) => {
      const cmp = b.serviceDate.localeCompare(a.serviceDate);
      return cmp !== 0 ? cmp : b.createdAt.localeCompare(a.createdAt);
    })
    .map((s) => ({
      ...s,
      receiptPreviewUrl: s.receiptStorageKey
        ? createSignedReceiptUrl(s.id, actor.id, "service_receipt", "preview")
        : null,
      receiptDownloadUrl: s.receiptStorageKey
        ? createSignedReceiptUrl(s.id, actor.id, "service_receipt", "download")
        : null,
    }));

  return jsonOk({
    services: filtered,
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

  const parsed = createServiceSchema.safeParse(parsedReq.body);
  if (!parsed.success) {
    if (parsedReq.receipt) await deletePrivateFile(parsedReq.receipt.storageKey);
    return jsonError(parsed.error.issues[0]?.message || "Data servis tidak valid", 400);
  }

  const itemsSum = parsed.data.items.reduce((sum, item) => sum + item.cost, 0);
  const totalCost =
    parsed.data.totalCost !== undefined ? parsed.data.totalCost : itemsSum;
  const now = new Date().toISOString();

  const result = await updateDatabase((state) => {
    const asset = state.assets.find((a) => a.id === id);
    if (!asset) return { error: "Aset tidak ditemukan.", status: 404 as const };
    if (asset.type !== "vehicle") {
      return { error: "Logbook servis hanya untuk aset Kendaraan.", status: 400 as const };
    }

    const log = {
      id: crypto.randomUUID(),
      assetId: id,
      serviceDate: parsed.data.serviceDate.slice(0, 10),
      odometerKm: parsed.data.odometerKm ?? null,
      workshopName: parsed.data.workshopName.trim(),
      category: parsed.data.category,
      items: parsed.data.items.map((item) => ({
        name: item.name.trim(),
        itemType: item.itemType,
        cost: Math.round(item.cost),
      })),
      totalCost: Math.round(totalCost),
      notes: parsed.data.notes.trim(),
      receiptStorageKey: parsedReq.receipt?.storageKey ?? null,
      receiptFileName: parsedReq.receipt?.fileName ?? null,
      receiptMimeType: parsedReq.receipt?.mimeType ?? null,
      nextServiceDate: parsed.data.nextServiceDate
        ? parsed.data.nextServiceDate.slice(0, 10)
        : null,
      nextServiceKm: parsed.data.nextServiceKm ?? null,
      createdBy: actor.id,
      createdAt: now,
      updatedAt: now,
    };

    state.vehicleServiceLogs.push(log);
    return { log };
  });

  if ("error" in result) {
    if (parsedReq.receipt) await deletePrivateFile(parsedReq.receipt.storageKey);
    return jsonError(result.error || "Gagal menyimpan riwayat servis", result.status);
  }

  return jsonOk(
    {
      service: {
        ...result.log,
        receiptPreviewUrl: result.log.receiptStorageKey
          ? createSignedReceiptUrl(result.log.id, actor.id, "service_receipt", "preview")
          : null,
        receiptDownloadUrl: result.log.receiptStorageKey
          ? createSignedReceiptUrl(result.log.id, actor.id, "service_receipt", "download")
          : null,
      },
    },
    201
  );
}
