"use client";

import React, { useCallback, useEffect, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArchiveIcon,
  CalendarClockIcon,
  CameraIcon,
  CarFrontIcon,
  CheckCircle2Icon,
  ChevronRightIcon,
  FilePlus2Icon,
  FolderKanbanIcon,
  HardDriveIcon,
  HistoryIcon,
  LockKeyholeIcon,
  SearchIcon,
  ShieldAlertIcon,
  ZapIcon,
} from "lucide-react";
import { AppShell, LUCIDE_NAV_ICONS } from "@/components/AppShell";
import { getCategoryVisual } from "@/components/Icons";
import { PwaInstallBanner } from "@/components/PwaInstallBanner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { ACTIVITY_ACTION_LABELS } from "@/lib/audit/activityLog";
import { formatBytesId, type DashboardSummaryPayload } from "@/lib/dashboard/summary";
import {
  buildDocumentSearchUrl,
  getMobileLauncherItems,
  type NavTone,
} from "@/lib/navigation";
import type { Asset, Category, DocumentRecord, PublicFamilyMember } from "@/lib/types";
import type { VehicleMaintenanceAlert } from "@/lib/vehicles/logbook";
import { cn } from "@/lib/utils";

const DashboardAnalyticsCharts = dynamic(
  () =>
    import("@/components/DashboardAnalyticsCharts").then(
      (mod) => mod.DashboardAnalyticsCharts
    ),
  {
    ssr: false,
    loading: () => (
      <div className="grid grid-cols-12 gap-4">
        <div className="col-span-12 h-[320px] rounded-xl border bg-muted/40 xl:col-span-6" />
        <div className="col-span-12 h-[320px] rounded-xl border bg-muted/40 xl:col-span-6" />
      </div>
    ),
  }
);

function formatRelativeTimeId(isoDate: string): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return "-";
  const now = new Date();
  const hhmm = date.toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" });
  const dayKey = date.toISOString().slice(0, 10);
  const todayKey = now.toISOString().slice(0, 10);
  const yesterday = new Date(now.getTime() - 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

  if (dayKey === todayKey) return `Hari ini, ${hhmm}`;
  if (dayKey === yesterday) return `Kemarin, ${hhmm}`;
  return date.toLocaleDateString("id-ID", { day: "2-digit", month: "short" });
}

interface DashboardDoc extends DocumentRecord {
  attachmentCount: number;
  expiryStatus: "none" | "overdue" | "due_soon" | "active";
}

const LAUNCHER_TONE_CLASSES: Record<NavTone, string> = {
  navy: "bg-primary text-primary-foreground",
  amber:
    "bg-amber-100 text-amber-800 border border-amber-200 dark:bg-amber-950 dark:text-amber-300 dark:border-amber-900",
  red: "bg-red-100 text-red-700 border border-red-200 dark:bg-red-950 dark:text-red-300 dark:border-red-900",
  slate: "bg-muted text-foreground border border-border",
};

export default function DashboardPage() {
  const router = useRouter();
  const [me, setMe] = useState<PublicFamilyMember | null>(null);
  const [docs, setDocs] = useState<DashboardDoc[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [assets, setAssets] = useState<Asset[]>([]);
  const [vehicleAlerts, setVehicleAlerts] = useState<VehicleMaintenanceAlert[]>([]);
  const [summaryData, setSummaryData] = useState<DashboardSummaryPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [renewingId, setRenewingId] = useState<string | null>(null);
  const [quickSearch, setQuickSearch] = useState("");

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [meRes, docRes, catRes, assetRes, alertRes, sumRes] = await Promise.all([
        fetch("/api/auth/me", { cache: "no-store" }),
        fetch("/api/documents", { cache: "no-store" }),
        fetch("/api/categories", { cache: "no-store" }),
        fetch("/api/assets", { cache: "no-store" }),
        fetch("/api/vehicles/alerts", { cache: "no-store" }),
        fetch("/api/dashboard/summary", { cache: "no-store" }),
      ]);
      if (!docRes.ok) throw new Error("Gagal memuat ringkasan ARSIPKU.");
      const [meData, docData, catData, assetData, alertData, sumJson] = await Promise.all([
        meRes.json(),
        docRes.json(),
        catRes.json(),
        assetRes.json(),
        alertRes.ok ? alertRes.json() : Promise.resolve({ alerts: [] }),
        sumRes.ok ? sumRes.json() : Promise.resolve(null),
      ]);
      setMe(meData.member || null);
      setDocs(docData.documents || []);
      setCategories(catData.categories || []);
      setAssets(assetData.assets || []);
      setVehicleAlerts(alertData.alerts || []);
      setSummaryData(sumJson);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal memuat data.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  async function handleRenew(docId: string) {
    setRenewingId(docId);
    try {
      const res = await fetch(`/api/documents/${docId}/renew`, { method: "POST" });
      if (res.ok) {
        await loadDashboard();
      }
    } finally {
      setRenewingId(null);
    }
  }

  function handleQuickSearchSubmit(event: React.FormEvent) {
    event.preventDefault();
    router.push(buildDocumentSearchUrl(quickSearch));
  }

  const overdueDocs = docs
    .filter((d) => d.expiryStatus === "overdue")
    .sort((a, b) => (a.expiryDate || "").localeCompare(b.expiryDate || ""));
  const dueSoonDocs = docs
    .filter((d) => d.expiryStatus === "due_soon")
    .sort((a, b) => (a.expiryDate || "").localeCompare(b.expiryDate || ""));

  const totalAlerts = overdueDocs.length + dueSoonDocs.length + vehicleAlerts.length;
  const launcherItems = getMobileLauncherItems(me?.role);

  const storageUsedText = formatBytesId(summaryData?.storageUsedBytes ?? 0);
  const storageQuotaText = formatBytesId(
    summaryData?.storageQuotaBytes ?? 10 * 1024 * 1024 * 1024
  );
  const storagePercent = summaryData?.storageUsedPercent ?? 0;

  return (
    <AppShell title="Dasbor" hideMobileHeader>
      {loading ? (
        <div className="p-4 md:p-0">
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <span className="size-4 animate-spin rounded-full border-2 border-muted-foreground/30 border-t-foreground" />
            Memuat ringkasan arsip keluarga...
          </div>
        </div>
      ) : error ? (
        <div className="p-4 md:p-0">
          <div
            role="alert"
            className="rounded-xl border border-destructive/30 bg-destructive/10 p-4 text-sm text-destructive"
          >
            {error}
          </div>
        </div>
      ) : (
        <>
          {/* Mobile Native Launcher View (< 768px) — Nexora Light/Dark Styled */}
          <div className="pb-4 md:hidden">
            <section className="rounded-b-[28px] bg-primary px-4 pt-5 pb-12 text-primary-foreground shadow-sm">
              <div className="flex items-center justify-between gap-3">
                <div className="flex min-w-0 items-center gap-2.5">
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-primary-foreground/20 bg-primary-foreground/15">
                    <ArchiveIcon className="size-5" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-[11px] font-medium opacity-80">
                      Halo, {me?.fullName || "Keluarga"}
                    </p>
                    <h1 className="truncate text-base font-bold tracking-tight">
                      ARSIPKU Keluarga
                    </h1>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <ThemeToggle compact />
                  <span className="rounded-full border border-primary-foreground/20 bg-primary-foreground/15 px-2.5 py-1 text-[11px] font-semibold">
                    {me?.role === "admin" ? "Admin" : "Anggota"}
                  </span>
                </div>
              </div>

              <form onSubmit={handleQuickSearchSubmit} className="mt-4 flex items-center gap-2">
                <div className="flex min-h-[44px] flex-1 items-center gap-2 rounded-2xl bg-background px-3 text-foreground shadow-sm">
                  <SearchIcon className="size-4 shrink-0 text-muted-foreground" />
                  <input
                    type="search"
                    value={quickSearch}
                    onChange={(e) => setQuickSearch(e.target.value)}
                    aria-label="Cari dokumen keluarga"
                    placeholder="Cari KK, STNK, akta, map..."
                    className="min-h-[44px] w-full bg-transparent text-sm text-foreground placeholder:text-muted-foreground focus:outline-none"
                  />
                </div>
                <button
                  type="submit"
                  className="min-h-[44px] shrink-0 rounded-2xl bg-background px-4 text-xs font-semibold text-foreground shadow-sm hover:bg-muted"
                >
                  Cari
                </button>
              </form>
            </section>

            {/* Overlapping Real Summary Card */}
            <section aria-label="Ringkasan statistik" className="-mt-7 px-4">
              <div className="grid grid-cols-3 divide-x rounded-2xl border bg-card p-3.5 text-center text-card-foreground shadow-sm">
                <Link href="/dokumen" className="flex min-h-[44px] flex-col justify-center px-1 py-1">
                  <span className="text-[11px] font-medium text-muted-foreground">Dokumen</span>
                  <span className="font-mono-code text-lg font-bold text-foreground">
                    {docs.length}
                  </span>
                </Link>
                <Link href="/aset" className="flex min-h-[44px] flex-col justify-center px-1 py-1">
                  <span className="text-[11px] font-medium text-muted-foreground">Aset</span>
                  <span className="font-mono-code text-lg font-bold text-foreground">
                    {assets.length}
                  </span>
                </Link>
                <Link
                  href="/dokumen?expiryStatus=overdue"
                  className="flex min-h-[44px] flex-col justify-center px-1 py-1"
                >
                  <span className="text-[11px] font-medium text-muted-foreground">Pengingat</span>
                  <span
                    className={cn(
                      "font-mono-code text-lg font-bold",
                      totalAlerts > 0
                        ? "text-amber-600 dark:text-amber-400"
                        : "text-foreground"
                    )}
                  >
                    {totalAlerts}
                  </span>
                </Link>
              </div>
            </section>

            <PwaInstallBanner />

            {/* Gojek-Style 4-Column Icon Menu Launcher */}
            <section className="mt-5 space-y-2.5 px-4">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-foreground">Menu Arsip Keluarga</h2>
                <span className="text-[11px] text-muted-foreground">Ketuk untuk buka</span>
              </div>
              <div className="grid grid-cols-4 gap-x-1.5 gap-y-3 rounded-2xl border bg-card p-3 shadow-xs">
                {launcherItems.map((item) => {
                  const Icon = LUCIDE_NAV_ICONS[item.icon];
                  return (
                    <Link
                      key={item.id}
                      href={item.href}
                      className="flex min-h-[76px] flex-col items-center justify-start gap-1.5 rounded-xl p-1.5 text-center transition-transform hover:bg-muted active:scale-[0.97]"
                    >
                      <span
                        className={cn(
                          "flex size-12 items-center justify-center rounded-2xl shadow-xs",
                          LAUNCHER_TONE_CLASSES[item.tone]
                        )}
                      >
                        <Icon className="size-5" />
                      </span>
                      <span className="line-clamp-2 text-[11px] font-medium leading-tight text-foreground">
                        {item.shortLabel}
                      </span>
                    </Link>
                  );
                })}
              </div>
            </section>

            {/* Pengingat Penting */}
            <section className="mt-5 space-y-2.5 px-4">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-foreground">
                  Pengingat Penting ({totalAlerts})
                </h2>
                <Link
                  href="/dokumen?expiryStatus=overdue"
                  className="inline-flex min-h-[32px] items-center text-xs font-medium text-foreground hover:underline"
                >
                  Lihat Semua
                </Link>
              </div>

              {totalAlerts === 0 ? (
                <div className="rounded-2xl border bg-muted/50 p-4 text-xs text-muted-foreground">
                  Semua berkas dan jadwal servis kendaraan keluarga dalam kondisi aman.
                </div>
              ) : (
                <div className="space-y-2.5">
                  {overdueDocs.slice(0, 3).map((doc) => (
                    <div
                      key={doc.id}
                      className="flex items-center justify-between gap-3 rounded-2xl border border-red-200 bg-card p-3.5 dark:border-red-900"
                    >
                      <div className="min-w-0">
                        <Badge variant="destructive" className="text-[10px]">
                          Lewat Tempo
                        </Badge>
                        <Link
                          href={`/dokumen?selected=${doc.id}`}
                          className="mt-1 block truncate text-sm font-semibold text-foreground"
                        >
                          {doc.title}
                        </Link>
                        <div className="font-mono-code text-xs text-destructive">
                          {doc.expiryDate}
                        </div>
                      </div>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={renewingId === doc.id}
                        onClick={() => handleRenew(doc.id)}
                        className="min-h-[44px] shrink-0"
                      >
                        {renewingId === doc.id ? "Simpan..." : "Perpanjang"}
                      </Button>
                    </div>
                  ))}

                  {dueSoonDocs.slice(0, 3).map((doc) => (
                    <div
                      key={doc.id}
                      className="flex items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-card p-3.5 dark:border-amber-900"
                    >
                      <div className="min-w-0">
                        <Badge
                          variant="outline"
                          className="border-amber-200 bg-amber-50 text-[10px] text-amber-800 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-300"
                        >
                          Akan Jatuh Tempo
                        </Badge>
                        <Link
                          href={`/dokumen?selected=${doc.id}`}
                          className="mt-1 block truncate text-sm font-semibold text-foreground"
                        >
                          {doc.title}
                        </Link>
                        <div className="font-mono-code text-xs text-amber-700 dark:text-amber-400">
                          {doc.expiryDate}
                        </div>
                      </div>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={renewingId === doc.id}
                        onClick={() => handleRenew(doc.id)}
                        className="min-h-[44px] shrink-0"
                      >
                        {renewingId === doc.id ? "Simpan..." : "Perpanjang"}
                      </Button>
                    </div>
                  ))}

                  {vehicleAlerts.slice(0, 3).map((alert) => (
                    <div
                      key={alert.serviceLogId}
                      className="flex items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50/70 p-3.5 dark:border-amber-900 dark:bg-amber-950/40"
                    >
                      <div className="min-w-0">
                        <Badge
                          variant="outline"
                          className="border-amber-200 bg-background text-[10px] text-amber-800 dark:border-amber-900 dark:text-amber-300"
                        >
                          Servis Kendaraan
                        </Badge>
                        <div className="mt-1 truncate text-sm font-semibold text-foreground">
                          {alert.assetName}
                          {alert.plateNumber ? ` (${alert.plateNumber})` : ""}
                        </div>
                        <div className="truncate font-mono-code text-xs text-amber-700 dark:text-amber-400">
                          {alert.categoryLabel} | {alert.nextServiceDate || "-"}
                        </div>
                      </div>
                      <Link
                        href={`/aset/${alert.assetId}`}
                        className="inline-flex min-h-[44px] shrink-0 items-center rounded-xl border bg-background px-3 text-xs font-medium text-foreground hover:bg-muted"
                      >
                        Logbook
                      </Link>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* Carousel Horizontal Map Kategori Bantex */}
            <section className="mt-5 space-y-2.5">
              <div className="flex items-center justify-between px-4">
                <h2 className="text-sm font-semibold text-foreground">Map Kategori Bantex</h2>
                <Link
                  href="/kategori"
                  className="inline-flex min-h-[32px] items-center text-xs font-medium text-foreground hover:underline"
                >
                  Kelola
                </Link>
              </div>
              <div className="flex snap-x gap-3 overflow-x-auto px-4 pb-2">
                {categories.map((cat) => {
                  const count = docs.filter((d) => d.categoryId === cat.id).length;
                  return (
                    <Link
                      key={cat.id}
                      href={`/dokumen?categoryId=${cat.id}`}
                      className="flex min-h-[84px] w-36 shrink-0 snap-start flex-col justify-between rounded-2xl border bg-card p-3.5 transition-colors hover:border-primary"
                    >
                      <div className="line-clamp-2 text-xs font-semibold text-foreground">
                        {cat.name}
                      </div>
                      <div className="mt-2 font-mono-code text-xs text-muted-foreground">
                        {count} berkas
                      </div>
                    </Link>
                  );
                })}
              </div>
            </section>
          </div>

          {/* Desktop Dashboard View (>= 768px) — Authentic Nexora Layout + Real Analytics */}
          <div className="hidden space-y-5 md:block">
            {/* Nexora Page Header */}
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="space-y-1">
                <h2 className="text-2xl font-semibold tracking-tight text-foreground">
                  Selamat datang kembali, {me?.fullName || "Keluarga"}
                </h2>
                <p className="text-sm text-muted-foreground">
                  Ringkasan arsip dokumen, aset kendaraan &amp; jadwal jatuh tempo keluarga.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  render={<Link href="/kalender" />}
                  className="gap-1.5"
                >
                  <CalendarClockIcon className="size-4" />
                  <span>Kalender</span>
                </Button>
                <Button render={<Link href="/dokumen?new=1" />} className="gap-1.5">
                  <FilePlus2Icon className="size-4" />
                  <span>Tambah Dokumen</span>
                </Button>
              </div>
            </div>

            {/* 4 Nexora KPI Cards */}
            <section aria-label="Ringkasan statistik utama" className="grid grid-cols-12 gap-4">
              <Link href="/dokumen" className="col-span-12 sm:col-span-6 xl:col-span-3">
                <Card className="relative h-full overflow-hidden bg-card/80 backdrop-blur-sm bg-[radial-gradient(#e5e7eb_1px,transparent_1px)] dark:bg-[radial-gradient(#1f2937_1px,transparent_1px)] [background-size:16px_16px] transition-colors hover:border-foreground/30">
                  <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <CardTitle className="text-sm font-medium text-muted-foreground">
                      Total Dokumen
                    </CardTitle>
                    <div className="flex size-10 items-center justify-center rounded-lg border p-0.5 shadow-xs">
                      <div className="flex size-full items-center justify-center rounded-md bg-gradient-to-br from-cyan-500 to-blue-600 text-white">
                        <ArchiveIcon className="size-5" />
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent>
                    <div className="font-mono-code text-2xl font-semibold tracking-tight">
                      {docs.length}
                    </div>
                    <div className="mt-2 flex items-center gap-1.5 text-xs">
                      <Badge
                        variant="outline"
                        className="rounded-md border-emerald-200 bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950 dark:text-emerald-400"
                      >
                        {(summaryData?.newDocumentsLast30Days ?? 0) > 0
                          ? `+${summaryData?.newDocumentsLast30Days} baru`
                          : "Terarsip"}
                      </Badge>
                      <span className="text-muted-foreground">30 hari terakhir</span>
                    </div>
                  </CardContent>
                </Card>
              </Link>

              <Link href="/aset" className="col-span-12 sm:col-span-6 xl:col-span-3">
                <Card className="relative h-full overflow-hidden bg-card/80 backdrop-blur-sm bg-[radial-gradient(#e5e7eb_1px,transparent_1px)] dark:bg-[radial-gradient(#1f2937_1px,transparent_1px)] [background-size:16px_16px] transition-colors hover:border-foreground/30">
                  <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <CardTitle className="text-sm font-medium text-muted-foreground">
                      Aset Terdaftar
                    </CardTitle>
                    <div className="flex size-10 items-center justify-center rounded-lg border p-0.5 shadow-xs">
                      <div className="flex size-full items-center justify-center rounded-md bg-gradient-to-br from-violet-500 to-purple-600 text-white">
                        <CarFrontIcon className="size-5" />
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent>
                    <div className="font-mono-code text-2xl font-semibold tracking-tight">
                      {assets.length}
                    </div>
                    <div className="mt-2 text-xs text-muted-foreground">
                      Kendaraan, properti &amp; elektronik
                    </div>
                  </CardContent>
                </Card>
              </Link>

              <Link href="/kalender" className="col-span-12 sm:col-span-6 xl:col-span-3">
                <Card className="relative h-full overflow-hidden bg-card/80 backdrop-blur-sm bg-[radial-gradient(#e5e7eb_1px,transparent_1px)] dark:bg-[radial-gradient(#1f2937_1px,transparent_1px)] [background-size:16px_16px] transition-colors hover:border-foreground/30">
                  <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <CardTitle className="text-sm font-medium text-muted-foreground">
                      Perlu Perhatian
                    </CardTitle>
                    <div className="flex size-10 items-center justify-center rounded-lg border p-0.5 shadow-xs">
                      <div className="flex size-full items-center justify-center rounded-md bg-gradient-to-br from-amber-500 to-orange-600 text-white">
                        <CalendarClockIcon className="size-5" />
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent>
                    <div className="font-mono-code text-2xl font-semibold tracking-tight">
                      {totalAlerts}
                    </div>
                    <div className="mt-2 flex items-center gap-1.5 text-xs">
                      <Badge
                        variant="outline"
                        className={cn(
                          "rounded-md px-2 py-0.5 text-xs font-medium",
                          totalAlerts === 0
                            ? "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950 dark:text-emerald-400"
                            : "border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-300"
                        )}
                      >
                        {totalAlerts === 0 ? "Aman" : `${totalAlerts} jadwal`}
                      </Badge>
                      <span className="truncate text-muted-foreground">
                        {totalAlerts === 0 ? "Tidak ada jatuh tempo" : "Mendekati / lewat"}
                      </span>
                    </div>
                  </CardContent>
                </Card>
              </Link>

              <div className="col-span-12 sm:col-span-6 xl:col-span-3">
                <Card className="relative h-full overflow-hidden bg-card/80 backdrop-blur-sm bg-[radial-gradient(#e5e7eb_1px,transparent_1px)] dark:bg-[radial-gradient(#1f2937_1px,transparent_1px)] [background-size:16px_16px]">
                  <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <CardTitle className="text-sm font-medium text-muted-foreground">
                      Kapasitas Storage
                    </CardTitle>
                    <div className="flex size-10 items-center justify-center rounded-lg border p-0.5 shadow-xs">
                      <div className="flex size-full items-center justify-center rounded-md bg-gradient-to-br from-emerald-500 to-teal-600 text-white">
                        <HardDriveIcon className="size-5" />
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent>
                    <div className="font-mono-code text-2xl font-semibold tracking-tight">
                      {storageUsedText}
                    </div>
                    <div className="mt-2 space-y-1.5">
                      <Progress value={storagePercent} className="h-1.5" />
                      <div className="flex justify-between text-[11px] font-mono-code text-muted-foreground">
                        <span>dari {storageQuotaText}</span>
                        <span>{storagePercent}%</span>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </div>
            </section>

            {/* Recharts Analytics Cards (Real Data) */}
            <DashboardAnalyticsCharts
              categoryDistribution={summaryData?.categoryDistribution || []}
              monthlyVehicleSpend={summaryData?.monthlyVehicleSpend || []}
            />

            {/* Kategori Bantex + Akses Cepat */}
            <div className="grid grid-cols-12 gap-4 items-start">
              <Card className="col-span-12 xl:col-span-9">
                <CardHeader className="flex flex-row items-center justify-between pb-3">
                  <div className="flex items-center gap-2">
                    <FolderKanbanIcon className="size-4 text-muted-foreground" />
                    <CardTitle className="text-base font-medium">Kategori Bantex</CardTitle>
                  </div>
                  <Link
                    href="/kategori"
                    className="text-xs font-medium text-muted-foreground hover:text-foreground hover:underline"
                  >
                    Kelola Kategori &rarr;
                  </Link>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-2 gap-3 lg:grid-cols-3 xl:grid-cols-4">
                    {categories.map((cat) => {
                      const count = docs.filter((d) => d.categoryId === cat.id).length;
                      const visual = getCategoryVisual(cat.slug);
                      const CatIcon = visual.Icon;
                      return (
                        <Link
                          key={cat.id}
                          href={`/dokumen?categoryId=${cat.id}`}
                          className="flex min-h-[80px] items-center justify-between gap-3 rounded-xl border bg-background/60 p-3.5 transition-colors hover:border-foreground/30 hover:bg-muted/50"
                        >
                          <div className="flex min-w-0 items-center gap-3">
                            <span
                              className={cn(
                                "flex size-10 shrink-0 items-center justify-center rounded-xl",
                                visual.boxClass
                              )}
                            >
                              <CatIcon className="size-5" />
                            </span>
                            <div className="min-w-0">
                              <div className="text-[13px] font-semibold leading-snug text-foreground">
                                {cat.name}
                              </div>
                              <div className="mt-0.5 font-mono-code text-xs text-muted-foreground">
                                {count} dokumen
                              </div>
                            </div>
                          </div>
                          <ChevronRightIcon className="size-4 shrink-0 text-muted-foreground" />
                        </Link>
                      );
                    })}
                  </div>
                </CardContent>
              </Card>

              <Card className="col-span-12 xl:col-span-3">
                <CardHeader className="pb-3">
                  <div className="flex items-center gap-2">
                    <ZapIcon className="size-4 text-muted-foreground" />
                    <CardTitle className="text-base font-medium">Akses Cepat</CardTitle>
                  </div>
                </CardHeader>
                <CardContent className="space-y-2.5">
                  <Link
                    href="/dokumen?new=1"
                    className="flex min-h-[52px] items-center justify-between gap-3 rounded-xl border bg-background/60 p-3 transition-colors hover:border-foreground/30 hover:bg-muted/50"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-muted text-foreground">
                        <CameraIcon className="size-4" />
                      </span>
                      <span className="truncate text-xs font-semibold text-foreground">
                        Scan Dokumen Baru
                      </span>
                    </div>
                    <ChevronRightIcon className="size-4 shrink-0 text-muted-foreground" />
                  </Link>

                  <Link
                    href="/darurat"
                    className="flex min-h-[52px] items-center justify-between gap-3 rounded-xl border bg-background/60 p-3 transition-colors hover:border-foreground/30 hover:bg-muted/50"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300">
                        <ShieldAlertIcon className="size-4" />
                      </span>
                      <span className="truncate text-xs font-semibold text-foreground">
                        Dokumen Darurat
                      </span>
                    </div>
                    <ChevronRightIcon className="size-4 shrink-0 text-muted-foreground" />
                  </Link>

                  <Link
                    href={me?.role === "admin" ? "/brankas" : "/ceklis"}
                    className="flex min-h-[52px] items-center justify-between gap-3 rounded-xl border bg-background/60 p-3 transition-colors hover:border-foreground/30 hover:bg-muted/50"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300">
                        <LockKeyholeIcon className="size-4" />
                      </span>
                      <span className="truncate text-xs font-semibold text-foreground">
                        {me?.role === "admin" ? "Buka Brankas PIN" : "Ceklis Administrasi"}
                      </span>
                    </div>
                    <ChevronRightIcon className="size-4 shrink-0 text-muted-foreground" />
                  </Link>
                </CardContent>
              </Card>
            </div>

            {/* Baris Bawah: Jatuh Tempo Mendatang & Aktivitas Terbaru */}
            <div className="grid grid-cols-12 gap-4">
              <Card className="col-span-12 lg:col-span-6">
                <CardHeader className="flex flex-row items-center justify-between pb-3">
                  <div className="flex items-center gap-2">
                    <CalendarClockIcon className="size-4 text-muted-foreground" />
                    <CardTitle className="text-base font-medium">
                      Jatuh Tempo Mendatang
                    </CardTitle>
                  </div>
                  <Link
                    href="/kalender"
                    className="text-xs font-medium text-muted-foreground hover:text-foreground hover:underline"
                  >
                    Lihat Semua &rarr;
                  </Link>
                </CardHeader>
                <CardContent>
                  {totalAlerts === 0 ? (
                    <div className="flex items-center gap-3 rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 dark:border-emerald-900 dark:bg-emerald-950/40">
                      <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-900 dark:text-emerald-300">
                        <CheckCircle2Icon className="size-5" />
                      </span>
                      <div>
                        <div className="text-xs font-semibold text-emerald-950 dark:text-emerald-200">
                          Tidak ada dokumen jatuh tempo.
                        </div>
                        <div className="mt-0.5 text-[11px] text-emerald-800 dark:text-emerald-400">
                          Semua dokumen dan jadwal servis keluarga dalam kondisi aman.
                        </div>
                      </div>
                    </div>
                  ) : (
                    <ul className="divide-y">
                      {overdueDocs.slice(0, 2).map((doc) => (
                        <li key={doc.id} className="flex items-center justify-between gap-2 py-2.5">
                          <div className="min-w-0">
                            <Link
                              href={`/dokumen?selected=${doc.id}`}
                              className="block truncate text-xs font-semibold text-foreground hover:underline"
                            >
                              {doc.title}
                            </Link>
                            <div className="font-mono-code text-[11px] text-destructive">
                              Lewat tempo: {doc.expiryDate}
                            </div>
                          </div>
                          <Button
                            type="button"
                            variant="outline"
                            size="xs"
                            disabled={renewingId === doc.id}
                            onClick={() => handleRenew(doc.id)}
                          >
                            {renewingId === doc.id ? "..." : "Perpanjang"}
                          </Button>
                        </li>
                      ))}
                      {dueSoonDocs.slice(0, 2).map((doc) => (
                        <li key={doc.id} className="flex items-center justify-between gap-2 py-2.5">
                          <div className="min-w-0">
                            <Link
                              href={`/dokumen?selected=${doc.id}`}
                              className="block truncate text-xs font-semibold text-foreground hover:underline"
                            >
                              {doc.title}
                            </Link>
                            <div className="font-mono-code text-[11px] text-amber-700 dark:text-amber-400">
                              Segera: {doc.expiryDate}
                            </div>
                          </div>
                          <Button
                            type="button"
                            variant="outline"
                            size="xs"
                            disabled={renewingId === doc.id}
                            onClick={() => handleRenew(doc.id)}
                          >
                            {renewingId === doc.id ? "..." : "Perpanjang"}
                          </Button>
                        </li>
                      ))}
                      {vehicleAlerts.slice(0, 2).map((alert) => (
                        <li
                          key={alert.serviceLogId}
                          className="flex items-center justify-between gap-2 py-2.5"
                        >
                          <div className="min-w-0">
                            <div className="truncate text-xs font-semibold text-foreground">
                              {alert.assetName} | {alert.categoryLabel}
                            </div>
                            <div className="font-mono-code text-[11px] text-amber-700 dark:text-amber-400">
                              Target: {alert.nextServiceDate || "-"}
                            </div>
                          </div>
                          <Button
                            variant="outline"
                            size="xs"
                            render={<Link href={`/aset/${alert.assetId}`} />}
                          >
                            Logbook
                          </Button>
                        </li>
                      ))}
                    </ul>
                  )}
                </CardContent>
              </Card>

              <Card className="col-span-12 lg:col-span-6">
                <CardHeader className="flex flex-row items-center justify-between pb-3">
                  <div className="flex items-center gap-2">
                    <HistoryIcon className="size-4 text-muted-foreground" />
                    <CardTitle className="text-base font-medium">Aktivitas Terbaru</CardTitle>
                  </div>
                  {me?.role === "admin" && (
                    <Link
                      href="/pengaturan"
                      className="text-xs font-medium text-muted-foreground hover:text-foreground hover:underline"
                    >
                      Lihat Semua &rarr;
                    </Link>
                  )}
                </CardHeader>
                <CardContent>
                  {!summaryData || summaryData.recentActivities.length === 0 ? (
                    <p className="py-3 text-xs text-muted-foreground">
                      Belum ada aktivitas terbaru yang tercatat.
                    </p>
                  ) : (
                    <ul className="divide-y">
                      {summaryData.recentActivities.slice(0, 4).map((log) => (
                        <li key={log.id} className="flex items-start justify-between gap-2 py-2.5">
                          <div className="min-w-0">
                            <div className="truncate text-xs font-medium text-foreground">
                              {ACTIVITY_ACTION_LABELS[log.action] || log.action}
                            </div>
                            <div className="truncate text-[11px] text-muted-foreground">
                              {log.targetLabel} | {log.actorName}
                            </div>
                          </div>
                          <time className="shrink-0 font-mono-code text-[11px] text-muted-foreground">
                            {formatRelativeTimeId(log.createdAt)}
                          </time>
                        </li>
                      ))}
                    </ul>
                  )}
                </CardContent>
              </Card>
            </div>
          </div>
        </>
      )}
    </AppShell>
  );
}
