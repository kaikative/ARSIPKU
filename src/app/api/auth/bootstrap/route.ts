import crypto from "crypto";
import { NextRequest } from "next/server";
import { z } from "zod";
import { SESSION_COOKIE_NAME } from "@/lib/constants";
import { hashSecret } from "@/lib/crypto";
import { readDatabase, sanitizeMember, updateDatabase } from "@/lib/db/store";
import { createSessionToken, getSessionCookieOptions } from "@/lib/auth/session";
import { jsonError, jsonOk } from "@/lib/http";

const bootstrapSchema = z.object({
  email: z.string().email("Format email tidak valid"),
  password: z.string().min(8, "Password minimal 8 karakter"),
  fullName: z.string().min(2, "Nama lengkap minimal 2 karakter"),
  relationship: z.string().min(1).default("Kepala Keluarga"),
});

export async function GET() {
  const db = await readDatabase();
  const initialized = db.familyMembers.some((m) => m.hasLogin);
  return jsonOk({ initialized });
}

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null);
  const parsed = bootstrapSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(parsed.error.issues[0]?.message || "Data tidak valid", 400);
  }

  const normalizedEmail = parsed.data.email.trim().toLowerCase();
  const passwordHash = await hashSecret(parsed.data.password);
  const now = new Date().toISOString();

  const result = await updateDatabase((state) => {
    const alreadyInitialized = state.familyMembers.some((m) => m.hasLogin);
    if (alreadyInitialized) {
      return { conflict: true as const };
    }
    const admin = {
      id: crypto.randomUUID(),
      email: normalizedEmail,
      passwordHash,
      fullName: parsed.data.fullName.trim(),
      relationship: parsed.data.relationship.trim(),
      birthDate: null,
      role: "admin" as const,
      hasLogin: true,
      createdAt: now,
      updatedAt: now,
    };
    state.familyMembers.push(admin);
    return { conflict: false as const, admin };
  });

  if (result.conflict) {
    return jsonError(
      "Ruang keluarga sudah diinisialisasi. Gunakan undangan privat dari Admin Keluarga.",
      403
    );
  }

  const res = jsonOk({ member: sanitizeMember(result.admin) }, 201);
  res.cookies.set(
    SESSION_COOKIE_NAME,
    createSessionToken(result.admin.id),
    getSessionCookieOptions()
  );
  return res;
}
