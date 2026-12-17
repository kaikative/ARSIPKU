import React from "react";
import type { NavIconKey } from "@/lib/navigation";

interface IconProps {
  className?: string;
}

/** Ikon SVG bergaya arsip Bantex fisik (R-04). */
export function BinderIcon({ className = "w-5 h-5" }: IconProps) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <rect x="4" y="3" width="16" height="18" rx="2" />
      <path d="M8 3v18" />
      <circle cx="6" cy="9" r="0.8" fill="currentColor" />
      <circle cx="6" cy="15" r="0.8" fill="currentColor" />
      <path d="M11 8h6M11 12h6M11 16h4" strokeLinecap="round" />
    </svg>
  );
}

export function DashboardIcon({ className = "w-5 h-5" }: IconProps) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <rect x="3" y="4" width="8" height="7" rx="1.5" />
      <rect x="13" y="4" width="8" height="11" rx="1.5" />
      <rect x="3" y="13" width="8" height="7" rx="1.5" />
      <rect x="13" y="17" width="8" height="3" rx="1" />
    </svg>
  );
}

export function VaultIcon({ className = "w-5 h-5" }: IconProps) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <rect x="4" y="10" width="16" height="11" rx="2" />
      <path d="M8 10V7a4 4 0 0 1 8 0v3" />
      <circle cx="12" cy="15.5" r="1.5" />
    </svg>
  );
}

export function ShieldAlertIcon({ className = "w-5 h-5" }: IconProps) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <path d="M12 3l7 3v6c0 4.5-3 7.8-7 9-4-1.2-7-4.5-7-9V6l7-3z" />
      <path d="M12 8.5v4.5M12 16h.01" strokeLinecap="round" />
    </svg>
  );
}

export function FamilyIcon({ className = "w-5 h-5" }: IconProps) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <circle cx="9" cy="8" r="3" />
      <circle cx="16.5" cy="9.5" r="2.2" />
      <path d="M3.5 19c0-2.8 2.5-4.5 5.5-4.5s5.5 1.7 5.5 4.5" strokeLinecap="round" />
      <path d="M15 15c2.2.3 4 1.6 4 4" strokeLinecap="round" />
    </svg>
  );
}

export function AssetIcon({ className = "w-5 h-5" }: IconProps) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <path d="M3 10.5L12 4l9 6.5" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M5.5 9.5V20h13V9.5" />
      <rect x="9.5" y="13.5" width="5" height="6.5" />
    </svg>
  );
}

export function ShareIcon({ className = "w-5 h-5" }: IconProps) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <path d="M10 14a4 4 0 0 0 5.6 0l3-3a4 4 0 0 0-5.6-5.6l-1.5 1.5" strokeLinecap="round" />
      <path d="M14 10a4 4 0 0 0-5.6 0l-3 3a4 4 0 0 0 5.6 5.6l1.5-1.5" strokeLinecap="round" />
    </svg>
  );
}

export function SettingsIcon({ className = "w-5 h-5" }: IconProps) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <circle cx="12" cy="12" r="3" />
      <path d="M12 3v2.2M12 18.8V21M4.9 6.1l1.6 1.6M17.5 16.3l1.6 1.6M3 12h2.2M18.8 12H21M4.9 17.9l1.6-1.6M17.5 7.7l1.6-1.6" strokeLinecap="round" />
    </svg>
  );
}

export function CameraScanIcon({ className = "w-5 h-5" }: IconProps) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <path d="M4 7h3l1.5-2h7L17 7h3a1.5 1.5 0 0 1 1.5 1.5v10A1.5 1.5 0 0 1 20 20H4a1.5 1.5 0 0 1-1.5-1.5v-10A1.5 1.5 0 0 1 4 7z" />
      <circle cx="12" cy="13.5" r="3.2" />
    </svg>
  );
}

export function PlusIcon({ className = "w-5 h-5" }: IconProps) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" aria-hidden="true">
      <path d="M12 5v14M5 12h14" strokeLinecap="round" />
    </svg>
  );
}

export function GridMenuIcon({ className = "w-5 h-5" }: IconProps) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <rect x="4" y="4" width="6.5" height="6.5" rx="1.5" />
      <rect x="13.5" y="4" width="6.5" height="6.5" rx="1.5" />
      <rect x="4" y="13.5" width="6.5" height="6.5" rx="1.5" />
      <rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.5" />
    </svg>
  );
}

export function ArrowLeftIcon({ className = "w-5 h-5" }: IconProps) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <path d="M15 6l-6 6 6 6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function SearchIcon({ className = "w-5 h-5" }: IconProps) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <circle cx="11" cy="11" r="6.5" />
      <path d="M16 16l4.2 4.2" strokeLinecap="round" />
    </svg>
  );
}

export function CategoryTagIcon({ className = "w-5 h-5" }: IconProps) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <path d="M4 7.5A2.5 2.5 0 0 1 6.5 5H11l7.5 7.5a2 2 0 0 1 0 2.8l-3.2 3.2a2 2 0 0 1-2.8 0L5 11V7.5z" strokeLinejoin="round" />
      <circle cx="8.5" cy="9" r="1" fill="currentColor" />
    </svg>
  );
}

export function CalendarIcon({ className = "w-5 h-5" }: IconProps) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <rect x="3.5" y="5" width="17" height="15.5" rx="2" />
      <path d="M8 3v4M16 3v4M3.5 9.5h17" strokeLinecap="round" />
      <circle cx="8.5" cy="13.5" r="0.9" fill="currentColor" />
      <circle cx="12" cy="13.5" r="0.9" fill="currentColor" />
      <circle cx="15.5" cy="13.5" r="0.9" fill="currentColor" />
    </svg>
  );
}

export function ChecklistIcon({ className = "w-5 h-5" }: IconProps) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <rect x="4" y="3.5" width="16" height="17" rx="2" />
      <path d="M8 9.5l1.5 1.5 2.5-2.5M14 9.5h3" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M8 15l1.5 1.5 2.5-2.5M14 15h3" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

const NAV_ICON_MAP: Record<NavIconKey, React.ComponentType<IconProps>> = {
  dashboard: DashboardIcon,
  documents: BinderIcon,
  scan: CameraScanIcon,
  emergency: ShieldAlertIcon,
  assets: AssetIcon,
  calendar: CalendarIcon,
  checklist: ChecklistIcon,
  family: FamilyIcon,
  categories: CategoryTagIcon,
  share: ShareIcon,
  vault: VaultIcon,
  settings: SettingsIcon,
};

export function renderNavIcon(icon: NavIconKey, className = "w-5 h-5") {
  const IconComponent = NAV_ICON_MAP[icon] || BinderIcon;
  return <IconComponent className={className} />;
}

export function BellIcon({ className = "w-5 h-5" }: IconProps) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <path d="M6.5 16.5h11l-1.3-2.2V10a4.2 4.2 0 1 0-8.4 0v4.3l-1.3 2.2z" strokeLinejoin="round" />
      <path d="M10 18.5a2 2 0 0 0 4 0" strokeLinecap="round" />
    </svg>
  );
}

export function HelpCircleIcon({ className = "w-5 h-5" }: IconProps) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <circle cx="12" cy="12" r="8.5" />
      <path d="M9.6 9.5a2.4 2.4 0 0 1 4.6.8c0 1.5-2.2 1.8-2.2 3.2" strokeLinecap="round" />
      <circle cx="12" cy="16.8" r="0.9" fill="currentColor" />
    </svg>
  );
}

export function ChevronRightIcon({ className = "w-4 h-4" }: IconProps) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <path d="M9 6l6 6-6 6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function LightningIcon({ className = "w-5 h-5" }: IconProps) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <path d="M13 3L5.5 13.5H12L11 21l7.5-10.5H12L13 3z" strokeLinejoin="round" />
    </svg>
  );
}

export function ClockHistoryIcon({ className = "w-5 h-5" }: IconProps) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 7.5v4.7l3 1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function PieUsageIcon({ className = "w-5 h-5" }: IconProps) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <path d="M12 3.5a8.5 8.5 0 1 0 8.5 8.5H12V3.5z" strokeLinejoin="round" />
      <path d="M15 4.2A8.5 8.5 0 0 1 19.8 9H15V4.2z" strokeLinejoin="round" />
    </svg>
  );
}

export function CheckCircleIcon({ className = "w-5 h-5" }: IconProps) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <circle cx="12" cy="12" r="8.5" />
      <path d="M8.5 12.2l2.3 2.3 4.7-4.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function IdCardIcon({ className = "w-5 h-5" }: IconProps) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <rect x="3" y="5" width="18" height="14" rx="2" />
      <circle cx="8.5" cy="11" r="2" />
      <path d="M5.8 16a3.2 3.2 0 0 1 5.4 0M14 10h4.5M14 13.5h4.5" strokeLinecap="round" />
    </svg>
  );
}

export function CarIcon({ className = "w-5 h-5" }: IconProps) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <path d="M5 11.5l1.6-4.3A2 2 0 0 1 8.5 6h7a2 2 0 0 1 1.9 1.2l1.6 4.3" strokeLinejoin="round" />
      <rect x="3.5" y="11.5" width="17" height="5.5" rx="1.5" />
      <circle cx="7.5" cy="17.5" r="1.5" />
      <circle cx="16.5" cy="17.5" r="1.5" />
    </svg>
  );
}

export function GraduationCapIcon({ className = "w-5 h-5" }: IconProps) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <path d="M2.5 9.5L12 5l9.5 4.5L12 14 2.5 9.5z" strokeLinejoin="round" />
      <path d="M6.5 11.5V16c0 1.4 2.5 2.5 5.5 2.5s5.5-1.1 5.5-2.5v-4.5M20 10.5v5" strokeLinecap="round" />
    </svg>
  );
}

export function BriefcaseIcon({ className = "w-5 h-5" }: IconProps) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <rect x="3.5" y="7" width="17" height="12.5" rx="2" />
      <path d="M9 7V5a1.5 1.5 0 0 1 1.5-1.5h3A1.5 1.5 0 0 1 15 5v2M3.5 12.5h17" strokeLinecap="round" />
    </svg>
  );
}

export function WalletIcon({ className = "w-5 h-5" }: IconProps) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <rect x="3.5" y="5.5" width="17" height="13" rx="2" />
      <path d="M15 10.5h5.5v4H15a2 2 0 0 1 0-4z" />
      <circle cx="15.5" cy="12.5" r="0.8" fill="currentColor" />
    </svg>
  );
}

export function HeartPulseIcon({ className = "w-5 h-5" }: IconProps) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <path d="M12 20s-7-4.5-8.5-9A4.8 4.8 0 0 1 12 6.8 4.8 4.8 0 0 1 20.5 11C19 15.5 12 20 12 20z" strokeLinejoin="round" />
      <path d="M7.5 12h2.2l1.2-2.2 2 4.2 1.2-2h2.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function BoxArchiveIllustration({ className = "w-44 h-28" }: IconProps) {
  return (
    <svg className={className} viewBox="0 0 190 120" fill="none" aria-hidden="true">
      <ellipse cx="95" cy="108" rx="68" ry="8" fill="#E2E8F0" />
      <path d="M148 92c4-14 14-24 24-28-2 14-8 24-20 30" fill="#BBF7D0" />
      <path d="M144 96c2-18 0-32-10-42 12 4 20 16 18 36" fill="#86EFAC" />
      <rect x="52" y="20" width="54" height="58" rx="6" transform="rotate(-8 52 20)" fill="#FEF3C7" stroke="#F59E0B" strokeWidth="1.5" />
      <rect x="78" y="14" width="54" height="62" rx="6" transform="rotate(6 78 14)" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="1.5" />
      <path d="M88 30h32M88 40h26M88 50h20" stroke="#94A3B8" strokeWidth="2.5" strokeLinecap="round" />
      <rect x="44" y="48" width="102" height="56" rx="8" fill="#3B5B8C" />
      <rect x="38" y="42" width="114" height="16" rx="4" fill="#1E3A5F" />
      <rect x="81" y="68" width="28" height="9" rx="4.5" fill="#DBEAFE" />
    </svg>
  );
}

export interface CategoryVisualSpec {
  boxClass: string;
  Icon: React.ComponentType<IconProps>;
}

const CATEGORY_VISUAL_MAP: Record<string, CategoryVisualSpec> = {
  "identitas-kependudukan": {
    boxClass: "bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300",
    Icon: IdCardIcon,
  },
  kendaraan: {
    boxClass: "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300",
    Icon: CarIcon,
  },
  "properti-hunian": {
    boxClass: "bg-amber-50 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300",
    Icon: AssetIcon,
  },
  pendidikan: {
    boxClass: "bg-violet-50 text-violet-700 dark:bg-violet-950/60 dark:text-violet-300",
    Icon: GraduationCapIcon,
  },
  "pekerjaan-usaha": {
    boxClass: "bg-muted text-foreground",
    Icon: BriefcaseIcon,
  },
  "keuangan-asuransi": {
    boxClass: "bg-cyan-50 text-cyan-800 dark:bg-cyan-950/60 dark:text-cyan-300",
    Icon: WalletIcon,
  },
  kesehatan: {
    boxClass: "bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300",
    Icon: HeartPulseIcon,
  },
  "rumah-tangga-lainnya": {
    boxClass: "bg-lime-50 text-lime-800 dark:bg-lime-950/60 dark:text-lime-300",
    Icon: GridMenuIcon,
  },
};

export function getCategoryVisual(slug: string): CategoryVisualSpec {
  return (
    CATEGORY_VISUAL_MAP[slug] || {
      boxClass: "bg-muted text-foreground",
      Icon: BinderIcon,
    }
  );
}

export function renderCategoryIcon(slug: string, className = "w-5 h-5") {
  const { Icon } = getCategoryVisual(slug);
  return <Icon className={className} />;
}
