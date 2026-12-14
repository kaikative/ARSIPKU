import { NextRequest } from "next/server";
import { z } from "zod";
import { getActorFromRequest } from "@/lib/auth/session";
import { canManageCategories } from "@/lib/db/rls";
import { updateDatabase } from "@/lib/db/store";
import { jsonError, jsonOk } from "@/lib/http";

const updateCategorySchema = z.object({
  name: z.string().min(2).max(60).optional(),
  sortOrder: z.number().int().min(0).optional(),
  iconKey: z.string().min(1).optional(),
});

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { actor } = await getActorFromRequest(req);
  if (!actor) return jsonError("Silakan login terlebih dahulu.", 401);
  if (!canManageCategories(actor)) {
    return jsonError("Hanya Admin Keluarga yang dapat mengubah kategori.", 403);
  }

  const { id } = await context.params;
  const body = await req.json().catch(() => null);
  const parsed = updateCategorySchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(parsed.error.issues[0]?.message || "Data kategori tidak valid", 400);
  }

  const updated = await updateDatabase((state) => {
    const category = state.categories.find((c) => c.id === id);
    if (!category) return null;
    if (parsed.data.name !== undefined) category.name = parsed.data.name.trim();
    if (parsed.data.sortOrder !== undefined) category.sortOrder = parsed.data.sortOrder;
    if (parsed.data.iconKey !== undefined) category.iconKey = parsed.data.iconKey;
    return category;
  });

  if (!updated) return jsonError("Kategori tidak ditemukan.", 404);
  return jsonOk({ category: updated });
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { actor } = await getActorFromRequest(req);
  if (!actor) return jsonError("Silakan login terlebih dahulu.", 401);
  if (!canManageCategories(actor)) {
    return jsonError("Hanya Admin Keluarga yang dapat menghapus kategori.", 403);
  }

  const { id } = await context.params;

  const result = await updateDatabase((state) => {
    const idx = state.categories.findIndex((c) => c.id === id);
    if (idx === -1) return { error: "Kategori tidak ditemukan.", status: 404 as const };
    const cat = state.categories[idx];
    if (cat.isDefault) {
      return { error: "8 kategori bawaan tidak dapat dihapus.", status: 400 as const };
    }
    const inUse = state.documents.some((d) => d.categoryId === id);
    if (inUse) {
      return {
        error: "Kategori masih digunakan oleh dokumen. Pindahkan dokumennya terlebih dahulu.",
        status: 409 as const,
      };
    }
    state.categories.splice(idx, 1);
    return { ok: true as const };
  });

  if ("error" in result) {
    return jsonError(result.error || "Gagal menghapus kategori", result.status);
  }
  return jsonOk({ ok: true });
}
