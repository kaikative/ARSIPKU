import type { Category, DocumentRecord } from "@/lib/types";

export interface ChecklistItemDef {
  id: string;
  label: string;
  required: boolean;
  keywords: string[];
  categorySlugs: string[];
}

export interface ChecklistTemplate {
  id: string;
  title: string;
  subtitle: string;
  defaultWatermark: string;
  items: ChecklistItemDef[];
}

export interface ChecklistItemMatch {
  item: ChecklistItemDef;
  matchedDocumentId: string | null;
  candidateIds: string[];
}

export interface ChecklistMatchSummary {
  template: ChecklistTemplate;
  items: ChecklistItemMatch[];
  totalCount: number;
  matchedCount: number;
  requiredTotal: number;
  requiredMatched: number;
}

export const CHECKLIST_TEMPLATES: ChecklistTemplate[] = [
  {
    id: "stnk",
    title: "Perpanjang Pajak / STNK",
    subtitle: "Persiapan syarat Samsat untuk pajak tahunan maupun ganti plat 5 tahunan.",
    defaultWatermark: "HANYA UNTUK PERPANJANGAN STNK SAMSAT",
    items: [
      {
        id: "stnk-ktp",
        label: "KTP Pemilik Kendaraan",
        required: true,
        keywords: ["ktp", "identitas"],
        categorySlugs: ["identitas-kependudukan"],
      },
      {
        id: "stnk-stnk",
        label: "STNK Kendaraan",
        required: true,
        keywords: ["stnk", "pajak kendaraan", "skpd"],
        categorySlugs: ["kendaraan"],
      },
      {
        id: "stnk-bpkb",
        label: "BPKB / Faktur Kendaraan",
        required: true,
        keywords: ["bpkb", "faktur"],
        categorySlugs: ["kendaraan"],
      },
      {
        id: "stnk-kk",
        label: "Kartu Keluarga (cadangan bila diminta)",
        required: false,
        keywords: ["kartu keluarga", "kk"],
        categorySlugs: ["identitas-kependudukan"],
      },
    ],
  },
  {
    id: "paspor",
    title: "Buat / Perpanjang Paspor",
    subtitle: "Kelengkapan administrasi keimigrasian RI untuk paspor baru atau perpanjangan.",
    defaultWatermark: "HANYA UNTUK PENGAJUAN PASPOR IMIGRASI",
    items: [
      {
        id: "paspor-ktp",
        label: "KTP Elektronik",
        required: true,
        keywords: ["ktp", "e-ktp"],
        categorySlugs: ["identitas-kependudukan"],
      },
      {
        id: "paspor-kk",
        label: "Kartu Keluarga",
        required: true,
        keywords: ["kartu keluarga", "kk"],
        categorySlugs: ["identitas-kependudukan"],
      },
      {
        id: "paspor-akta",
        label: "Akta Kelahiran / Ijazah / Buku Nikah",
        required: true,
        keywords: ["akta", "kelahiran", "ijazah", "buku nikah", "akta nikah"],
        categorySlugs: ["identitas-kependudukan", "pendidikan"],
      },
      {
        id: "paspor-lama",
        label: "Paspor Lama (khusus perpanjangan)",
        required: false,
        keywords: ["paspor", "passport"],
        categorySlugs: ["identitas-kependudukan"],
      },
    ],
  },
  {
    id: "sekolah",
    title: "Masuk Sekolah Anak",
    subtitle: "Dokumen standar pendaftaran PPDB / sekolah untuk putra-putri keluarga.",
    defaultWatermark: "HANYA UNTUK PENDAFTARAN SEKOLAH",
    items: [
      {
        id: "sekolah-kk",
        label: "Kartu Keluarga",
        required: true,
        keywords: ["kartu keluarga", "kk"],
        categorySlugs: ["identitas-kependudukan"],
      },
      {
        id: "sekolah-akta",
        label: "Akta Kelahiran Anak",
        required: true,
        keywords: ["akta lahir", "akta kelahiran", "akta"],
        categorySlugs: ["identitas-kependudukan"],
      },
      {
        id: "sekolah-ktp-ortu",
        label: "KTP Orang Tua / Wali",
        required: true,
        keywords: ["ktp"],
        categorySlugs: ["identitas-kependudukan"],
      },
      {
        id: "sekolah-ijazah",
        label: "Ijazah / Rapor / SKL Sebelumnya",
        required: false,
        keywords: ["ijazah", "rapor", "skl", "kelulusan"],
        categorySlugs: ["pendidikan"],
      },
      {
        id: "sekolah-sehat",
        label: "KIA / Kartu Imunisasi / BPJS Anak",
        required: false,
        keywords: ["kia", "imunisasi", "bpjs", "kesehatan"],
        categorySlugs: ["kesehatan", "identitas-kependudukan"],
      },
    ],
  },
  {
    id: "kpr",
    title: "Pengajuan KPR / Bank",
    subtitle: "Bundel verifikasi identitas, penghasilan, dan agunan properti perbankan.",
    defaultWatermark: "HANYA UNTUK PENGAJUAN KPR BANK",
    items: [
      {
        id: "kpr-ktp",
        label: "KTP Pemohon & Pasangan",
        required: true,
        keywords: ["ktp"],
        categorySlugs: ["identitas-kependudukan"],
      },
      {
        id: "kpr-kk",
        label: "Kartu Keluarga",
        required: true,
        keywords: ["kartu keluarga", "kk"],
        categorySlugs: ["identitas-kependudukan"],
      },
      {
        id: "kpr-npwp",
        label: "NPWP Pribadi",
        required: true,
        keywords: ["npwp", "pajak"],
        categorySlugs: ["pekerjaan-usaha", "identitas-kependudukan", "keuangan-asuransi"],
      },
      {
        id: "kpr-nikah",
        label: "Buku Nikah / Akta Perkawinan",
        required: false,
        keywords: ["buku nikah", "akta nikah", "perkawinan"],
        categorySlugs: ["identitas-kependudukan"],
      },
      {
        id: "kpr-gaji",
        label: "Slip Gaji / SK Kerja / Rekening",
        required: true,
        keywords: ["slip gaji", "gaji", "kerja", "rekening", "usaha", "sku", "nib"],
        categorySlugs: ["pekerjaan-usaha", "keuangan-asuransi"],
      },
      {
        id: "kpr-agunan",
        label: "SHM / HGB / IMB / PBB Properti",
        required: true,
        keywords: ["shm", "shgb", "hgb", "sertifikat", "pbb", "imb", "pbg", "ajb"],
        categorySlugs: ["properti-hunian"],
      },
    ],
  },
  {
    id: "darurat",
    title: "Dokumen Darurat Bencana",
    subtitle: "Salinan dokumen vital keluarga untuk evakuasi cepat atau akses offline.",
    defaultWatermark: "SALINAN DARURAT KELUARGA ARSIPKU",
    items: [
      {
        id: "darurat-kk",
        label: "Kartu Keluarga",
        required: true,
        keywords: ["kartu keluarga", "kk"],
        categorySlugs: ["identitas-kependudukan"],
      },
      {
        id: "darurat-ktp",
        label: "KTP Kepala / Anggota Keluarga",
        required: true,
        keywords: ["ktp"],
        categorySlugs: ["identitas-kependudukan"],
      },
      {
        id: "darurat-akta",
        label: "Akta Kelahiran / Buku Nikah",
        required: true,
        keywords: ["akta", "kelahiran", "buku nikah"],
        categorySlugs: ["identitas-kependudukan"],
      },
      {
        id: "darurat-aset",
        label: "Sertifikat Rumah / BPKB Penting",
        required: false,
        keywords: ["shm", "sertifikat", "bpkb", "ajb"],
        categorySlugs: ["properti-hunian", "kendaraan"],
      },
      {
        id: "darurat-kesehatan",
        label: "Kartu BPJS / Polis Asuransi",
        required: true,
        keywords: ["bpjs", "asuransi", "polis", "kis"],
        categorySlugs: ["kesehatan", "keuangan-asuransi"],
      },
    ],
  },
];

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function containsWholeKeyword(haystack: string, keyword: string): boolean {
  const clean = keyword.trim().toLowerCase();
  if (!clean) return false;
  const pattern = new RegExp(`(^|[^a-z0-9])${escapeRegex(clean)}([^a-z0-9]|$)`, "i");
  return pattern.test(haystack);
}

export function matchChecklistDocuments(
  template: ChecklistTemplate,
  documents: DocumentRecord[],
  categories: Category[]
): ChecklistMatchSummary {
  const categoryById = new Map(categories.map((c) => [c.id, c]));

  const items: ChecklistItemMatch[] = template.items.map((item) => {
    const scored: { id: string; score: number }[] = [];

    for (const doc of documents) {
      const cat = categoryById.get(doc.categoryId);
      const haystack = [
        doc.title,
        doc.documentNumber || "",
        doc.notes || "",
        ...(doc.tags || []),
      ]
        .join(" ")
        .toLowerCase();

      let score = 0;
      for (const kw of item.keywords) {
        if (containsWholeKeyword(haystack, kw)) {
          score += kw.includes(" ") ? 3 : 2;
        }
      }

      if (score > 0 && cat && item.categorySlugs.includes(cat.slug)) {
        score += 1;
      }

      if (score > 0) {
        scored.push({ id: doc.id, score });
      }
    }

    scored.sort((a, b) => b.score - a.score);
    const candidateIds = scored.map((s) => s.id);

    return {
      item,
      matchedDocumentId: candidateIds[0] || null,
      candidateIds,
    };
  });

  const requiredItems = items.filter((i) => i.item.required);
  return {
    template,
    items,
    totalCount: items.length,
    matchedCount: items.filter((i) => Boolean(i.matchedDocumentId)).length,
    requiredTotal: requiredItems.length,
    requiredMatched: requiredItems.filter((i) => Boolean(i.matchedDocumentId)).length,
  };
}
