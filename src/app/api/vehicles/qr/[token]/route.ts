import { NextRequest } from "next/server";
import { getActorFromRequest } from "@/lib/auth/session";
import { readDatabase } from "@/lib/db/store";
import { jsonError, jsonOk } from "@/lib/http";
import {
  computeVehicleCostSummary,
  computeVehicleMaintenanceAlerts,
  enrichFuelLogsWithEfficiency,
} from "@/lib/vehicles/logbook";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ token: string }> }
) {
  const { actor } = await getActorFromRequest(req);
  if (!actor) {
    return jsonError("Silakan login keluarga untuk membuka stiker QR kendaraan.", 401);
  }

  const { token } = await context.params;
  const db = readDatabase();
  const asset = db.assets.find(
    (a) => a.type === "vehicle" && a.qrToken === token
  );
  if (!asset) {
    return jsonError("Stiker QR kendaraan tidak ditemukan atau sudah di-reset.", 404);
  }

  const serviceLogs = db.vehicleServiceLogs.filter((s) => s.assetId === asset.id);
  const fuelLogs = db.vehicleFuelLogs.filter((f) => f.assetId === asset.id);

  const recentServices = [...serviceLogs]
    .sort((a, b) => {
      const cmp = b.serviceDate.localeCompare(a.serviceDate);
      return cmp !== 0 ? cmp : b.createdAt.localeCompare(a.createdAt);
    })
    .slice(0, 3);

  const recentFuel = enrichFuelLogsWithEfficiency(fuelLogs).slice(0, 3);

  return jsonOk({
    asset,
    summary: computeVehicleCostSummary(serviceLogs, fuelLogs),
    alerts: computeVehicleMaintenanceAlerts(asset, serviceLogs, fuelLogs),
    recentServices,
    recentFuel,
  });
}
