import { NextRequest } from "next/server";
import { recordActivity } from "@/lib/audit/activityLog";
import { getActorFromRequest } from "@/lib/auth/session";
import { updateDatabase } from "@/lib/db/store";
import { jsonError, jsonOk } from "@/lib/http";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { actor } = await getActorFromRequest(req);
  if (!actor) return jsonError("Silakan login terlebih dahulu.", 401);

  const { id } = await context.params;
  const result = await updateDatabase((state) => {
    const bundle = state.shareBundles.find((b) => b.id === id);
    if (!bundle) return { error: "Paket berkas tidak ditemukan.", status: 404 as const };
    if (actor.role !== "admin" && bundle.createdBy !== actor.id) {
      return { error: "Anda tidak memiliki izin mencabut tautan ini.", status: 403 as const };
    }
    bundle.revokedAt = new Date().toISOString();
    recordActivity(state, {
      actor,
      action: "bundle.revoke",
      targetType: "share_bundle",
      targetId: bundle.id,
      targetLabel: bundle.title,
      detail: "Tautan berbagi dicabut",
    });
    return { bundle };
  });

  if ("error" in result) {
    return jsonError(result.error || "Gagal mencabut tautan", result.status);
  }
  return jsonOk({ ok: true, revokedAt: result.bundle.revokedAt });
}
