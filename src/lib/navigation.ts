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
export type DesktopNavGroupId = "main" | "management" | "security";

export interface NavItem {
  id: string;
  href: string;
  label: string;
  shortLabel: string;
  icon: NavIconKey;
  tone: NavTone;
  desktopGroup: DesktopNavGroupId;
  adminOnly?: boolean;
}

export interface DesktopNavGroup {
  id: DesktopNavGroupId;
  title: string;
  items: NavItem[];
}

const ALL_NAV_ITEMS: NavItem[] = [
  {
    id: "dashboard",
    href: "/",
    label: "Dasbor",
    shortLabel: "Beranda",
    icon: "dashboard",
    tone: "navy",
    desktopGroup: "main",
  },
  {
    id: "documents",
    href: "/dokumen",
    label: "Semua Dokumen",
    shortLabel: "Dokumen",
    icon: "documents",
    tone: "navy",
    desktopGroup: "main",
  },
  {
    id: "scan",
    href: "/dokumen?new=1",
    label: "Scan Baru",
    shortLabel: "Scan Baru",
    icon: "scan",
    tone: "amber",
    desktopGroup: "main",
  },
  {
    id: "emergency",
    href: "/darurat",
    label: "Akses Darurat",
    shortLabel: "Darurat",
    icon: "emergency",
    tone: "red",
    desktopGroup: "main",
  },
  {
    id: "assets",
    href: "/aset",
    label: "Aset & Kendaraan",
    shortLabel: "Aset",
    icon: "assets",
    tone: "navy",
    desktopGroup: "management",
  },
  {
    id: "calendar",
    href: "/kalender",
    label: "Kalender Jatuh Tempo",
    shortLabel: "Kalender",
    icon: "calendar",
    tone: "amber",
    desktopGroup: "management",
  },
  {
    id: "checklist",
    href: "/ceklis",
    label: "Ceklis Administrasi",
    shortLabel: "Ceklis",
    icon: "checklist",
    tone: "navy",
    desktopGroup: "management",
  },
  {
    id: "family",
    href: "/keluarga",
    label: "Anggota Keluarga",
    shortLabel: "Keluarga",
    icon: "family",
    tone: "slate",
    desktopGroup: "management",
  },
  {
    id: "categories",
    href: "/kategori",
    label: "Kategori Bantex",
    shortLabel: "Kategori",
    icon: "categories",
    tone: "amber",
    desktopGroup: "main",
  },
  {
    id: "share",
    href: "/berbagi",
    label: "Berbagi Tautan",
    shortLabel: "Berbagi",
    icon: "share",
    tone: "slate",
    desktopGroup: "management",
  },
  {
    id: "vault",
    href: "/brankas",
    label: "Brankas Utama",
    shortLabel: "Brankas",
    icon: "vault",
    tone: "navy",
    desktopGroup: "security",
    adminOnly: true,
  },
  {
    id: "settings",
    href: "/pengaturan",
    label: "Pengaturan",
    shortLabel: "Pengaturan",
    icon: "settings",
    tone: "slate",
    desktopGroup: "security",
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

const DESKTOP_MAIN_ORDER = new Map([
  ["dashboard", 0],
  ["documents", 1],
  ["categories", 2],
  ["emergency", 3],
]);

export function getDesktopNavGroups(role?: FamilyRole | null): DesktopNavGroup[] {
  const allowed = getDesktopNavItems(role);
  const mainItems = allowed
    .filter((i) => i.desktopGroup === "main")
    .sort((a, b) => (DESKTOP_MAIN_ORDER.get(a.id) ?? 99) - (DESKTOP_MAIN_ORDER.get(b.id) ?? 99));
  const managementItems = allowed.filter((i) => i.desktopGroup === "management");
  const securityItems = allowed.filter((i) => i.desktopGroup === "security");

  const groups: DesktopNavGroup[] = [
    { id: "main", title: "Utama", items: mainItems },
    { id: "management", title: "Manajemen", items: managementItems },
    { id: "security", title: "Keamanan & Sistem", items: securityItems },
  ];

  return groups.filter((g) => g.items.length > 0);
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
