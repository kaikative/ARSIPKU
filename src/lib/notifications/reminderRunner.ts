import crypto from "crypto";
import { DEFAULT_REMINDER_OFFSETS } from "@/lib/constants";
import { readDatabase, updateDatabase } from "@/lib/db/store";
import { diffCalendarDays } from "@/lib/documents/query";
import {
  defaultNotificationTransport,
  formatReminderText,
  type NotificationTransport,
} from "@/lib/notifications/dispatcher";
import { VEHICLE_SERVICE_CATEGORY_LABELS } from "@/lib/vehicles/logbook";

export interface ReminderRunSummary {
  checkedDocuments: number;
  checkedVehicleServices: number;
  sentCount: number;
  skippedDuplicateCount: number;
  channelsUsed: Array<"email" | "telegram">;
}

interface ReminderTarget {
  targetId: string;
  targetDate: string;
  offsetDays: number;
  subject: string;
  text: string;
}

export async function runDueReminders(
  referenceDate = new Date(),
  transport: NotificationTransport = defaultNotificationTransport
): Promise<ReminderRunSummary> {
  const db = await readDatabase();
  const settings = db.notificationSettings;
  const memberNameById = new Map(db.familyMembers.map((m) => [m.id, m.fullName]));
  const assetById = new Map(db.assets.map((a) => [a.id, a]));
  const todayIso = referenceDate.toISOString().slice(0, 10);

  const emailActive =
    settings.emailEnabled && settings.emailRecipients.length > 0;
  const telegramActive =
    settings.telegramEnabled && Boolean(settings.telegramChatId.trim());

  let checkedDocuments = 0;
  let checkedVehicleServices = 0;
  let sentCount = 0;
  let skippedDuplicateCount = 0;
  const channelsUsedSet = new Set<"email" | "telegram">();

  const targets: ReminderTarget[] = [];

  for (const doc of db.documents) {
    if (!doc.expiryDate) continue;
    checkedDocuments++;
    const daysRemaining = diffCalendarDays(doc.expiryDate, referenceDate);
    if (!doc.reminderOffsets.includes(daysRemaining)) continue;

    const ownerName = memberNameById.get(doc.ownerId) || "Keluarga";
    const { subject, text } = formatReminderText({
      documentId: doc.id,
      title: doc.title,
      expiryDate: doc.expiryDate,
      offsetDays: daysRemaining,
      physicalLocation: doc.physicalLocation,
      ownerName,
    });
    targets.push({
      targetId: doc.id,
      targetDate: doc.expiryDate,
      offsetDays: daysRemaining,
      subject,
      text,
    });
  }

  for (const log of db.vehicleServiceLogs) {
    if (!log.nextServiceDate) continue;
    checkedVehicleServices++;
    const daysRemaining = diffCalendarDays(log.nextServiceDate, referenceDate);
    if (!DEFAULT_REMINDER_OFFSETS.includes(daysRemaining)) continue;

    const vehicle = assetById.get(log.assetId);
    const vehicleLabel = vehicle
      ? `${vehicle.name}${vehicle.plateNumber ? ` (${vehicle.plateNumber})` : ""}`
      : "Kendaraan Keluarga";
    const categoryLabel = VEHICLE_SERVICE_CATEGORY_LABELS[log.category];
    const urgency =
      daysRemaining === 1
        ? "BESOK JATUH TEMPO (H-1)"
        : `Pengingat H-${daysRemaining}`;
    const subject = `[ARSIPKU] ${urgency}: ${categoryLabel} ${vehicleLabel}`;
    const text = [
      `${urgency} untuk perawatan kendaraan:`,
      `- Kendaraan: ${vehicleLabel}`,
      `- Jenis: ${categoryLabel}`,
      `- Tanggal Target: ${log.nextServiceDate}`,
      `- Target KM: ${log.nextServiceKm != null ? `${log.nextServiceKm.toLocaleString("id-ID")} km` : "Tidak ditentukan"}`,
      `- Bengkel Sebelumnya: ${log.workshopName}`,
    ].join("\n");

    targets.push({
      targetId: `service:${log.id}`,
      targetDate: log.nextServiceDate,
      offsetDays: daysRemaining,
      subject,
      text,
    });
  }

  async function dispatchForChannel(
    target: ReminderTarget,
    channel: "email" | "telegram"
  ) {
    const alreadySent = db.reminderLogs.some(
      (log) =>
        log.documentId === target.targetId &&
        log.expiryDate === target.targetDate &&
        log.offsetDays === target.offsetDays &&
        log.channel === channel
    );
    if (alreadySent) {
      skippedDuplicateCount++;
      return;
    }

    if (channel === "email") {
      await transport.sendEmail({
        recipients: settings.emailRecipients,
        subject: target.subject,
        bodyText: target.text,
      });
    } else {
      await transport.sendTelegram({
        chatId: settings.telegramChatId,
        text: target.text,
      });
    }

    await updateDatabase((state) => {
      state.reminderLogs.push({
        id: crypto.randomUUID(),
        documentId: target.targetId,
        expiryDate: target.targetDate,
        offsetDays: target.offsetDays,
        sentDate: todayIso,
        channel,
        createdAt: new Date().toISOString(),
      });
    });
    sentCount++;
    channelsUsedSet.add(channel);
  }

  for (const target of targets) {
    if (emailActive) await dispatchForChannel(target, "email");
    if (telegramActive) await dispatchForChannel(target, "telegram");
  }

  return {
    checkedDocuments,
    checkedVehicleServices,
    sentCount,
    skippedDuplicateCount,
    channelsUsed: Array.from(channelsUsedSet),
  };
}
