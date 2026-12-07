import type { VehicleServiceCategory } from "@/lib/types";

export interface ExtractedDocumentDraft {
  title: string;
  documentNumber: string;
  ownerName: string;
  issueDate: string | null;
  expiryDate: string | null;
  categorySlug: string | null;
}

export interface ExtractedServiceReceiptDraft {
  serviceDate: string | null;
  workshopName: string;
  odometerKm: number | null;
  category: VehicleServiceCategory;
  items: Array<{
    name: string;
    itemType: "oil" | "sparepart" | "labor" | "other";
    cost: number;
  }>;
  totalCost: number | null;
}

export interface ExtractedFuelReceiptDraft {
  fuelDate: string | null;
  stationName: string;
  fuelType: string;
  liters: number | null;
  totalCost: number | null;
  odometerKm: number | null;
}

export interface AiVisionProvider {
  extractDocumentMetadata(params: {
    fileBytes: Buffer;
    mimeType: string;
  }): Promise<ExtractedDocumentDraft>;
  extractServiceReceipt?(params: {
    fileBytes: Buffer;
    mimeType: string;
  }): Promise<ExtractedServiceReceiptDraft>;
  extractFuelReceipt?(params: {
    fileBytes: Buffer;
    mimeType: string;
  }): Promise<ExtractedFuelReceiptDraft>;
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

const SERVICE_RECEIPT_PROMPT = `Ekstrak rincian nota bengkel / servis kendaraan Indonesia ini dalam format JSON murni:
{
  "serviceDate": "YYYY-MM-DD atau null",
  "workshopName": "Nama bengkel atau string kosong",
  "odometerKm": angka integer KM atau null,
  "category": "salah satu dari: routine_service | oil_change | sparepart | tire_battery | repair",
  "items": [{"name": "Nama item/oli/sparepart/jasa", "itemType": "oil | sparepart | labor | other", "cost": angka integer rupiah}],
  "totalCost": angka integer total rupiah atau null
}`;

const FUEL_RECEIPT_PROMPT = `Ekstrak rincian struk SPBU / pengisian bensin Indonesia ini dalam format JSON murni:
{
  "fuelDate": "YYYY-MM-DD atau null",
  "stationName": "Nama / kode SPBU atau string kosong",
  "fuelType": "Misal Pertalite, Pertamax, Pertamax Turbo, Dexlite, Shell Super",
  "liters": angka desimal liter atau null,
  "totalCost": angka integer total rupiah atau null,
  "odometerKm": angka integer KM jika tertera atau null
}`;

async function callGeminiJson<T>(
  prompt: string,
  fileBytes: Buffer,
  mimeType: string
): Promise<T> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error(
      "GEMINI_API_KEY belum dikonfigurasi. Lanjutkan pengisian data secara manual."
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
              { text: prompt },
              { inline_data: { mime_type: mimeType, data: base64Data } },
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
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
  };
  const rawText = payload.candidates?.[0]?.content?.parts?.[0]?.text || "{}";
  return JSON.parse(rawText) as T;
}

/** Adapter tipis ke Gemini Vision API (AI Vision Seam). Tidak pernah mencatat PII/base64 ke log. */
export const geminiVisionProvider: AiVisionProvider = {
  async extractDocumentMetadata({ fileBytes, mimeType }) {
    const parsed = await callGeminiJson<Partial<ExtractedDocumentDraft>>(
      EXTRACTION_PROMPT,
      fileBytes,
      mimeType
    );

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

  async extractServiceReceipt({ fileBytes, mimeType }) {
    const parsed = await callGeminiJson<Partial<ExtractedServiceReceiptDraft>>(
      SERVICE_RECEIPT_PROMPT,
      fileBytes,
      mimeType
    );
    const validCategories: VehicleServiceCategory[] = [
      "routine_service",
      "oil_change",
      "sparepart",
      "tire_battery",
      "repair",
    ];
    return {
      serviceDate:
        typeof parsed.serviceDate === "string" && /^\d{4}-\d{2}-\d{2}$/.test(parsed.serviceDate)
          ? parsed.serviceDate
          : null,
      workshopName:
        typeof parsed.workshopName === "string" ? parsed.workshopName.trim() : "",
      odometerKm:
        typeof parsed.odometerKm === "number" && Number.isFinite(parsed.odometerKm)
          ? Math.round(parsed.odometerKm)
          : null,
      category: validCategories.includes(parsed.category as VehicleServiceCategory)
        ? (parsed.category as VehicleServiceCategory)
        : "routine_service",
      items: Array.isArray(parsed.items)
        ? parsed.items
            .filter((item) => item && typeof item.name === "string")
            .map((item) => ({
              name: item.name.trim(),
              itemType:
                item.itemType === "oil" ||
                item.itemType === "sparepart" ||
                item.itemType === "labor"
                  ? item.itemType
                  : "other",
              cost:
                typeof item.cost === "number" && Number.isFinite(item.cost)
                  ? Math.max(0, Math.round(item.cost))
                  : 0,
            }))
        : [],
      totalCost:
        typeof parsed.totalCost === "number" && Number.isFinite(parsed.totalCost)
          ? Math.max(0, Math.round(parsed.totalCost))
          : null,
    };
  },

  async extractFuelReceipt({ fileBytes, mimeType }) {
    const parsed = await callGeminiJson<Partial<ExtractedFuelReceiptDraft>>(
      FUEL_RECEIPT_PROMPT,
      fileBytes,
      mimeType
    );
    return {
      fuelDate:
        typeof parsed.fuelDate === "string" && /^\d{4}-\d{2}-\d{2}$/.test(parsed.fuelDate)
          ? parsed.fuelDate
          : null,
      stationName:
        typeof parsed.stationName === "string" ? parsed.stationName.trim() : "",
      fuelType: typeof parsed.fuelType === "string" ? parsed.fuelType.trim() : "",
      liters:
        typeof parsed.liters === "number" && Number.isFinite(parsed.liters)
          ? Number(parsed.liters.toFixed(2))
          : null,
      totalCost:
        typeof parsed.totalCost === "number" && Number.isFinite(parsed.totalCost)
          ? Math.max(0, Math.round(parsed.totalCost))
          : null,
      odometerKm:
        typeof parsed.odometerKm === "number" && Number.isFinite(parsed.odometerKm)
          ? Math.round(parsed.odometerKm)
          : null,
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

export async function runOptInReceiptExtraction(
  kind: "service" | "fuel",
  fileBytes: Buffer,
  mimeType: string,
  provider: AiVisionProvider = geminiVisionProvider
): Promise<ExtractedServiceReceiptDraft | ExtractedFuelReceiptDraft> {
  if (kind === "service") {
    if (!provider.extractServiceReceipt) {
      throw new Error("Provider AI tidak mendukung pembacaan nota servis.");
    }
    return provider.extractServiceReceipt({ fileBytes, mimeType });
  }
  if (!provider.extractFuelReceipt) {
    throw new Error("Provider AI tidak mendukung pembacaan struk BBM.");
  }
  return provider.extractFuelReceipt({ fileBytes, mimeType });
}
