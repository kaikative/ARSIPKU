import crypto from "crypto";
import { NextRequest } from "next/server";
import { z } from "zod";
import { getActorFromRequest } from "@/lib/auth/session";
import { generateToken } from "@/lib/crypto";
import { readDatabase, updateDatabase } from "@/lib/db/store";
import { jsonError, jsonOk } from "@/lib/http";

const assetSchema = z.object({
  type: z.enum(["vehicle", "property"]),
  name: z.string().min(2, "Nama aset minimal 2 karakter"),
  plateNumber: z.string().nullable().optional(),
  year: z.number().int().min(1900).max(2100).nullable().optional(),
  address: z.string().nullable().optional(),
  nopPbb: z.string().nullable().optional(),
  notes: z.string().default(""),
});

export async function GET(req: NextRequest) {
  const { actor } = await getActorFromRequest(req);
  if (!actor) return jsonError("Silakan login terlebih dahulu.", 401);

  const db = readDatabase();
  return jsonOk({ assets: db.assets });
}

export async function POST(req: NextRequest) {
  const { actor } = await getActorFromRequest(req);
  if (!actor) return jsonError("Silakan login terlebih dahulu.", 401);

  const body = await req.json().catch(() => null);
  const parsed = assetSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(parsed.error.issues[0]?.message || "Data aset tidak valid", 400);
  }

  const now = new Date().toISOString();
  const asset = updateDatabase((state) => {
    const item = {
      id: crypto.randomUUID(),
      type: parsed.data.type,
      name: parsed.data.name.trim(),
      plateNumber: parsed.data.plateNumber?.trim() || null,
      year: parsed.data.year ?? null,
      address: parsed.data.address?.trim() || null,
      nopPbb: parsed.data.nopPbb?.trim() || null,
      notes: parsed.data.notes.trim(),
      qrToken: parsed.data.type === "vehicle" ? generateToken(16) : null,
      createdBy: actor.id,
      createdAt: now,
      updatedAt: now,
    };
    state.assets.push(item);
    return item;
  });

  return jsonOk({ asset }, 201);
}
