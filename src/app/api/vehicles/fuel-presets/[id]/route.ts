import { NextRequest } from "next/server";
import { z } from "zod";
import { getActorFromRequest } from "@/lib/auth/session";
import { updateDatabase } from "@/lib/db/store";
import { jsonError, jsonOk } from "@/lib/http";
import { sortFuelPricePresets } from "@/lib/vehicles/logbook";

const updatePresetSchema = z
  .object({
    name: z.string().trim().min(2, "Nama jenis BBM minimal 2 karakter").max(40).optional(),
    pricePerLiter: z
      .number()
      .int("Harga per liter harus berupa angka bulat rupiah")
      .min(100, "Harga per liter minimal Rp 100")
      .max(1000000, "Harga per liter maksimal Rp 1.000.000")
      .optional(),
  })
  .refine((data) => data.name !== undefined || data.pricePerLiter !== undefined, {
    message: "Tidak ada perubahan yang dikirim.",
  });

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { actor } = await getActorFromRequest(req);
  if (!actor) return jsonError("Silakan login terlebih dahulu.", 401);

  const { id } = await context.params;
  const body = await req.json().catch(() => null);
  const parsed = updatePresetSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(parsed.error.issues[0]?.message || "Data BBM tidak valid.", 400);
  }

  const now = new Date().toISOString();
  const result = await updateDatabase((state) => {
    const list = state.fuelPricePresets || [];
    const target = list.find((p) => p.id === id);
    if (!target) {
      return { error: "Jenis BBM tidak ditemukan.", status: 404 as const };
    }

    if (parsed.data.name !== undefined) {
      const nextName = parsed.data.name.trim();
      const dup = list.some(
        (p) => p.id !== id && p.name.trim().toLowerCase() === nextName.toLowerCase()
      );
      if (dup) {
        return {
          error: `Jenis BBM "${nextName}" sudah ada di daftar.`,
          status: 409 as const,
        };
      }
      target.name = nextName;
    }

    if (parsed.data.pricePerLiter !== undefined) {
      target.pricePerLiter = parsed.data.pricePerLiter;
    }
    target.updatedAt = now;

    return {
      preset: target,
      presets: sortFuelPricePresets(list),
    };
  });

  if ("error" in result) {
    return jsonError(result.error || "Gagal memperbarui harga BBM.", result.status);
  }

  return jsonOk(result);
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { actor } = await getActorFromRequest(req);
  if (!actor) return jsonError("Silakan login terlebih dahulu.", 401);

  const { id } = await context.params;
  const result = await updateDatabase((state) => {
    const list = state.fuelPricePresets || [];
    const idx = list.findIndex((p) => p.id === id);
    if (idx === -1) {
      return { error: "Jenis BBM tidak ditemukan.", status: 404 as const };
    }
    if (list.length <= 1) {
      return {
        error: "Minimal harus ada 1 pilihan jenis BBM.",
        status: 400 as const,
      };
    }

    list.splice(idx, 1);
    state.fuelPricePresets = list;
    return {
      deleted: true,
      presets: sortFuelPricePresets(list),
    };
  });

  if ("error" in result) {
    return jsonError(result.error || "Gagal menghapus jenis BBM.", result.status);
  }

  return jsonOk(result);
}
