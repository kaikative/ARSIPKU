import { NextRequest } from "next/server";
import { z } from "zod";
import { getActorFromRequest } from "@/lib/auth/session";
import { readDatabase, updateDatabase } from "@/lib/db/store";
import { jsonError, jsonOk } from "@/lib/http";

const settingsSchema = z.object({
  emailEnabled: z.boolean(),
  emailRecipients: z.array(z.string().email("Format email penerima tidak valid")),
  telegramEnabled: z.boolean(),
  telegramChatId: z.string(),
});

export async function GET(req: NextRequest) {
  const { actor } = await getActorFromRequest(req);
  if (!actor) return jsonError("Silakan login terlebih dahulu.", 401);
  if (actor.role !== "admin") {
    return jsonError("Hanya Admin Keluarga yang dapat mengakses pengaturan notifikasi.", 403);
  }

  const db = await readDatabase();
  return jsonOk({ settings: db.notificationSettings });
}

export async function PUT(req: NextRequest) {
  const { actor } = await getActorFromRequest(req);
  if (!actor) return jsonError("Silakan login terlebih dahulu.", 401);
  if (actor.role !== "admin") {
    return jsonError("Hanya Admin Keluarga yang dapat mengubah pengaturan notifikasi.", 403);
  }

  const body = await req.json().catch(() => null);
  const parsed = settingsSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(parsed.error.issues[0]?.message || "Pengaturan tidak valid", 400);
  }

  const updated = await updateDatabase((state) => {
    state.notificationSettings = {
      emailEnabled: parsed.data.emailEnabled,
      emailRecipients: parsed.data.emailRecipients.map((e) => e.trim().toLowerCase()),
      telegramEnabled: parsed.data.telegramEnabled,
      telegramChatId: parsed.data.telegramChatId.trim(),
      updatedAt: new Date().toISOString(),
    };
    return state.notificationSettings;
  });

  return jsonOk({ settings: updated });
}
