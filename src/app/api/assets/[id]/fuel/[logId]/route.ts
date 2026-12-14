import { NextRequest } from "next/server";
import { z } from "zod";
import { getActorFromRequest } from "@/lib/auth/session";
import { updateDatabase } from "@/lib/db/store";
import { jsonError, jsonOk } from "@/lib/http";
import { deletePrivateFile } from "@/lib/storage/privateFiles";

const updateFuelSchema = z.object({
  fuelDate: z.string().min(8).optional(),
  stationName: z.string().min(2).optional(),
  fuelType: z.string().min(2).optional(),
  totalCost: z.number().min(1).optional(),
  liters: z.number().positive().nullable().optional(),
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
    const log = state.vehicleFuelLogs.find(
      (f) => f.id === logId && f.assetId === id
    );
    if (!log) return null;

    if (parsed.data.fuelDate !== undefined) log.fuelDate = parsed.data.fuelDate.slice(0, 10);
    if (parsed.data.stationName !== undefined) {
      log.stationName = parsed.data.stationName.trim();
    }
    if (parsed.data.fuelType !== undefined) log.fuelType = parsed.data.fuelType.trim();
    if (parsed.data.totalCost !== undefined) {
      log.totalCost = Math.round(parsed.data.totalCost);
    }
    if (parsed.data.liters !== undefined) {
      log.liters =
        parsed.data.liters != null ? Number(parsed.data.liters.toFixed(2)) : null;
    }
    if (parsed.data.odometerKm !== undefined) log.odometerKm = parsed.data.odometerKm;
    if (parsed.data.isFullTank !== undefined) log.isFullTank = parsed.data.isFullTank;
    if (parsed.data.notes !== undefined) log.notes = parsed.data.notes.trim();
    log.updatedAt = new Date().toISOString();
    return log;
  });

  if (!updated) return jsonError("Catatan BBM tidak ditemukan.", 404);
  return jsonOk({ fuelLog: updated });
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
