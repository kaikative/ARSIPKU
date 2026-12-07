export interface ExtractedDocumentDraft {
  title: string;
  documentNumber: string;
  ownerName: string;
  issueDate: string | null;
  expiryDate: string | null;
  categorySlug: string | null;
}

export interface AiVisionProvider {
  extractDocumentMetadata(params: {
    fileBytes: Buffer;
    mimeType: string;
  }): Promise<ExtractedDocumentDraft>;
}

const EXTRACTION_PROMPT = `Anda adalah asisten arsip dokumen rumah tangga Indonesia.
Ekstrak informasi berikut dari dokumen (KTP, KK, STNK, BPKB, SIM, Paspor, SHM, PBB, Ijazah, Polis Asuransi, dll) dalam format JSON murni tanpa markdown:
{
  "title": "Nama singkat dokumen, misal: KTP Budi Santoso / STNK Avanza",
  "documentNumber": "Nomor dokumen utama (NIK / No STNK / No SIM / SHM) atau string kosong",
  "ownerName": "Nama pemilik yang tertera atau string kosong",
  "issueDate": "YYYY-MM-DD atau null",
  "expiryDate": "YYYY-MM-DD atau null",
  "categorySlug": "salah satu dari: identitas-kependudukan | kendaraan | properti-hunian | pendidikan | pekerjaan-usaha | keuangan-asuransi | kesehatan | rumah-tangga-lainnya | null"
}`;

/** Adapter tipis ke Gemini Vision API (AI Vision Seam). Tidak pernah mencatat PII/base64 ke log. */
export const geminiVisionProvider: AiVisionProvider = {
  async extractDocumentMetadata({ fileBytes, mimeType }) {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      throw new Error(
        "GEMINI_API_KEY belum dikonfigurasi. Lanjutkan pengisian metadata secara manual."
      );
    }

    const base64Data = fileBytes.toString("base64");
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(
        apiKey
      )}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [
            {
              parts: [
                { text: EXTRACTION_PROMPT },
                {
                  inline_data: {
                    mime_type: mimeType,
                    data: base64Data,
                  },
                },
              ],
            },
          ],
          generationConfig: {
            responseMimeType: "application/json",
            temperature: 0.1,
          },
        }),
      }
    );

    if (!res.ok) {
      throw new Error(`Layanan AI Vision mengembalikan status ${res.status}.`);
    }

    const payload = (await res.json()) as {
      candidates?: Array<{
        content?: { parts?: Array<{ text?: string }> };
      }>;
    };
    const rawText = payload.candidates?.[0]?.content?.parts?.[0]?.text || "{}";
    const parsed = JSON.parse(rawText) as Partial<ExtractedDocumentDraft>;

    return {
      title: typeof parsed.title === "string" ? parsed.title.trim() : "",
      documentNumber:
        typeof parsed.documentNumber === "string"
          ? parsed.documentNumber.trim()
          : "",
      ownerName:
        typeof parsed.ownerName === "string" ? parsed.ownerName.trim() : "",
      issueDate:
        typeof parsed.issueDate === "string" && /^\d{4}-\d{2}-\d{2}$/.test(parsed.issueDate)
          ? parsed.issueDate
          : null,
      expiryDate:
        typeof parsed.expiryDate === "string" &&
        /^\d{4}-\d{2}-\d{2}$/.test(parsed.expiryDate)
          ? parsed.expiryDate
          : null,
      categorySlug:
        typeof parsed.categorySlug === "string" ? parsed.categorySlug : null,
    };
  },
};

export async function runOptInAiExtraction(
  fileBytes: Buffer,
  mimeType: string,
  provider: AiVisionProvider = geminiVisionProvider
): Promise<ExtractedDocumentDraft> {
  return provider.extractDocumentMetadata({ fileBytes, mimeType });
}
