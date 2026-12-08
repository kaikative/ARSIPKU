"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AppShell } from "@/components/AppShell";
import { PwaInstallBanner } from "@/components/PwaInstallBanner";
import {
  AssetIcon,
  BinderIcon,
  BoxArchiveIllustration,
  CalendarIcon,
  CameraScanIcon,
  CheckCircleIcon,
  ChevronRightIcon,
  ClockHistoryIcon,
  LightningIcon,
  PieUsageIcon,
  SearchIcon,
  ShieldAlertIcon,
  VaultIcon,
  getCategoryVisual,
  renderNavIcon,
} from "@/components/Icons";
import { ACTIVITY_ACTION_LABELS } from "@/lib/audit/activityLog";
import { formatBytesId, type DashboardSummaryPayload } from "@/lib/dashboard/summary";
import {
  buildDocumentSearchUrl,
  getMobileLauncherItems,
  type NavTone,
} from "@/lib/navigation";
import type { Asset, Category, DocumentRecord, PublicFamilyMember } from "@/lib/types";
import type { VehicleMaintenanceAlert } from "@/lib/vehicles/logbook";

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
  navy: "bg-[#1E3A5F] text-white",
  amber: "bg-[#FEF3C7] text-[#92400E] border border-amber-200",
  red: "bg-red-100 text-[#B91C1C] border border-red-200",
  slate: "bg-[#F2EFE9] text-[#1E3A5F] border border-[#E5E0D8]",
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

  return (
    <AppShell title="Ringkasan Keluarga" hideMobileHeader>
      {loading ? (
        <div className="p-4 md:p-0">
          <p className="text-sm text-[#4B5563]">Memuat ringkasan arsip keluarga...</p>
        </div>
      ) : error ? (
        <div className="p-4 md:p-0">
          <div role="alert" className="p-4 rounded-xl bg-red-50 border border-red-200 text-sm text-[#B91C1C]">
            {error}
          </div>
        </div>
      ) : (
        <>
          {/* Mobile Native Launcher View (< 768px) */}
          <div className="md:hidden pb-4">
            {/* Bantex Navy App Header + Quick Search */}
            <section className="bg-[#1E3A5F] text-white px-4 pt-5 pb-12 rounded-b-[28px] shadow-sm">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="w-10 h-10 rounded-xl bg-white/15 border border-white/20 flex items-center justify-center shrink-0">
                    <BinderIcon className="w-5 h-5 text-white" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-[11px] text-white/80 font-medium">
                      Halo, {me?.fullName || "Keluarga"}
                    </p>
                    <h1 className="text-base font-bold tracking-tight truncate">
                      ARSIPKU Keluarga
                    </h1>
                  </div>
                </div>
                <span className="px-2.5 py-1 rounded-full bg-white/15 border border-white/20 text-[11px] font-semibold shrink-0">
                  {me?.role === "admin" ? "Admin" : "Anggota"}
                </span>
              </div>

              <form onSubmit={handleQuickSearchSubmit} className="mt-4 flex items-center gap-2">
                <div className="flex-1 flex items-center gap-2 rounded-2xl bg-white px-3 min-h-[44px] shadow-sm">
                  <SearchIcon className="w-4 h-4 text-[#4B5563] shrink-0" />
                  <input
                    type="search"
                    value={quickSearch}
                    onChange={(e) => setQuickSearch(e.target.value)}
                    aria-label="Cari dokumen keluarga"
                    placeholder="Cari KK, STNK, akta, map..."
                    className="w-full bg-transparent text-sm text-[#1F2937] placeholder:text-[#4B5563]/70 focus:outline-none min-h-[44px]"
                  />
                </div>
                <button
                  type="submit"
                  className="min-h-[44px] px-4 rounded-2xl bg-[#B45309] text-white text-xs font-semibold hover:bg-[#92400E] shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                >
                  Cari
                </button>
              </form>
            </section>

            {/* Overlapping Real Summary Card */}
            <section aria-label="Ringkasan statistik" className="px-4 -mt-7">
              <div className="bg-white rounded-2xl border border-[#E5E0D8] shadow-sm p-3.5 grid grid-cols-3 divide-x divide-[#E5E0D8] text-center">
                <Link href="/dokumen" className="px-1 py-1 min-h-[44px] flex flex-col justify-center">
                  <span className="text-[11px] text-[#4B5563] font-medium">Dokumen</span>
                  <span className="text-lg font-bold font-mono-code text-[#1E3A5F]">
                    {docs.length}
                  </span>
                </Link>
                <Link href="/aset" className="px-1 py-1 min-h-[44px] flex flex-col justify-center">
                  <span className="text-[11px] text-[#4B5563] font-medium">Aset</span>
                  <span className="text-lg font-bold font-mono-code text-[#1F2937]">
                    {assets.length}
                  </span>
                </Link>
                <Link href="/dokumen?expiryStatus=overdue" className="px-1 py-1 min-h-[44px] flex flex-col justify-center">
                  <span className="text-[11px] text-[#4B5563] font-medium">Pengingat</span>
                  <span
                    className={`text-lg font-bold font-mono-code ${
                      totalAlerts > 0 ? "text-[#B45309]" : "text-[#1E3A5F]"
                    }`}
                  >
                    {totalAlerts}
                  </span>
                </Link>
              </div>
            </section>

            <PwaInstallBanner />

            {/* Gojek-Style 4-Column Icon Menu Launcher */}
            <section className="px-4 mt-5 space-y-2.5">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-[#1F2937]">Menu Arsip Keluarga</h2>
                <span className="text-[11px] text-[#4B5563]">Ketuk untuk buka</span>
              </div>
              <div className="bg-white rounded-2xl border border-[#E5E0D8] p-3 grid grid-cols-4 gap-y-3 gap-x-1.5">
                {launcherItems.map((item) => (
                  <Link
                    key={item.id}
                    href={item.href}
                    className="flex flex-col items-center justify-start gap-1.5 p-1.5 rounded-xl min-h-[76px] text-center hover:bg-[#FAF8F5] active:scale-[0.97] transition-transform focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A5F]"
                  >
                    <span
                      className={`w-12 h-12 rounded-2xl flex items-center justify-center shadow-sm ${
                        LAUNCHER_TONE_CLASSES[item.tone]
                      }`}
                    >
                      {renderNavIcon(item.icon, "w-5 h-5")}
                    </span>
                    <span className="text-[11px] font-semibold text-[#1F2937] leading-tight line-clamp-2">
                      {item.shortLabel}
                    </span>
                  </Link>
                ))}
              </div>
            </section>

            {/* Pengingat Penting (Overdue / Akan Jatuh Tempo / Servis) */}
            <section className="px-4 mt-5 space-y-2.5">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-[#1F2937]">
                  Pengingat Penting ({totalAlerts})
                </h2>
                <Link
                  href="/dokumen?expiryStatus=overdue"
                  className="text-xs font-semibold text-[#1E3A5F] hover:underline min-h-[32px] inline-flex items-center"
                >
                  Lihat Semua
                </Link>
              </div>

              {totalAlerts === 0 ? (
                <div className="p-4 bg-[#F2EFE9] rounded-2xl border border-[#E5E0D8] text-xs text-[#4B5563]">
                  Semua berkas dan jadwal servis kendaraan keluarga dalam kondisi aman.
                </div>
              ) : (
                <div className="space-y-2.5">
                  {overdueDocs.slice(0, 3).map((doc) => (
                    <div
                      key={doc.id}
                      className="p-3.5 bg-white rounded-2xl border border-red-200 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <span className="inline-block text-[10px] font-bold uppercase tracking-wide text-[#B91C1C] bg-red-50 px-2 py-0.5 rounded-full">
                          Lewat Tempo
                        </span>
                        <Link
                          href={`/dokumen?selected=${doc.id}`}
                          className="block text-sm font-bold text-[#1F2937] truncate mt-1"
                        >
                          {doc.title}
                        </Link>
                        <div className="text-xs font-mono-code text-[#B91C1C]">
                          {doc.expiryDate}
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={renewingId === doc.id}
                        onClick={() => handleRenew(doc.id)}
                        className="min-h-[44px] px-3 rounded-xl border border-[#1E3A5F] text-[#1E3A5F] text-xs font-semibold shrink-0"
                      >
                        {renewingId === doc.id ? "Simpan..." : "Perpanjang"}
                      </button>
                    </div>
                  ))}

                  {dueSoonDocs.slice(0, 3).map((doc) => (
                    <div
                      key={doc.id}
                      className="p-3.5 bg-white rounded-2xl border border-amber-200 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <span className="inline-block text-[10px] font-bold uppercase tracking-wide text-[#92400E] bg-[#FEF3C7] px-2 py-0.5 rounded-full">
                          Akan Jatuh Tempo
                        </span>
                        <Link
                          href={`/dokumen?selected=${doc.id}`}
                          className="block text-sm font-bold text-[#1F2937] truncate mt-1"
                        >
                          {doc.title}
                        </Link>
                        <div className="text-xs font-mono-code text-[#92400E]">
                          {doc.expiryDate}
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={renewingId === doc.id}
                        onClick={() => handleRenew(doc.id)}
                        className="min-h-[44px] px-3 rounded-xl border border-[#E5E0D8] bg-[#FAF8F5] text-[#1F2937] text-xs font-semibold shrink-0"
                      >
                        {renewingId === doc.id ? "Simpan..." : "Perpanjang"}
                      </button>
                    </div>
                  ))}

                  {vehicleAlerts.slice(0, 3).map((alert) => (
                    <div
                      key={alert.serviceLogId}
                      className="p-3.5 bg-amber-50 rounded-2xl border border-amber-200 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <span className="inline-block text-[10px] font-bold uppercase tracking-wide text-[#92400E] bg-white px-2 py-0.5 rounded-full border border-amber-200">
                          Servis Kendaraan
                        </span>
                        <div className="text-sm font-bold text-[#1F2937] truncate mt-1">
                          {alert.assetName}{alert.plateNumber ? ` (${alert.plateNumber})` : ""}
                        </div>
                        <div className="text-xs font-mono-code text-[#92400E] truncate">
                          {alert.categoryLabel} | {alert.nextServiceDate || "-"}
                        </div>
                      </div>
                      <Link
                        href={`/aset/${alert.assetId}`}
                        className="min-h-[44px] inline-flex items-center px-3 rounded-xl bg-white border border-amber-300 text-xs font-semibold text-[#1E3A5F] shrink-0"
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
              <div className="px-4 flex items-center justify-between">
                <h2 className="text-sm font-bold text-[#1F2937]">Map Kategori Bantex</h2>
                <Link
                  href="/kategori"
                  className="text-xs font-semibold text-[#1E3A5F] hover:underline min-h-[32px] inline-flex items-center"
                >
                  Kelola
                </Link>
              </div>
              <div className="flex gap-3 overflow-x-auto px-4 pb-2 snap-x">
                {categories.map((cat) => {
                  const count = docs.filter((d) => d.categoryId === cat.id).length;
                  return (
                    <Link
                      key={cat.id}
                      href={`/dokumen?categoryId=${cat.id}`}
                      className="shrink-0 w-36 snap-start p-3.5 bg-white rounded-2xl border border-[#E5E0D8] hover:border-[#1E3A5F] transition-colors flex flex-col justify-between min-h-[84px]"
                    >
                      <div className="text-xs font-bold text-[#1F2937] line-clamp-2">{cat.name}</div>
                      <div className="text-xs font-mono-code text-[#4B5563] mt-2">
                        {count} berkas
                      </div>
                    </Link>
                  );
                })}
              </div>
            </section>
          </div>

          {/* Desktop Dashboard View (>= 768px) */}
          <div className="hidden md:block space-y-6">
            {/* Hero Sapaan Modern (langsung di kanvas lembut seperti gambar referensi) */}
            <section className="px-1 pt-1 flex items-center justify-between gap-6">
              <div className="min-w-0 space-y-1.5">
                <p className="text-base font-medium text-[#64748B]">
                  Selamat datang kembali,
                </p>
                <h2 className="text-3xl font-extrabold text-[#0F172A] tracking-tight truncate">
                  {me?.fullName || "Keluarga"}
                </h2>
                <p className="text-sm text-[#64748B]">
                  Kelola dan amankan seluruh dokumen penting, aset, dan jadwal jatuh tempo keluarga di satu tempat.
                </p>
              </div>
              <BoxArchiveIllustration className="w-52 h-32 shrink-0" />
            </section>

            {/* 3 Kartu KPI Nyata */}
            <section aria-label="Ringkasan statistik utama" className="grid grid-cols-3 gap-5">
              <Link
                href="/dokumen"
                className="p-5 bg-white rounded-2xl border border-[#E2E8F0] hover:border-[#1E3A5F] transition-colors flex items-center justify-between gap-4 shadow-sm"
              >
                <div className="flex items-center gap-4 min-w-0">
                  <span className="w-12 h-12 rounded-2xl bg-blue-50 text-[#1E3A5F] flex items-center justify-center shrink-0">
                    <BinderIcon className="w-6 h-6" />
                  </span>
                  <div className="min-w-0">
                    <div className="text-xs font-medium text-[#64748B]">Total Dokumen</div>
                    <div className="text-3xl font-extrabold font-mono-code text-[#0F172A] mt-0.5">
                      {docs.length}
                    </div>
                  </div>
                </div>
                <span className="px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 text-xs font-bold shrink-0">
                  {(summaryData?.newDocumentsLast30Days ?? 0) > 0
                    ? `+${summaryData?.newDocumentsLast30Days} baru`
                    : "Terarsip"}
                </span>
              </Link>

              <Link
                href="/aset"
                className="p-5 bg-white rounded-2xl border border-[#E2E8F0] hover:border-[#1E3A5F] transition-colors flex items-center gap-4 shadow-sm"
              >
                <span className="w-12 h-12 rounded-2xl bg-indigo-50 text-indigo-700 flex items-center justify-center shrink-0">
                  <AssetIcon className="w-6 h-6" />
                </span>
                <div className="min-w-0">
                  <div className="text-xs font-medium text-[#64748B]">Aset Terdaftar</div>
                  <div className="text-3xl font-extrabold font-mono-code text-[#0F172A] mt-0.5">
                    {assets.length}
                  </div>
                  <div className="text-xs text-[#64748B] truncate mt-0.5">
                    Kendaraan, properti, elektronik
                  </div>
                </div>
              </Link>

              <Link
                href="/kalender"
                className="p-5 bg-white rounded-2xl border border-[#E2E8F0] hover:border-[#1E3A5F] transition-colors flex items-center justify-between gap-4 shadow-sm"
              >
                <div className="flex items-center gap-4 min-w-0">
                  <span className="w-12 h-12 rounded-2xl bg-amber-50 text-[#B45309] flex items-center justify-center shrink-0">
                    <CalendarIcon className="w-6 h-6" />
                  </span>
                  <div className="min-w-0">
                    <div className="text-xs font-medium text-[#64748B]">Perlu Perhatian</div>
                    <div className="text-3xl font-extrabold font-mono-code text-[#0F172A] mt-0.5">
                      {totalAlerts}
                    </div>
                    <div className="text-xs text-[#64748B] truncate mt-0.5">
                      {totalAlerts === 0
                        ? "Tidak ada yang jatuh tempo"
                        : "Dokumen atau servis mendekat"}
                    </div>
                  </div>
                </div>
                <span
                  className={`px-3 py-1 rounded-full text-xs font-bold shrink-0 ${
                    totalAlerts === 0
                      ? "bg-emerald-50 text-emerald-700"
                      : "bg-[#FEF3C7] text-[#92400E]"
                  }`}
                >
                  {totalAlerts === 0 ? "Aman" : `${totalAlerts} jadwal`}
                </span>
              </Link>
            </section>

            {/* Grid Utama 2 Kolom Asimetris (Kiri 9/12, Kanan 3/12) */}
            <div className="grid grid-cols-12 gap-6 items-start">
              {/* Kolom Kiri */}
              <div className="col-span-12 xl:col-span-9 space-y-6">
                {/* Kategori Bantex 4x2 */}
                <section className="p-5 bg-white rounded-2xl border border-[#E2E8F0] space-y-4 shadow-sm">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <BinderIcon className="w-5 h-5 text-[#1E3A5F]" />
                      <h3 className="text-base font-bold text-[#0F172A]">Kategori Bantex</h3>
                    </div>
                    <Link
                      href="/kategori"
                      className="text-xs font-semibold text-[#1E3A5F] hover:underline"
                    >
                      Kelola Kategori &rarr;
                    </Link>
                  </div>

                  <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5">
                    {categories.map((cat) => {
                      const count = docs.filter((d) => d.categoryId === cat.id).length;
                      const visual = getCategoryVisual(cat.slug);
                      const CatIcon = visual.Icon;
                      return (
                        <Link
                          key={cat.id}
                          href={`/dokumen?categoryId=${cat.id}`}
                          className="p-4 rounded-xl border border-[#E2E8F0] bg-white hover:border-[#1E3A5F] hover:bg-[#F8FAFC] transition-colors flex items-center justify-between gap-3 min-h-[84px]"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <span
                              className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${visual.boxClass}`}
                            >
                              <CatIcon className="w-5 h-5" />
                            </span>
                            <div className="min-w-0">
                              <div className="text-[13px] font-bold text-[#0F172A] leading-snug">
                                {cat.name}
                              </div>
                              <div className="text-xs font-mono-code text-[#64748B] mt-0.5">
                                {count} dokumen
                              </div>
                            </div>
                          </div>
                          <ChevronRightIcon className="w-4 h-4 text-[#94A3B8] shrink-0" />
                        </Link>
                      );
                    })}
                  </div>
                </section>

                {/* Baris Bawah: Jatuh Tempo Mendatang & Aktivitas Terbaru */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  {/* Jatuh Tempo Mendatang */}
                  <section className="p-5 bg-white rounded-2xl border border-[#E2E8F0] space-y-3 shadow-sm">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <CalendarIcon className="w-5 h-5 text-[#1E3A5F]" />
                        <h3 className="text-base font-bold text-[#0F172A]">
                          Jatuh Tempo Mendatang
                        </h3>
                      </div>
                      <Link
                        href="/kalender"
                        className="text-xs font-semibold text-[#1E3A5F] hover:underline"
                      >
                        Lihat Semua &rarr;
                      </Link>
                    </div>

                    {totalAlerts === 0 ? (
                      <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-100 flex items-center gap-3">
                        <span className="w-9 h-9 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
                          <CheckCircleIcon className="w-5 h-5" />
                        </span>
                        <div>
                          <div className="text-xs font-bold text-emerald-950">
                            Tidak ada dokumen jatuh tempo.
                          </div>
                          <div className="text-[11px] text-emerald-800 mt-0.5">
                            Semua dokumen dan jadwal servis keluarga dalam kondisi aman.
                          </div>
                        </div>
                      </div>
                    ) : (
                      <ul className="divide-y divide-[#E2E8F0]">
                        {overdueDocs.slice(0, 2).map((doc) => (
                          <li key={doc.id} className="py-2.5 flex items-center justify-between gap-2">
                            <div className="min-w-0">
                              <Link
                                href={`/dokumen?selected=${doc.id}`}
                                className="text-xs font-bold text-[#0F172A] hover:underline block truncate"
                              >
                                {doc.title}
                              </Link>
                              <div className="text-[11px] font-mono-code text-[#B91C1C]">
                                Lewat tempo: {doc.expiryDate}
                              </div>
                            </div>
                            <button
                              type="button"
                              disabled={renewingId === doc.id}
                              onClick={() => handleRenew(doc.id)}
                              className="min-h-[36px] px-2.5 rounded-lg border border-[#1E3A5F] text-[#1E3A5F] text-[11px] font-semibold shrink-0"
                            >
                              {renewingId === doc.id ? "..." : "Perpanjang"}
                            </button>
                          </li>
                        ))}
                        {dueSoonDocs.slice(0, 2).map((doc) => (
                          <li key={doc.id} className="py-2.5 flex items-center justify-between gap-2">
                            <div className="min-w-0">
                              <Link
                                href={`/dokumen?selected=${doc.id}`}
                                className="text-xs font-bold text-[#0F172A] hover:underline block truncate"
                              >
                                {doc.title}
                              </Link>
                              <div className="text-[11px] font-mono-code text-[#92400E]">
                                Segera: {doc.expiryDate}
                              </div>
                            </div>
                            <button
                              type="button"
                              disabled={renewingId === doc.id}
                              onClick={() => handleRenew(doc.id)}
                              className="min-h-[36px] px-2.5 rounded-lg border border-[#E2E8F0] text-[#0F172A] text-[11px] font-semibold shrink-0"
                            >
                              {renewingId === doc.id ? "..." : "Perpanjang"}
                            </button>
                          </li>
                        ))}
                        {vehicleAlerts.slice(0, 2).map((alert) => (
                          <li
                            key={alert.serviceLogId}
                            className="py-2.5 flex items-center justify-between gap-2"
                          >
                            <div className="min-w-0">
                              <div className="text-xs font-bold text-[#0F172A] truncate">
                                {alert.assetName} | {alert.categoryLabel}
                              </div>
                              <div className="text-[11px] font-mono-code text-[#92400E]">
                                Target: {alert.nextServiceDate || "-"}
                              </div>
                            </div>
                            <Link
                              href={`/aset/${alert.assetId}`}
                              className="min-h-[36px] inline-flex items-center px-2.5 rounded-lg border border-amber-300 bg-amber-50 text-[#92400E] text-[11px] font-semibold shrink-0"
                            >
                              Logbook
                            </Link>
                          </li>
                        ))}
                      </ul>
                    )}
                  </section>

                  {/* Aktivitas Terbaru */}
                  <section className="p-5 bg-white rounded-2xl border border-[#E2E8F0] space-y-3 shadow-sm">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <ClockHistoryIcon className="w-5 h-5 text-[#1E3A5F]" />
                        <h3 className="text-base font-bold text-[#0F172A]">Aktivitas Terbaru</h3>
                      </div>
                      {me?.role === "admin" && (
                        <Link
                          href="/pengaturan"
                          className="text-xs font-semibold text-[#1E3A5F] hover:underline"
                        >
                          Lihat Semua &rarr;
                        </Link>
                      )}
                    </div>

                    {!summaryData || summaryData.recentActivities.length === 0 ? (
                      <p className="text-xs text-[#64748B] py-3">
                        Belum ada aktivitas terbaru yang tercatat.
                      </p>
                    ) : (
                      <ul className="divide-y divide-[#E2E8F0]">
                        {summaryData.recentActivities.slice(0, 4).map((log) => (
                          <li key={log.id} className="py-2.5 flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="text-xs font-semibold text-[#0F172A] truncate">
                                {ACTIVITY_ACTION_LABELS[log.action] || log.action}
                              </div>
                              <div className="text-[11px] text-[#64748B] truncate">
                                {log.targetLabel} | {log.actorName}
                              </div>
                            </div>
                            <time className="text-[11px] font-mono-code text-[#64748B] shrink-0">
                              {formatRelativeTimeId(log.createdAt)}
                            </time>
                          </li>
                        ))}
                      </ul>
                    )}
                  </section>
                </div>
              </div>

              {/* Kolom Kanan */}
              <div className="col-span-12 xl:col-span-3 space-y-6">
                {/* Akses Cepat */}
                <section className="p-5 bg-white rounded-2xl border border-[#E2E8F0] space-y-3 shadow-sm">
                  <div className="flex items-center gap-2">
                    <LightningIcon className="w-5 h-5 text-[#1E3A5F]" />
                    <h3 className="text-base font-bold text-[#0F172A]">Akses Cepat</h3>
                  </div>
                  <div className="space-y-2.5">
                    <Link
                      href="/dokumen?new=1"
                      className="p-3 rounded-xl border border-[#E2E8F0] hover:border-[#1E3A5F] hover:bg-[#F8FAFC] transition-colors flex items-center justify-between gap-3 min-h-[54px]"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="w-9 h-9 rounded-lg bg-slate-100 text-[#1E3A5F] flex items-center justify-center shrink-0">
                          <CameraScanIcon className="w-4 h-4" />
                        </span>
                        <span className="text-xs font-bold text-[#0F172A] truncate">
                          Scan Dokumen
                        </span>
                      </div>
                      <ChevronRightIcon className="w-4 h-4 text-[#94A3B8] shrink-0" />
                    </Link>

                    <Link
                      href="/darurat"
                      className="p-3 rounded-xl border border-[#E2E8F0] hover:border-[#1E3A5F] hover:bg-[#F8FAFC] transition-colors flex items-center justify-between gap-3 min-h-[54px]"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="w-9 h-9 rounded-lg bg-blue-50 text-[#1E3A5F] flex items-center justify-center shrink-0">
                          <ShieldAlertIcon className="w-4 h-4" />
                        </span>
                        <span className="text-xs font-bold text-[#0F172A] truncate">
                          Dokumen Darurat
                        </span>
                      </div>
                      <ChevronRightIcon className="w-4 h-4 text-[#94A3B8] shrink-0" />
                    </Link>

                    {me?.role === "admin" ? (
                      <Link
                        href="/brankas"
                        className="p-3 rounded-xl border border-[#E2E8F0] hover:border-[#1E3A5F] hover:bg-[#F8FAFC] transition-colors flex items-center justify-between gap-3 min-h-[54px]"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span className="w-9 h-9 rounded-lg bg-amber-50 text-[#92400E] flex items-center justify-center shrink-0">
                            <VaultIcon className="w-4 h-4" />
                          </span>
                          <span className="text-xs font-bold text-[#0F172A] truncate">
                            Buka Brankas PIN
                          </span>
                        </div>
                        <ChevronRightIcon className="w-4 h-4 text-[#94A3B8] shrink-0" />
                      </Link>
                    ) : (
                      <Link
                        href="/ceklis"
                        className="p-3 rounded-xl border border-[#E2E8F0] hover:border-[#1E3A5F] hover:bg-[#F8FAFC] transition-colors flex items-center justify-between gap-3 min-h-[54px]"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span className="w-9 h-9 rounded-lg bg-amber-50 text-[#92400E] flex items-center justify-center shrink-0">
                            <CalendarIcon className="w-4 h-4" />
                          </span>
                          <span className="text-xs font-bold text-[#0F172A] truncate">
                            Ceklis Administrasi
                          </span>
                        </div>
                        <ChevronRightIcon className="w-4 h-4 text-[#94A3B8] shrink-0" />
                      </Link>
                    )}
                  </div>
                </section>

                {/* Ringkasan Sistem: Kapasitas Penyimpanan Nyata */}
                <section className="p-5 bg-white rounded-2xl border border-[#E2E8F0] space-y-3 shadow-sm">
                  <div className="flex items-center gap-2">
                    <PieUsageIcon className="w-5 h-5 text-[#1E3A5F]" />
                    <h3 className="text-base font-bold text-[#0F172A]">Ringkasan Sistem</h3>
                  </div>

                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-xs gap-2">
                      <span className="text-[#475569] font-medium">Kapasitas Penyimpanan</span>
                      <span className="font-mono-code font-bold text-[#0F172A]">
                        {formatBytesId(summaryData?.storageUsedBytes ?? 0)} dari{" "}
                        {formatBytesId(summaryData?.storageQuotaBytes ?? 10 * 1024 * 1024 * 1024)}
                      </span>
                    </div>
                    <div className="w-full h-2.5 rounded-full bg-[#E2E8F0] overflow-hidden">
                      <div
                        className="h-full bg-[#1E3A5F] rounded-full transition-all"
                        style={{ width: `${summaryData?.storageUsedPercent ?? 0}%` }}
                      />
                    </div>
                    <div className="flex justify-end text-xs font-mono-code font-bold text-[#475569]">
                      {summaryData?.storageUsedPercent ?? 0}%
                    </div>
                  </div>
                </section>
              </div>
            </div>
          </div>
        </>
      )}
    </AppShell>
  );
}
