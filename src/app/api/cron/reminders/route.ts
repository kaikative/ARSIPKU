import { NextRequest } from "next/server";
import { runDueReminders } from "@/lib/notifications/reminderRunner";
import { jsonError, jsonOk } from "@/lib/http";

export async function GET(req: NextRequest) {
  const expectedSecret = process.env.CRON_SECRET || "arsipku-dev-cron-secret";
  const authHeader = req.headers.get("authorization");
  if (authHeader !== `Bearer ${expectedSecret}`) {
    return jsonError("Unauthorized cron request.", 401);
  }

  const dateParam = req.nextUrl.searchParams.get("date");
  const referenceDate = dateParam ? new Date(`${dateParam}T00:00:00Z`) : new Date();
  if (Number.isNaN(referenceDate.getTime())) {
    return jsonError("Format parameter tanggal tidak valid.", 400);
  }

  const summary = await runDueReminders(referenceDate);
  return jsonOk({ ok: true, summary });
}
