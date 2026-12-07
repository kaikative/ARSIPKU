import { canReadDocument } from "@/lib/db/rls";
import { diffCalendarDays } from "@/lib/documents/query";
import type { DatabaseState, FamilyMember } from "@/lib/types";
import { computeVehicleMaintenanceAlerts } from "@/lib/vehicles/logbook";

export type CalendarEventSource =
  | "document_expiry"
  | "vehicle_service"
  | "electronics_warranty";
export type CalendarUrgency = "overdue" | "due_soon" | "upcoming";

export interface CalendarEventItem {
  id: string;
  date: string;
  title: string;
  subtitle: string;
  source: CalendarEventSource;
  urgency: CalendarUrgency;
  href: string;
}

function resolveUrgency(isoDate: string, today: Date): CalendarUrgency {
  const days = diffCalendarDays(isoDate, today);
  if (days < 0) return "overdue";
  if (days <= 30) return "due_soon";
  return "upcoming";
}

export function buildCalendarEvents(params: {
  db: DatabaseState;
  actor: FamilyMember;
  vaultUnlocked?: boolean;
  today?: Date;
}): CalendarEventItem[] {
  const { db, actor, vaultUnlocked = false, today = new Date() } = params;
  const categoryById = new Map(db.categories.map((c) => [c.id, c.name]));
  const events: CalendarEventItem[] = [];

  for (const doc of db.documents) {
    if (!doc.expiryDate) continue;
    if (!canReadDocument(actor, doc, { vaultUnlocked })) continue;

    const date = doc.expiryDate.slice(0, 10);
    const catName = categoryById.get(doc.categoryId) || "Dokumen";
    const numSuffix = doc.documentNumber ? ` (${doc.documentNumber})` : "";

    events.push({
      id: `doc-${doc.id}`,
      date,
      title: doc.title,
      subtitle: `${catName}${numSuffix}`,
      source: "document_expiry",
      urgency: resolveUrgency(date, today),
      href: `/dokumen?selected=${doc.id}`,
    });
  }

  for (const asset of db.assets) {
    if (asset.type !== "vehicle") continue;
    const sLogs = db.vehicleServiceLogs.filter((s) => s.assetId === asset.id);
    const fLogs = db.vehicleFuelLogs.filter((f) => f.assetId === asset.id);
    const alerts = computeVehicleMaintenanceAlerts(asset, sLogs, fLogs, today);

    for (const alert of alerts) {
      if (!alert.nextServiceDate) continue;
      const date = alert.nextServiceDate.slice(0, 10);
      const plateSuffix = alert.plateNumber ? ` (${alert.plateNumber})` : "";
      const kmSuffix =
        alert.nextServiceKm != null
          ? ` | Target ${alert.nextServiceKm.toLocaleString("id-ID")} km`
          : "";

      events.push({
        id: `srv-${alert.serviceLogId}`,
        date,
        title: `${alert.categoryLabel}: ${alert.assetName}${plateSuffix}`,
        subtitle: `Bengkel: ${alert.workshopName}${kmSuffix}`,
        source: "vehicle_service",
        urgency: resolveUrgency(date, today),
        href: `/aset/${alert.assetId}`,
      });
    }
  }

  for (const asset of db.assets) {
    if (asset.type !== "electronics") continue;
    const brandInfo = asset.brandModel ? ` (${asset.brandModel})` : "";
    const serialInfo = asset.serialNumber ? `SN: ${asset.serialNumber}` : "Elektronik Rumah";

    if (asset.warrantyExpiryDate) {
      const date = asset.warrantyExpiryDate.slice(0, 10);
      events.push({
        id: `war-${asset.id}`,
        date,
        title: `Akhir Garansi: ${asset.name}${brandInfo}`,
        subtitle: serialInfo,
        source: "electronics_warranty",
        urgency: resolveUrgency(date, today),
        href: "/aset",
      });
    }

    if (asset.nextMaintenanceDate) {
      const date = asset.nextMaintenanceDate.slice(0, 10);
      events.push({
        id: `mnt-${asset.id}`,
        date,
        title: `Perawatan Rutin: ${asset.name}${brandInfo}`,
        subtitle: serialInfo,
        source: "electronics_warranty",
        urgency: resolveUrgency(date, today),
        href: "/aset",
      });
    }
  }

  events.sort((a, b) => {
    const cmp = a.date.localeCompare(b.date);
    if (cmp !== 0) return cmp;
    return a.title.localeCompare(b.title);
  });

  return events;
}

function escapeIcsText(value: string): string {
  return value
    .replace(/\\/g, "\\\\")
    .replace(/\r?\n/g, "\\n")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,");
}

function addOneDayCompact(isoDate: string): string {
  const dt = new Date(`${isoDate.slice(0, 10)}T00:00:00Z`);
  dt.setUTCDate(dt.getUTCDate() + 1);
  return dt.toISOString().slice(0, 10).replace(/-/g, "");
}

function formatUtcStamp(date: Date): string {
  return date.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
}

export function generateIcsCalendar(
  events: CalendarEventItem[],
  calendarName = "Kalender ARSIPKU",
  now = new Date()
): string {
  const dtStamp = formatUtcStamp(now);
  const lines: string[] = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//ARSIPKU//Kalender Keluarga//ID",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    `X-WR-CALNAME:${escapeIcsText(calendarName)}`,
  ];

  for (const ev of events) {
    const dtStart = ev.date.slice(0, 10).replace(/-/g, "");
    const dtEnd = addOneDayCompact(ev.date);
    const sourceLabel =
      ev.source === "document_expiry"
        ? "Jatuh Tempo Dokumen"
        : ev.source === "vehicle_service"
          ? "Jadwal Servis Kendaraan"
          : "Garansi & Perawatan Elektronik";

    lines.push("BEGIN:VEVENT");
    lines.push(`UID:${escapeIcsText(ev.id)}@arsipku.local`);
    lines.push(`DTSTAMP:${dtStamp}`);
    lines.push(`DTSTART;VALUE=DATE:${dtStart}`);
    lines.push(`DTEND;VALUE=DATE:${dtEnd}`);
    lines.push(`SUMMARY:${escapeIcsText(ev.title)}`);
    lines.push(`DESCRIPTION:${escapeIcsText(`${sourceLabel} - ${ev.subtitle}`)}`);
    lines.push("END:VEVENT");
  }

  lines.push("END:VCALENDAR");
  return `${lines.join("\r\n")}\r\n`;
}
