import type { DocumentRecord, RenewalCycle } from "@/lib/types";

export type ExpiryStatus = "none" | "overdue" | "due_soon" | "active";

/** Menghitung sisa hari menuju tanggal jatuh tempo (UTC tanggal kalender). */
export function diffCalendarDays(targetIsoDate: string, referenceDate = new Date()): number {
  const target = new Date(`${targetIsoDate.slice(0, 10)}T00:00:00Z`);
  const refStr = referenceDate.toISOString().slice(0, 10);
  const ref = new Date(`${refStr}T00:00:00Z`);
  return Math.round((target.getTime() - ref.getTime()) / (24 * 60 * 60 * 1000));
}

export function getExpiryStatus(
  expiryDate: string | null,
  referenceDate = new Date()
): ExpiryStatus {
  if (!expiryDate) return "none";
  const days = diffCalendarDays(expiryDate, referenceDate);
  if (days < 0) return "overdue";
  if (days <= 30) return "due_soon";
  return "active";
}

export function computeNextExpiryDate(
  currentExpiryDate: string | null,
  cycle: RenewalCycle,
  customMonths: number | null,
  referenceDate = new Date()
): string {
  const base = currentExpiryDate
    ? new Date(`${currentExpiryDate.slice(0, 10)}T00:00:00Z`)
    : new Date(`${referenceDate.toISOString().slice(0, 10)}T00:00:00Z`);

  if (cycle === "five_year") {
    base.setUTCFullYear(base.getUTCFullYear() + 5);
  } else if (cycle === "custom_months" && customMonths && customMonths > 0) {
    base.setUTCMonth(base.getUTCMonth() + customMonths);
  } else {
    base.setUTCFullYear(base.getUTCFullYear() + 1);
  }
  return base.toISOString().slice(0, 10);
}

export interface DocumentFilterQuery {
  q?: string | null;
  categoryId?: string | null;
  ownerId?: string | null;
  assetId?: string | null;
  expiryStatus?: string | null;
  vaultOnly?: boolean;
  emergencyOnly?: boolean;
}

export function matchesDocumentFilter(
  doc: DocumentRecord,
  query: DocumentFilterQuery,
  referenceDate = new Date()
): boolean {
  if (query.categoryId && doc.categoryId !== query.categoryId) return false;
  if (query.ownerId && doc.ownerId !== query.ownerId) return false;
  if (query.assetId && doc.assetId !== query.assetId) return false;
  if (query.vaultOnly && !doc.isVault && doc.visibility !== "vault_only") return false;
  if (query.emergencyOnly && !doc.isEmergencyOffline) return false;

  if (query.expiryStatus && query.expiryStatus !== "all") {
    const status = getExpiryStatus(doc.expiryDate, referenceDate);
    if (query.expiryStatus === "upcoming_or_overdue") {
      if (status !== "overdue" && status !== "due_soon") return false;
    } else if (status !== query.expiryStatus) {
      return false;
    }
  }

  const term = query.q?.trim().toLowerCase();
  if (term) {
    const haystack = [
      doc.title,
      doc.documentNumber,
      doc.physicalLocation,
      doc.notes,
      ...doc.tags,
    ]
      .join(" ")
      .toLowerCase();
    if (!haystack.includes(term)) return false;
  }

  return true;
}
