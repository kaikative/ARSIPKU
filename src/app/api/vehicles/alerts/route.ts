import { NextRequest } from "next/server";
import { getActorFromRequest } from "@/lib/auth/session";
import { readDatabase } from "@/lib/db/store";
import { jsonError, jsonOk } from "@/lib/http";
import {
  computeVehicleMaintenanceAlerts,
  type VehicleMaintenanceAlert,
} from "@/lib/vehicles/logbook";

export async function GET(req: NextRequest) {
  const { actor } = await getActorFromRequest(req);
  if (!actor) return jsonError("Silakan login terlebih dahulu.", 401);

  const db = await readDatabase();
  const alerts: VehicleMaintenanceAlert[] = [];

  for (const asset of db.assets) {
    if (asset.type !== "vehicle") continue;
    const serviceLogs = db.vehicleServiceLogs.filter((s) => s.assetId === asset.id);
    const fuelLogs = db.vehicleFuelLogs.filter((f) => f.assetId === asset.id);
    const vehicleAlerts = computeVehicleMaintenanceAlerts(
      asset,
      serviceLogs,
      fuelLogs
    );
    alerts.push(...vehicleAlerts.filter((a) => a.isUrgent));
  }

  return jsonOk({ alerts });
}
