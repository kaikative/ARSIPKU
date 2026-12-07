import { NextRequest } from "next/server";
import { getActorFromRequest } from "@/lib/auth/session";
import { runOptInReceiptExtraction } from "@/lib/ai/vision";
import { jsonError, jsonOk } from "@/lib/http";

export async function POST(req: NextRequest) {
  const { actor } = await getActorFromRequest(req);
  if (!actor) return jsonError("Silakan login terlebih dahulu.", 401);

  const formData = await req.formData().catch(() => null);
  const file = formData?.get("file");
  const kind = formData?.get("kind") === "fuel" ? "fuel" : "service";

  if (!(file instanceof File)) {
    return jsonError("Unggah foto nota atau struk terlebih dahulu.", 400);
  }

  try {
    const buffer = Buffer.from(await file.arrayBuffer());
    const draft = await runOptInReceiptExtraction(
      kind,
      buffer,
      file.type || "image/jpeg"
    );
    return jsonOk({ draft });
  } catch (e) {
    const message =
      e instanceof Error
        ? e.message
        : "Gagal membaca nota dengan AI. Silakan isi data secara manual.";
    return jsonError(message, 503);
  }
}
