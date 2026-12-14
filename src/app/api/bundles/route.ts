import crypto from "crypto";
import { NextRequest } from "next/server";
import { z } from "zod";
import { recordActivity } from "@/lib/audit/activityLog";
import { getActorFromRequest } from "@/lib/auth/session";
import { generateToken, hashSecret } from "@/lib/crypto";
import { canListDocumentMetadata } from "@/lib/db/rls";
import { readDatabase, updateDatabase } from "@/lib/db/store";
import { jsonError, jsonOk } from "@/lib/http";

const createBundleSchema = z.object({
  title: z.string().min(2, "Judul paket berkas minimal 2 karakter"),
  documentIds: z.array(z.string().min(1)).min(1, "Pilih minimal 1 dokumen"),
  watermarkText: z
    .string()
    .min(3, "Teks watermark wajib diisi minimal 3 karakter")
    .max(120),
  password: z.string().optional(),
  expiresInHours: z.number().int().min(1).max(720).default(72),
});

export async function GET(req: NextRequest) {
  const { actor, db: actorDb } = await getActorFromRequest(req);
  if (!actor) return jsonError("Silakan login terlebih dahulu.", 401);

  const db = actorDb ?? (await readDatabase());
  const bundles = db.shareBundles
    .filter((b) => actor.role === "admin" || b.createdBy === actor.id)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .map(({ passwordHash, ...rest }) => ({
      ...rest,
      passwordProtected: Boolean(passwordHash),
      sharePath: `/share/${rest.token}`,
    }));

  return jsonOk({ bundles });
}

export async function POST(req: NextRequest) {
  const { actor } = await getActorFromRequest(req);
  if (!actor) return jsonError("Silakan login terlebih dahulu.", 401);

  const body = await req.json().catch(() => null);
  const parsed = createBundleSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(parsed.error.issues[0]?.message || "Data paket berkas tidak valid", 400);
  }

  const passwordHash = parsed.data.password?.trim()
    ? await hashSecret(parsed.data.password.trim())
    : null;

  const now = new Date();
  const expiresAt = new Date(
    now.getTime() + parsed.data.expiresInHours * 60 * 60 * 1000
  ).toISOString();

  const result = await updateDatabase((state) => {
    for (const docId of parsed.data.documentIds) {
      const doc = state.documents.find((d) => d.id === docId);
      if (!doc) return { error: "Salah satu dokumen tidak ditemukan.", status: 404 as const };
      if (!canListDocumentMetadata(actor, doc)) {
        return { error: "Anda tidak memiliki izin membagikan salah satu dokumen.", status: 403 as const };
      }
      if (doc.isVault && actor.role !== "admin") {
        return { error: "Dokumen Brankas hanya bisa dibagikan oleh Admin.", status: 403 as const };
      }
    }

    const bundle = {
      id: crypto.randomUUID(),
      token: generateToken(16),
      title: parsed.data.title.trim(),
      watermarkText: parsed.data.watermarkText.trim(),
      passwordHash,
      expiresAt,
      revokedAt: null,
      createdBy: actor.id,
      createdAt: now.toISOString(),
      documentIds: Array.from(new Set(parsed.data.documentIds)),
    };
    state.shareBundles.push(bundle);
    recordActivity(state, {
      actor,
      action: "bundle.create",
      targetType: "share_bundle",
      targetId: bundle.id,
      targetLabel: bundle.title,
      detail: `${bundle.documentIds.length} dokumen${passwordHash ? " (ber-password)" : ""}`,
    });
    return { bundle };
  });

  if ("error" in result) {
    return jsonError(result.error || "Gagal membuat paket berkas", result.status);
  }

  const { passwordHash: _hash, ...safeBundle } = result.bundle;
  return jsonOk(
    {
      bundle: {
        ...safeBundle,
        passwordProtected: Boolean(passwordHash),
        sharePath: `/share/${safeBundle.token}`,
      },
    },
    201
  );
}
