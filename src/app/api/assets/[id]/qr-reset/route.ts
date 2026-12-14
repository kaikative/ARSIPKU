import { NextRequest } from "next/server";
import { getActorFromRequest } from "@/lib/auth/session";
import { generateToken } from "@/lib/crypto";
import { updateDatabase } from "@/lib/db/store";
import { jsonError, jsonOk } from "@/lib/http";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { actor } = await getActorFromRequest(req);
  if (!actor) return jsonError("Silakan login terlebih dahulu.", 401);
  if (actor.role !== "admin") {
    return jsonError("Hanya Admin Keluarga yang dapat me-reset QR Code kendaraan.", 403);
  }

  const { id } = await context.params;
  const result = await updateDatabase((state) => {
    const asset = state.assets.find((a) => a.id === id);
    if (!asset) return { error: "Aset tidak ditemukan.", status: 404 as const };
    if (asset.type !== "vehicle") {
      return { error: "QR Code hanya tersedia untuk aset Kendaraan.", status: 400 as const };
    }
    asset.qrToken = generateToken(16);
    asset.updatedAt = new Date().toISOString();
    return { qrToken: asset.qrToken };
  });

  if ("error" in result) {
    return jsonError(result.error || "Gagal me-reset QR Code", result.status);
  }
  return jsonOk({ qrToken: result.qrToken });
}
