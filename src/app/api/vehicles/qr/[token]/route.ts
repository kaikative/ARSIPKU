import { NextRequest } from "next/server";
import { getActorFromRequest } from "@/lib/auth/session";
import { canReadDocument } from "@/lib/db/rls";
import { readDatabase } from "@/lib/db/store";
import { getExpiryStatus } from "@/lib/documents/query";
import { jsonError, jsonOk } from "@/lib/http";
import {
  attachAssetPhotoUrl,
  createSignedReceiptUrl,
} from "@/lib/storage/privateFiles";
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
  const db = await readDatabase();
  const asset = db.assets.find(
    (a) => a.type === "vehicle" && a.qrToken === token
  );
  if (!asset) {
    return jsonError("Stiker QR kendaraan tidak ditemukan atau sudah di-reset.", 404);
  }

  const rawServices = db.vehicleServiceLogs.filter((s) => s.assetId === asset.id);
  const rawFuel = db.vehicleFuelLogs.filter((f) => f.assetId === asset.id);

  const serviceLogs = [...rawServices]
    .sort((a, b) => {
      const cmp = b.serviceDate.localeCompare(a.serviceDate);
      return cmp !== 0 ? cmp : b.createdAt.localeCompare(a.createdAt);
    })
    .map((s) => ({
      ...s,
      receiptUrl: s.receiptStorageKey
        ? createSignedReceiptUrl(s.id, actor.id, "service_receipt", "preview")
        : null,
    }));

  const fuelLogs = enrichFuelLogsWithEfficiency(rawFuel).map((f) => ({
    ...f,
    receiptUrl: f.receiptStorageKey
      ? createSignedReceiptUrl(f.id, actor.id, "fuel_receipt", "preview")
      : null,
  }));

  const documents = db.documents
    .filter(
      (doc) =>
        doc.assetId === asset.id &&
        canReadDocument(actor, doc, { vaultUnlocked: false })
    )
    .sort((a, b) => a.title.localeCompare(b.title))
    .map((doc) => ({
      id: doc.id,
      title: doc.title,
      documentNumber: doc.documentNumber,
      expiryDate: doc.expiryDate,
      physicalLocation: doc.physicalLocation,
      expiryStatus: getExpiryStatus(doc.expiryDate),
    }));

  return jsonOk({
    asset: attachAssetPhotoUrl(asset, actor.id),
    summary: computeVehicleCostSummary(rawServices, rawFuel),
    alerts: computeVehicleMaintenanceAlerts(asset, rawServices, rawFuel),
    serviceLogs,
    fuelLogs,
    recentServices: serviceLogs.slice(0, 3),
    recentFuel: fuelLogs.slice(0, 3),
    documents,
  });
}
