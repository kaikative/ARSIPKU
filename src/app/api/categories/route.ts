import crypto from "crypto";
import { NextRequest } from "next/server";
import { z } from "zod";
import { getActorFromRequest } from "@/lib/auth/session";
import { canManageCategories } from "@/lib/db/rls";
import { readDatabase, updateDatabase } from "@/lib/db/store";
import { jsonError, jsonOk } from "@/lib/http";

const createCategorySchema = z.object({
  name: z.string().min(2, "Nama kategori minimal 2 karakter").max(60),
  iconKey: z.string().min(1).default("folder"),
  sortOrder: z.number().int().min(0).optional(),
});

function slugify(input: string): string {
  return input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

export async function GET(req: NextRequest) {
  const { actor, db: actorDb } = await getActorFromRequest(req);
  if (!actor) return jsonError("Silakan login terlebih dahulu.", 401);

  const db = actorDb ?? (await readDatabase());
  const categories = [...db.categories].sort((a, b) => a.sortOrder - b.sortOrder);
  return jsonOk({ categories });
}

export async function POST(req: NextRequest) {
  const { actor } = await getActorFromRequest(req);
  if (!actor) return jsonError("Silakan login terlebih dahulu.", 401);
  if (!canManageCategories(actor)) {
    return jsonError("Hanya Admin Keluarga yang dapat menambah kategori.", 403);
  }

  const body = await req.json().catch(() => null);
  const parsed = createCategorySchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(parsed.error.issues[0]?.message || "Data kategori tidak valid", 400);
  }

  const baseSlug = slugify(parsed.data.name) || "kategori";

  const created = await updateDatabase((state) => {
    const maxOrder = state.categories.reduce(
      (max, c) => (c.sortOrder > max ? c.sortOrder : max),
      0
    );
    const slug = state.categories.some((c) => c.slug === baseSlug)
      ? `${baseSlug}-${crypto.randomUUID().slice(0, 6)}`
      : baseSlug;

    const category = {
      id: crypto.randomUUID(),
      slug,
      name: parsed.data.name.trim(),
      iconKey: parsed.data.iconKey,
      sortOrder: parsed.data.sortOrder ?? maxOrder + 1,
      isDefault: false,
      createdAt: new Date().toISOString(),
    };
    state.categories.push(category);
    return category;
  });

  return jsonOk({ category: created }, 201);
}
