import { NextRequest } from "next/server";
import { z } from "zod";
import { getActorFromRequest } from "@/lib/auth/session";
import { readDatabase, updateDatabase } from "@/lib/db/store";
import { jsonError, jsonOk } from "@/lib/http";
import { addUniqueFuelStation } from "@/lib/vehicles/logbook";

const createStationSchema = z.object({
  name: z.string().trim().min(2, "Nama SPBU minimal 2 karakter").max(80),
});

export async function GET(req: NextRequest) {
  const { actor, db: actorDb } = await getActorFromRequest(req);
  if (!actor) return jsonError("Silakan login terlebih dahulu.", 401);

  const db = actorDb ?? (await readDatabase());
  const stations = addUniqueFuelStation(db.fuelStations, "");
  return jsonOk({ stations });
}

export async function POST(req: NextRequest) {
  const { actor } = await getActorFromRequest(req);
  if (!actor) return jsonError("Silakan login terlebih dahulu.", 401);

  const body = await req.json().catch(() => null);
  const parsed = createStationSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(parsed.error.issues[0]?.message || "Nama SPBU tidak valid.", 400);
  }

  const cleanName = parsed.data.name.trim();
  if (cleanName.toLowerCase() === "spbu") {
    return jsonError('Nama SPBU umum ("SPBU") sudah menjadi nilai bawaan.', 400);
  }

  const stations = await updateDatabase((state) => {
    const next = addUniqueFuelStation(state.fuelStations, cleanName);
    state.fuelStations = next;
    return next;
  });

  const saved = stations.find((s) => s.toLowerCase() === cleanName.toLowerCase()) || cleanName;
  return jsonOk({ station: saved, stations }, 201);
}
