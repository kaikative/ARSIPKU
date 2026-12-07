import crypto from "crypto";
import { readDatabase, updateDatabase } from "@/lib/db/store";
import { diffCalendarDays } from "@/lib/documents/query";
import {
  defaultNotificationTransport,
  formatReminderText,
  type NotificationTransport,
} from "@/lib/notifications/dispatcher";

export interface ReminderRunSummary {
  checkedDocuments: number;
  sentCount: number;
  skippedDuplicateCount: number;
  channelsUsed: Array<"email" | "telegram">;
}

export async function runDueReminders(
  referenceDate = new Date(),
  transport: NotificationTransport = defaultNotificationTransport
): Promise<ReminderRunSummary> {
  const db = readDatabase();
  const settings = db.notificationSettings;
  const memberNameById = new Map(db.familyMembers.map((m) => [m.id, m.fullName]));
  const todayIso = referenceDate.toISOString().slice(0, 10);

  const emailActive =
    settings.emailEnabled && settings.emailRecipients.length > 0;
  const telegramActive =
    settings.telegramEnabled && Boolean(settings.telegramChatId.trim());

  let checkedDocuments = 0;
  let sentCount = 0;
  let skippedDuplicateCount = 0;
  const channelsUsedSet = new Set<"email" | "telegram">();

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

    if (emailActive) {
      const alreadySent = db.reminderLogs.some(
        (log) =>
          log.documentId === doc.id &&
          log.expiryDate === doc.expiryDate &&
          log.offsetDays === daysRemaining &&
          log.channel === "email"
      );
      if (alreadySent) {
        skippedDuplicateCount++;
      } else {
        await transport.sendEmail({
          recipients: settings.emailRecipients,
          subject,
          bodyText: text,
        });
        updateDatabase((state) => {
          state.reminderLogs.push({
            id: crypto.randomUUID(),
            documentId: doc.id,
            expiryDate: doc.expiryDate!,
            offsetDays: daysRemaining,
            sentDate: todayIso,
            channel: "email",
            createdAt: new Date().toISOString(),
          });
        });
        sentCount++;
        channelsUsedSet.add("email");
      }
    }

    if (telegramActive) {
      const alreadySent = db.reminderLogs.some(
        (log) =>
          log.documentId === doc.id &&
          log.expiryDate === doc.expiryDate &&
          log.offsetDays === daysRemaining &&
          log.channel === "telegram"
      );
      if (alreadySent) {
        skippedDuplicateCount++;
      } else {
        await transport.sendTelegram({
          chatId: settings.telegramChatId,
          text,
        });
        updateDatabase((state) => {
          state.reminderLogs.push({
            id: crypto.randomUUID(),
            documentId: doc.id,
            expiryDate: doc.expiryDate!,
            offsetDays: daysRemaining,
            sentDate: todayIso,
            channel: "telegram",
            createdAt: new Date().toISOString(),
          });
        });
        sentCount++;
        channelsUsedSet.add("telegram");
      }
    }
  }

  return {
    checkedDocuments,
    sentCount,
    skippedDuplicateCount,
    channelsUsed: Array.from(channelsUsedSet),
  };
}
