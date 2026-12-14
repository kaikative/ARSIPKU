import { NextRequest } from "next/server";
import { getActorFromRequest } from "@/lib/auth/session";
import { readDatabase } from "@/lib/db/store";
import { jsonError, jsonOk } from "@/lib/http";

export async function GET(req: NextRequest) {
  const { actor, db: actorDb } = await getActorFromRequest(req);
  if (!actor) return jsonError("Silakan login terlebih dahulu.", 401);
  if (actor.role !== "admin") {
    return jsonError("Hanya Admin Keluarga yang dapat melihat riwayat aktivitas.", 403);
  }

  const prefix = req.nextUrl.searchParams.get("prefix")?.trim() || "";
  const limitRaw = Number(req.nextUrl.searchParams.get("limit") || "50");
  const limit = Number.isFinite(limitRaw)
    ? Math.max(1, Math.min(200, Math.floor(limitRaw)))
    : 50;

  const db = actorDb ?? (await readDatabase());
  const filtered = prefix
    ? db.activityLogs.filter((entry) => entry.action.startsWith(prefix))
    : db.activityLogs;

  return jsonOk({ logs: filtered.slice(0, limit) });
}
