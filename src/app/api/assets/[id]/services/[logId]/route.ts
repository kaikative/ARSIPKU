import { NextRequest } from "next/server";
import { z } from "zod";
import { getActorFromRequest } from "@/lib/auth/session";
import { updateDatabase } from "@/lib/db/store";
import { jsonError, jsonOk } from "@/lib/http";
import { deletePrivateFile } from "@/lib/storage/privateFiles";

const updateServiceSchema = z.object({
  serviceDate: z.string().min(8).optional(),
  odometerKm: z.number().int().min(0).nullable().optional(),
  workshopName: z.string().min(2).optional(),
  category: z
    .enum(["routine_service", "oil_change", "sparepart", "tire_battery", "repair"])
    .optional(),
  items: z
    .array(
      z.object({
        name: z.string().min(1),
        itemType: z.enum(["oil", "sparepart", "labor", "other"]),
        cost: z.number().min(0),
      })
    )
    .optional(),
  totalCost: z.number().min(0).optional(),
  notes: z.string().optional(),
  nextServiceDate: z.string().nullable().optional(),
  nextServiceKm: z.number().int().min(0).nullable().optional(),
});

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string; logId: string }> }
) {
  const { actor } = await getActorFromRequest(req);
  if (!actor) return jsonError("Silakan login terlebih dahulu.", 401);

  const { id, logId } = await context.params;
  const body = await req.json().catch(() => null);
  const parsed = updateServiceSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(parsed.error.issues[0]?.message || "Data pembaruan tidak valid", 400);
  }

  const updated = await updateDatabase((state) => {
    const log = state.vehicleServiceLogs.find(
      (s) => s.id === logId && s.assetId === id
    );
    if (!log) return null;

    if (parsed.data.serviceDate !== undefined) {
      log.serviceDate = parsed.data.serviceDate.slice(0, 10);
    }
    if (parsed.data.odometerKm !== undefined) log.odometerKm = parsed.data.odometerKm;
    if (parsed.data.workshopName !== undefined) {
      log.workshopName = parsed.data.workshopName.trim();
    }
    if (parsed.data.category !== undefined) log.category = parsed.data.category;
    if (parsed.data.items !== undefined) {
      log.items = parsed.data.items.map((item) => ({
        name: item.name.trim(),
        itemType: item.itemType,
        cost: Math.round(item.cost),
      }));
      if (parsed.data.totalCost === undefined) {
        log.totalCost = log.items.reduce((sum, item) => sum + item.cost, 0);
      }
    }
    if (parsed.data.totalCost !== undefined) {
      log.totalCost = Math.round(parsed.data.totalCost);
    }
    if (parsed.data.notes !== undefined) log.notes = parsed.data.notes.trim();
    if (parsed.data.nextServiceDate !== undefined) {
      log.nextServiceDate = parsed.data.nextServiceDate
        ? parsed.data.nextServiceDate.slice(0, 10)
        : null;
    }
    if (parsed.data.nextServiceKm !== undefined) {
      log.nextServiceKm = parsed.data.nextServiceKm;
    }
    log.updatedAt = new Date().toISOString();
    return log;
  });

  if (!updated) return jsonError("Catatan servis tidak ditemukan.", 404);
  return jsonOk({ service: updated });
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string; logId: string }> }
) {
  const { actor } = await getActorFromRequest(req);
  if (!actor) return jsonError("Silakan login terlebih dahulu.", 401);
  if (actor.role !== "admin") {
    return jsonError("Hanya Admin Keluarga yang dapat menghapus catatan servis.", 403);
  }

  const { id, logId } = await context.params;
  const removed = await updateDatabase((state) => {
    const idx = state.vehicleServiceLogs.findIndex(
      (s) => s.id === logId && s.assetId === id
    );
    if (idx === -1) return null;
    const [target] = state.vehicleServiceLogs.splice(idx, 1);
    state.reminderLogs = state.reminderLogs.filter(
      (r) => r.documentId !== `service:${logId}`
    );
    return target;
  });

  if (!removed) return jsonError("Catatan servis tidak ditemukan.", 404);
  if (removed.receiptStorageKey) {
    await deletePrivateFile(removed.receiptStorageKey);
  }
  return jsonOk({ ok: true });
}
