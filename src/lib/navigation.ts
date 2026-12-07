import { FamilyRole } from "@/lib/types";

export type NavIconKey =
  | "dashboard"
  | "documents"
  | "scan"
  | "emergency"
  | "assets"
  | "calendar"
  | "checklist"
  | "family"
  | "categories"
  | "share"
  | "vault"
  | "settings";

export type NavTone = "navy" | "amber" | "red" | "slate";

export interface NavItem {
  id: string;
  href: string;
  label: string;
  shortLabel: string;
  icon: NavIconKey;
  tone: NavTone;
  adminOnly?: boolean;
}

const ALL_NAV_ITEMS: NavItem[] = [
  {
    id: "dashboard",
    href: "/",
    label: "Dasbor",
    shortLabel: "Beranda",
    icon: "dashboard",
    tone: "navy",
  },
  {
    id: "documents",
    href: "/dokumen",
    label: "Semua Dokumen",
    shortLabel: "Dokumen",
    icon: "documents",
    tone: "navy",
  },
  {
    id: "scan",
    href: "/dokumen?new=1",
    label: "Scan Baru",
    shortLabel: "Scan Baru",
    icon: "scan",
    tone: "amber",
  },
  {
    id: "emergency",
    href: "/darurat",
    label: "Akses Darurat",
    shortLabel: "Darurat",
    icon: "emergency",
    tone: "red",
  },
  {
    id: "assets",
    href: "/aset",
    label: "Aset & Kendaraan",
    shortLabel: "Aset",
    icon: "assets",
    tone: "navy",
  },
  {
    id: "calendar",
    href: "/kalender",
    label: "Kalender Jatuh Tempo",
    shortLabel: "Kalender",
    icon: "calendar",
    tone: "amber",
  },
  {
    id: "checklist",
    href: "/ceklis",
    label: "Ceklis Administrasi",
    shortLabel: "Ceklis",
    icon: "checklist",
    tone: "navy",
  },
  {
    id: "family",
    href: "/keluarga",
    label: "Anggota Keluarga",
    shortLabel: "Keluarga",
    icon: "family",
    tone: "slate",
  },
  {
    id: "categories",
    href: "/kategori",
    label: "Kategori Bantex",
    shortLabel: "Kategori",
    icon: "categories",
    tone: "amber",
  },
  {
    id: "share",
    href: "/berbagi",
    label: "Berbagi Tautan",
    shortLabel: "Berbagi",
    icon: "share",
    tone: "slate",
  },
  {
    id: "vault",
    href: "/brankas",
    label: "Brankas Utama",
    shortLabel: "Brankas",
    icon: "vault",
    tone: "navy",
    adminOnly: true,
  },
  {
    id: "settings",
    href: "/pengaturan",
    label: "Pengaturan",
    shortLabel: "Pengaturan",
    icon: "settings",
    tone: "slate",
    adminOnly: true,
  },
];

function isAllowedForRole(item: NavItem, role?: FamilyRole | null): boolean {
  if (!item.adminOnly) return true;
  return role === "admin";
}

export function getDesktopNavItems(role?: FamilyRole | null): NavItem[] {
  return ALL_NAV_ITEMS.filter(
    (item) => item.id !== "scan" && isAllowedForRole(item, role)
  );
}

export function getMobileLauncherItems(role?: FamilyRole | null): NavItem[] {
  return ALL_NAV_ITEMS.filter(
    (item) => item.id !== "dashboard" && isAllowedForRole(item, role)
  );
}

const BOTTOM_TAB_IDS = new Set(["dashboard", "documents", "scan", "assets"]);

export function getMobileMoreSheetItems(role?: FamilyRole | null): NavItem[] {
  return ALL_NAV_ITEMS.filter(
    (item) => !BOTTOM_TAB_IDS.has(item.id) && isAllowedForRole(item, role)
  );
}

export function buildDocumentSearchUrl(query: string): string {
  const trimmed = query.trim();
  if (!trimmed) return "/dokumen";
  return `/dokumen?q=${encodeURIComponent(trimmed)}`;
}
