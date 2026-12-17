import crypto from "crypto";
import { NextRequest } from "next/server";
import { z } from "zod";
import { getActorFromRequest } from "@/lib/auth/session";
import { readDatabase, updateDatabase } from "@/lib/db/store";
import { jsonError, jsonOk } from "@/lib/http";
import { sortFuelPricePresets } from "@/lib/vehicles/logbook";

const createPresetSchema = z.object({
  name: z.string().trim().min(2, "Nama jenis BBM minimal 2 karakter").max(40),
  pricePerLiter: z
    .number()
    .int("Harga per liter harus berupa angka bulat rupiah")
    .min(100, "Harga per liter minimal Rp 100")
    .max(1000000, "Harga per liter maksimal Rp 1.000.000"),
});

export async function GET(req: NextRequest) {
  const { actor, db: actorDb } = await getActorFromRequest(req);
  if (!actor) return jsonError("Silakan login terlebih dahulu.", 401);

  const db = actorDb ?? (await readDatabase());
  return jsonOk({ presets: sortFuelPricePresets(db.fuelPricePresets) });
}

export async function POST(req: NextRequest) {
  const { actor } = await getActorFromRequest(req);
  if (!actor) return jsonError("Silakan login terlebih dahulu.", 401);

  const body = await req.json().catch(() => null);
  const parsed = createPresetSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(parsed.error.issues[0]?.message || "Data BBM tidak valid.", 400);
  }

  const now = new Date().toISOString();
  const normalizedName = parsed.data.name.trim();

  const result = await updateDatabase((state) => {
    const current = state.fuelPricePresets || [];
    const duplicate = current.some(
      (p) => p.name.trim().toLowerCase() === normalizedName.toLowerCase()
    );
    if (duplicate) {
      return {
        error: `Jenis BBM "${normalizedName}" sudah ada di daftar.`,
        status: 409 as const,
      };
    }

    const maxSort = current.reduce((max, p) => Math.max(max, p.sortOrder), 0);
    const preset = {
      id: crypto.randomUUID(),
      name: normalizedName,
      pricePerLiter: parsed.data.pricePerLiter,
      sortOrder: maxSort + 1,
      createdAt: now,
      updatedAt: now,
    };

    state.fuelPricePresets = [...current, preset];
    return {
      preset,
      presets: sortFuelPricePresets(state.fuelPricePresets),
    };
  });

  if ("error" in result) {
    return jsonError(result.error || "Gagal menambah jenis BBM.", result.status);
  }

  return jsonOk(result, 201);
}
