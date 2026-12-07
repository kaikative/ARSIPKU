import { NextRequest, NextResponse } from "next/server";
import { getActorFromRequest } from "@/lib/auth/session";
import { canReadDocument } from "@/lib/db/rls";
import { readDatabase } from "@/lib/db/store";
import { readPrivateFile, verifySignedFileToken } from "@/lib/storage/privateFiles";
import { jsonError } from "@/lib/http";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ token: string }> }
) {
  const { token } = await context.params;
  const verified = verifySignedFileToken(token);
  if (!verified) {
    return jsonError("Tautan file privat tidak valid atau sudah kedaluwarsa.", 403);
  }

  const { actor, vaultUnlocked } = await getActorFromRequest(req);
  if (!actor || actor.id !== verified.memberId) {
    return jsonError("Akses file ditolak. Silakan masuk dengan akun yang sesuai.", 403);
  }

  const db = readDatabase();
  const kind = verified.kind || "document";
  const dispositionType = verified.purpose === "download" ? "attachment" : "inline";

  if (kind === "service_receipt") {
    const log = db.vehicleServiceLogs.find((s) => s.id === verified.attachmentId);
    if (!log || !log.receiptStorageKey || !log.receiptMimeType || !log.receiptFileName) {
      return jsonError("Foto nota servis tidak ditemukan.", 404);
    }
    const bytes = readPrivateFile(log.receiptStorageKey);
    if (!bytes) return jsonError("Berkas fisik tidak ditemukan di storage.", 404);
    const safeName = log.receiptFileName.replace(/["\r\n]/g, "_");
    return new NextResponse(new Uint8Array(bytes), {
      status: 200,
      headers: {
        "Content-Type": log.receiptMimeType,
        "Content-Disposition": `${dispositionType}; filename="${safeName}"`,
        "Cache-Control": "private, no-store, max-age=0",
        "X-Content-Type-Options": "nosniff",
      },
    });
  }

  if (kind === "fuel_receipt") {
    const log = db.vehicleFuelLogs.find((f) => f.id === verified.attachmentId);
    if (!log || !log.receiptStorageKey || !log.receiptMimeType || !log.receiptFileName) {
      return jsonError("Foto struk BBM tidak ditemukan.", 404);
    }
    const bytes = readPrivateFile(log.receiptStorageKey);
    if (!bytes) return jsonError("Berkas fisik tidak ditemukan di storage.", 404);
    const safeName = log.receiptFileName.replace(/["\r\n]/g, "_");
    return new NextResponse(new Uint8Array(bytes), {
      status: 200,
      headers: {
        "Content-Type": log.receiptMimeType,
        "Content-Disposition": `${dispositionType}; filename="${safeName}"`,
        "Cache-Control": "private, no-store, max-age=0",
        "X-Content-Type-Options": "nosniff",
      },
    });
  }

  const attachment = db.attachments.find((a) => a.id === verified.attachmentId);
  if (!attachment) return jsonError("Lampiran tidak ditemukan.", 404);

  const doc = db.documents.find((d) => d.id === attachment.documentId);
  if (!doc || !canReadDocument(actor, doc, { vaultUnlocked })) {
    return jsonError("Akses ke berkas ini ditolak oleh kebijakan keamanan.", 403);
  }

  const bytes = readPrivateFile(attachment.storageKey);
  if (!bytes) return jsonError("Berkas fisik tidak ditemukan di storage.", 404);

  const safeName = attachment.fileName.replace(/["\r\n]/g, "_");

  return new NextResponse(new Uint8Array(bytes), {
    status: 200,
    headers: {
      "Content-Type": attachment.mimeType,
      "Content-Disposition": `${dispositionType}; filename="${safeName}"`,
      "Cache-Control": "private, no-store, max-age=0",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
