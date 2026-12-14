import { NextRequest, NextResponse } from "next/server";
import { getActorFromRequest } from "@/lib/auth/session";
import { buildCalendarEvents } from "@/lib/calendar/events";
import { readDatabase } from "@/lib/db/store";
import { jsonError } from "@/lib/http";

export async function GET(req: NextRequest) {
  const { actor, vaultUnlocked, db: actorDb } = await getActorFromRequest(req);
  if (!actor) return jsonError("Silakan login terlebih dahulu.", 401);

  const sourceParam = req.nextUrl.searchParams.get("source");
  const db = actorDb ?? (await readDatabase());
  let events = buildCalendarEvents({ db, actor, vaultUnlocked });

  if (
    sourceParam === "document_expiry" ||
    sourceParam === "vehicle_service" ||
    sourceParam === "electronics_warranty"
  ) {
    events = events.filter((e) => e.source === sourceParam);
  }

  return NextResponse.json({ events });
}
