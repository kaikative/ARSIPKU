import { NextRequest } from "next/server";
import { getActorFromRequest } from "@/lib/auth/session";
import { canUpdateDocument } from "@/lib/db/rls";
import { updateDatabase } from "@/lib/db/store";
import { computeNextExpiryDate, getExpiryStatus } from "@/lib/documents/query";
import { jsonError, jsonOk } from "@/lib/http";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { actor } = await getActorFromRequest(req);
  if (!actor) return jsonError("Silakan login terlebih dahulu.", 401);

  const { id } = await context.params;
  const result = await updateDatabase((state) => {
    const doc = state.documents.find((d) => d.id === id);
    if (!doc) return { error: "Dokumen tidak ditemukan.", status: 404 as const };
    if (!canUpdateDocument(actor, doc)) {
      return { error: "Anda tidak memiliki izin memperbarui dokumen ini.", status: 403 as const };
    }

    const cycle = doc.renewalCycle === "none" ? "annual" : doc.renewalCycle;
    const nextExpiry = computeNextExpiryDate(
      doc.expiryDate,
      cycle,
      doc.customRenewalMonths
    );
    doc.expiryDate = nextExpiry;
    doc.updatedAt = new Date().toISOString();
    return { doc };
  });

  if ("error" in result) {
    return jsonError(result.error || "Gagal memperbarui jatuh tempo", result.status);
  }

  return jsonOk({
    document: {
      ...result.doc,
      expiryStatus: getExpiryStatus(result.doc.expiryDate),
    },
  });
}
