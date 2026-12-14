import { NextRequest } from "next/server";
import {
  signPayload,
  verifySecret,
  verifySignedPayload,
  type SignedPayload,
} from "@/lib/crypto";
import { readDatabase } from "@/lib/db/store";
import { jsonError, jsonOk } from "@/lib/http";

interface ShareUnlockPayload extends SignedPayload {
  bundleToken: string;
}

async function validateBundleAvailability(token: string) {
  const db = await readDatabase();
  const bundle = db.shareBundles.find((b) => b.token === token);
  if (!bundle) {
    return { error: "Tautan berbagi tidak ditemukan.", status: 404 as const };
  }
  if (bundle.revokedAt) {
    return { error: "Tautan berbagi ini sudah dicabut oleh pemiliknya.", status: 410 as const };
  }
  if (new Date(bundle.expiresAt).getTime() < Date.now()) {
    return { error: "Tautan berbagi ini sudah kedaluwarsa.", status: 410 as const };
  }
  return { db, bundle };
}

async function buildBundleContent(token: string, accessToken?: string) {
  const db = await readDatabase();
  const bundle = db.shareBundles.find((b) => b.token === token)!;
  const items = bundle.documentIds
    .map((docId) => {
      const doc = db.documents.find((d) => d.id === docId);
      if (!doc) return null;
      const attachments = db.attachments
        .filter((a) => a.documentId === docId)
        .sort((a, b) => a.pageOrder - b.pageOrder)
        .map((att) => ({
          id: att.id,
          fileName: att.fileName,
          mimeType: att.mimeType,
          downloadUrl: accessToken
            ? `/api/share/${token}/file/${att.id}?access=${encodeURIComponent(accessToken)}`
            : `/api/share/${token}/file/${att.id}`,
        }));
      return {
        documentId: doc.id,
        title: doc.title,
        attachments,
      };
    })
    .filter(Boolean);

  return {
    title: bundle.title,
    watermarkText: bundle.watermarkText,
    expiresAt: bundle.expiresAt,
    items,
  };
}

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ token: string }> }
) {
  const { token } = await context.params;
  const check = await validateBundleAvailability(token);
  if ("error" in check) {
    return jsonError(check.error || "Tautan tidak tersedia", check.status);
  }

  const { bundle } = check;
  if (bundle.passwordHash) {
    const accessParam = req.nextUrl.searchParams.get("access");
    const verified = verifySignedPayload<ShareUnlockPayload>(accessParam);
    if (!verified || verified.bundleToken !== token) {
      return jsonOk({
        requiresPassword: true,
        title: bundle.title,
        expiresAt: bundle.expiresAt,
      });
    }
    return jsonOk({
      requiresPassword: false,
      bundle: await buildBundleContent(token, accessParam || undefined),
    });
  }

  return jsonOk({
    requiresPassword: false,
    bundle: await buildBundleContent(token),
  });
}

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ token: string }> }
) {
  const { token } = await context.params;
  const check = await validateBundleAvailability(token);
  if ("error" in check) {
    return jsonError(check.error || "Tautan tidak tersedia", check.status);
  }

  const { bundle } = check;
  const body = await req.json().catch(() => null);
  const password = typeof body?.password === "string" ? body.password : "";

  if (bundle.passwordHash) {
    const valid = await verifySecret(password, bundle.passwordHash);
    if (!valid) {
      return jsonError("Password tautan berbagi salah.", 403);
    }
  }

  const accessToken = signPayload({ bundleToken: token }, 3600);
  return jsonOk({
    requiresPassword: false,
    accessToken,
    bundle: await buildBundleContent(token, accessToken),
  });
}
