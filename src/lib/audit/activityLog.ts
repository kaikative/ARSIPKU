import crypto from "crypto";
import type { ActivityAction, ActivityLogEntry, DatabaseState, FamilyMember } from "@/lib/types";

const MAX_ACTIVITY_LOGS = 500;

export const ACTIVITY_ACTION_LABELS: Record<ActivityAction, string> = {
  "document.create": "Arsip Dokumen Baru",
  "document.update": "Perbarui Metadata Dokumen",
  "document.delete": "Hapus Dokumen",
  "document.merge_pdf": "Gabung PDF Siap Kirim",
  "vault.setup": "Atur PIN Brankas",
  "vault.unlock": "Buka Brankas PIN",
  "vault.lock": "Kunci Brankas PIN",
  "bundle.create": "Buat Tautan Berbagi",
  "bundle.revoke": "Cabut Tautan Berbagi",
  "asset.create": "Tambah Aset",
  "asset.delete": "Hapus Aset",
  "backup.export": "Ekspor Backup ZIP",
};

export interface RecordActivityInput {
  actor: Pick<FamilyMember, "id" | "fullName">;
  action: ActivityAction;
  targetType: string;
  targetId?: string | null;
  targetLabel: string;
  detail?: string;
}

export function recordActivity(
  state: DatabaseState,
  input: RecordActivityInput
): ActivityLogEntry {
  if (!Array.isArray(state.activityLogs)) {
    state.activityLogs = [];
  }

  const entry: ActivityLogEntry = {
    id: crypto.randomUUID(),
    actorId: input.actor.id,
    actorName: input.actor.fullName,
    action: input.action,
    targetType: input.targetType,
    targetId: input.targetId ?? null,
    targetLabel: input.targetLabel.slice(0, 140),
    detail: (input.detail || "").slice(0, 240),
    createdAt: new Date().toISOString(),
  };

  state.activityLogs.unshift(entry);
  if (state.activityLogs.length > MAX_ACTIVITY_LOGS) {
    state.activityLogs.length = MAX_ACTIVITY_LOGS;
  }
  return entry;
}
