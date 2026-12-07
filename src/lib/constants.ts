export interface DefaultCategorySeed {
  slug: string;
  name: string;
  iconKey: string;
  sortOrder: number;
}

/** 8 kategori bawaan rumah tangga Indonesia untuk struktur Bantex digital. */
export const DEFAULT_INDONESIAN_CATEGORIES: DefaultCategorySeed[] = [
  {
    slug: "identitas-kependudukan",
    name: "Identitas & Kependudukan",
    iconKey: "id-card",
    sortOrder: 1,
  },
  {
    slug: "kendaraan",
    name: "Kendaraan",
    iconKey: "vehicle",
    sortOrder: 2,
  },
  {
    slug: "properti-hunian",
    name: "Properti & Hunian",
    iconKey: "home",
    sortOrder: 3,
  },
  {
    slug: "pendidikan",
    name: "Pendidikan",
    iconKey: "education",
    sortOrder: 4,
  },
  {
    slug: "pekerjaan-usaha",
    name: "Pekerjaan & Usaha",
    iconKey: "briefcase",
    sortOrder: 5,
  },
  {
    slug: "keuangan-asuransi",
    name: "Keuangan & Asuransi",
    iconKey: "finance",
    sortOrder: 6,
  },
  {
    slug: "kesehatan",
    name: "Kesehatan",
    iconKey: "health",
    sortOrder: 7,
  },
  {
    slug: "rumah-tangga-lainnya",
    name: "Rumah Tangga Lainnya",
    iconKey: "binder",
    sortOrder: 8,
  },
];

export const DEFAULT_REMINDER_OFFSETS = [30, 7, 1];
export const VAULT_SESSION_TTL_MS = 10 * 60 * 1000;
export const SIGNED_URL_TTL_SECONDS = 300;
export const SESSION_COOKIE_NAME = "arsipku_session";
export const VAULT_COOKIE_NAME = "arsipku_vault";
