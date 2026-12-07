export interface ReminderMessage {
  documentId: string;
  title: string;
  expiryDate: string;
  offsetDays: number;
  physicalLocation: string;
  ownerName: string;
}

export interface NotificationTransport {
  sendEmail(params: {
    recipients: string[];
    subject: string;
    bodyText: string;
  }): Promise<void>;
  sendTelegram(params: { chatId: string; text: string }): Promise<void>;
}

/** Adapter pengiriman Email (Resend) & Telegram Bot di tepi sistem (Notification Dispatcher Seam). */
export const defaultNotificationTransport: NotificationTransport = {
  async sendEmail({ recipients, subject, bodyText }) {
    const apiKey = process.env.RESEND_API_KEY;
    if (!apiKey || recipients.length === 0) return;

    const from = process.env.RESEND_FROM_EMAIL || "ARSIPKU <noreply@example.com>";
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: recipients,
        subject,
        text: bodyText,
      }),
    });
    if (!res.ok) {
      throw new Error(`Email dispatch failed (${res.status})`);
    }
  },

  async sendTelegram({ chatId, text }) {
    const token = process.env.TELEGRAM_BOT_TOKEN;
    if (!token || !chatId) return;

    const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chat_id: chatId,
        text,
      }),
    });
    if (!res.ok) {
      throw new Error(`Telegram dispatch failed (${res.status})`);
    }
  },
};

export function formatReminderText(msg: ReminderMessage): {
  subject: string;
  text: string;
} {
  const urgency =
    msg.offsetDays === 1
      ? "BESOK JATUH TEMPO (H-1)"
      : `Pengingat H-${msg.offsetDays}`;
  const subject = `[ARSIPKU] ${urgency}: ${msg.title}`;
  const lines = [
    `${urgency} untuk dokumen keluarga:`,
    `- Dokumen: ${msg.title}`,
    `- Pemilik: ${msg.ownerName}`,
    `- Jatuh Tempo: ${msg.expiryDate}`,
    `- Lokasi Fisik: ${msg.physicalLocation || "Belum dicatat"}`,
  ];
  return { subject, text: lines.join("\n") };
}
