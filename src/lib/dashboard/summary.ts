import { canListDocumentMetadata, canReadDocument } from "@/lib/db/rls";
import { getExpiryStatus } from "@/lib/documents/query";
import type { ActivityLogEntry, DatabaseState, FamilyMember } from "@/lib/types";
import { computeVehicleMaintenanceAlerts } from "@/lib/vehicles/logbook";

const DEFAULT_STORAGE_QUOTA_BYTES = 10 * 1024 * 1024 * 1024; // 10 GB

export interface DashboardSummaryPayload {
  storageUsedBytes: number;
  storageQuotaBytes: number;
  storageUsedPercent: number;
  newDocumentsLast30Days: number;
  urgentAlertCount: number;
  recentActivities: ActivityLogEntry[];
}

export function getStorageQuotaBytes(): number {
  const raw = Number(process.env.ARSIPKU_STORAGE_QUOTA_BYTES || "");
  if (Number.isFinite(raw) && raw > 0) {
    return raw;
  }
  return DEFAULT_STORAGE_QUOTA_BYTES;
}

export function formatBytesId(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 MB";
  const gb = 1024 * 1024 * 1024;
  const mb = 1024 * 1024;
  if (bytes >= gb) {
    const val = (bytes / gb).toFixed(1).replace(".", ",");
    return `${val.endsWith(",0") ? val.slice(0, -2) : val} GB`;
  }
  const mbVal = bytes / mb;
  if (mbVal < 0.1) {
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  }
  return `${mbVal.toFixed(1).replace(".", ",").replace(/,0$/, "")} MB`;
}

function isActivitySafeForMember(
  entry: ActivityLogEntry,
  db: DatabaseState,
  actor: FamilyMember
): boolean {
  if (entry.action.startsWith("vault.") || entry.action.startsWith("backup.")) {
    return false;
  }
  if (entry.detail.toLowerCase().includes("brankas")) {
    return false;
  }
  if (entry.targetType === "document") {
    if (entry.targetId) {
      const doc = db.documents.find((d) => d.id === entry.targetId);
      if (doc) {
        return canReadDocument(actor, doc, { vaultUnlocked: false });
      }
    }
    return entry.actorId === actor.id;
  }
  if (entry.targetType === "document_bundle") {
    return entry.actorId === actor.id;
  }
  return true;
}

export function buildDashboardSummary(params: {
  db: DatabaseState;
  actor: FamilyMember;
  vaultUnlocked?: boolean;
  storageUsedBytes: number;
  now?: Date;
}): DashboardSummaryPayload {
  const { db, actor, storageUsedBytes, now = new Date() } = params;
  const storageQuotaBytes = getStorageQuotaBytes();
  const storageUsedPercent =
    storageUsedBytes <= 0
      ? 0
      : Math.min(100, Math.max(1, Math.round((storageUsedBytes / storageQuotaBytes) * 100)));

  const thirtyDaysAgoMs = now.getTime() - 30 * 24 * 60 * 60 * 1000;
  const visibleDocs = db.documents.filter((doc) => canListDocumentMetadata(actor, doc));

  let newDocumentsLast30Days = 0;
  let docAlerts = 0;
  for (const doc of visibleDocs) {
    const createdMs = Date.parse(doc.createdAt);
    if (!Number.isNaN(createdMs) && createdMs >= thirtyDaysAgoMs) {
      newDocumentsLast30Days += 1;
    }
    const status = getExpiryStatus(doc.expiryDate, now);
    if (status === "overdue" || status === "due_soon") {
      docAlerts += 1;
    }
  }

  let vehicleUrgentAlerts = 0;
  for (const asset of db.assets) {
    if (asset.type !== "vehicle") continue;
    const sLogs = db.vehicleServiceLogs.filter((s) => s.assetId === asset.id);
    const fLogs = db.vehicleFuelLogs.filter((f) => f.assetId === asset.id);
    const alerts = computeVehicleMaintenanceAlerts(asset, sLogs, fLogs, now);
    vehicleUrgentAlerts += alerts.filter((a) => a.isUrgent).length;
  }

  const allLogs = Array.isArray(db.activityLogs) ? db.activityLogs : [];
  const safeLogs =
    actor.role === "admin"
      ? allLogs
      : allLogs.filter((entry) => isActivitySafeForMember(entry, db, actor));

  return {
    storageUsedBytes,
    storageQuotaBytes,
    storageUsedPercent,
    newDocumentsLast30Days,
    urgentAlertCount: docAlerts + vehicleUrgentAlerts,
    recentActivities: safeLogs.slice(0, 5),
  };
}
