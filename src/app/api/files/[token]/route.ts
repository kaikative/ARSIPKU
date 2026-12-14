import { NextRequest, NextResponse } from "next/server";
import { getActorFromRequest } from "@/lib/auth/session";
import { canReadDocument } from "@/lib/db/rls";
import { readDatabase } from "@/lib/db/store";
import { readPrivateFile, verifySignedFileToken } from "@/lib/storage/privateFiles";
import { jsonError } from "@/lib/http";

function buildFileResponse(
  bytes: Buffer,
  mimeType: string,
  fileName: string,
  dispositionType: "inline" | "attachment",
  asBase64Json: boolean
) {
  if (asBase64Json) {
    return NextResponse.json(
      {
        mimeType,
        fileName,
        data: bytes.toString("base64"),
      },
      {
        status: 200,
        headers: {
          "Cache-Control": "private, no-store, max-age=0",
          "X-Content-Type-Options": "nosniff",
        },
      }
    );
  }

  const safeName = fileName.replace(/["\r\n]/g, "_");
  return new NextResponse(new Uint8Array(bytes), {
    status: 200,
    headers: {
      "Content-Type": mimeType,
      "Content-Disposition": `${dispositionType}; filename="${safeName}"`,
      "Cache-Control": "private, no-store, max-age=0",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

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

  const db = await readDatabase();
  const kind = verified.kind || "document";
  const dispositionType = verified.purpose === "download" ? "attachment" : "inline";
  const asBase64Json = req.nextUrl.searchParams.get("encoding") === "base64";

  if (kind === "service_receipt") {
    const log = db.vehicleServiceLogs.find((s) => s.id === verified.attachmentId);
    if (!log || !log.receiptStorageKey || !log.receiptMimeType || !log.receiptFileName) {
      return jsonError("Foto nota servis tidak ditemukan.", 404);
    }
    const bytes = await readPrivateFile(log.receiptStorageKey);
    if (!bytes) return jsonError("Berkas fisik tidak ditemukan di storage.", 404);
    return buildFileResponse(
      bytes,
      log.receiptMimeType,
      log.receiptFileName,
      dispositionType,
      asBase64Json
    );
  }

  if (kind === "fuel_receipt") {
    const log = db.vehicleFuelLogs.find((f) => f.id === verified.attachmentId);
    if (!log || !log.receiptStorageKey || !log.receiptMimeType || !log.receiptFileName) {
      return jsonError("Foto struk BBM tidak ditemukan.", 404);
    }
    const bytes = await readPrivateFile(log.receiptStorageKey);
    if (!bytes) return jsonError("Berkas fisik tidak ditemukan di storage.", 404);
    return buildFileResponse(
      bytes,
      log.receiptMimeType,
      log.receiptFileName,
      dispositionType,
      asBase64Json
    );
  }

  if (kind === "asset_photo") {
    const asset = db.assets.find((a) => a.id === verified.attachmentId);
    if (!asset || !asset.photoStorageKey || !asset.photoMimeType || !asset.photoFileName) {
      return jsonError("Foto aset tidak ditemukan.", 404);
    }
    const bytes = await readPrivateFile(asset.photoStorageKey);
    if (!bytes) return jsonError("Berkas fisik foto aset tidak ditemukan di storage.", 404);
    return buildFileResponse(
      bytes,
      asset.photoMimeType,
      asset.photoFileName,
      dispositionType,
      asBase64Json
    );
  }

  const attachment = db.attachments.find((a) => a.id === verified.attachmentId);
  if (!attachment) return jsonError("Lampiran tidak ditemukan.", 404);

  const doc = db.documents.find((d) => d.id === attachment.documentId);
  if (!doc || !canReadDocument(actor, doc, { vaultUnlocked })) {
    return jsonError("Akses ke berkas ini ditolak oleh kebijakan keamanan.", 403);
  }

  const bytes = await readPrivateFile(attachment.storageKey);
  if (!bytes) return jsonError("Berkas fisik tidak ditemukan di storage.", 404);

  return buildFileResponse(
    bytes,
    attachment.mimeType,
    attachment.fileName,
    dispositionType,
    asBase64Json
  );
}
