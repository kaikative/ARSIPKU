"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AppShell } from "@/components/AppShell";
import { PwaInstallBanner } from "@/components/PwaInstallBanner";
import {
  BinderIcon,
  CameraScanIcon,
  SearchIcon,
  ShieldAlertIcon,
  VaultIcon,
  renderNavIcon,
} from "@/components/Icons";
import {
  buildDocumentSearchUrl,
  getMobileLauncherItems,
  type NavTone,
} from "@/lib/navigation";
import type { Asset, Category, DocumentRecord, PublicFamilyMember } from "@/lib/types";
import type { VehicleMaintenanceAlert } from "@/lib/vehicles/logbook";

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
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [renewingId, setRenewingId] = useState<string | null>(null);
  const [quickSearch, setQuickSearch] = useState("");

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [meRes, docRes, catRes, assetRes, alertRes] = await Promise.all([
        fetch("/api/auth/me", { cache: "no-store" }),
        fetch("/api/documents", { cache: "no-store" }),
        fetch("/api/categories", { cache: "no-store" }),
        fetch("/api/assets", { cache: "no-store" }),
        fetch("/api/vehicles/alerts", { cache: "no-store" }),
      ]);
      if (!docRes.ok) throw new Error("Gagal memuat ringkasan ARSIPKU.");
      const [meData, docData, catData, assetData, alertData] = await Promise.all([
        meRes.json(),
        docRes.json(),
        catRes.json(),
        assetRes.json(),
        alertRes.ok ? alertRes.json() : Promise.resolve({ alerts: [] }),
      ]);
      setMe(meData.member || null);
      setDocs(docData.documents || []);
      setCategories(catData.categories || []);
      setAssets(assetData.assets || []);
      setVehicleAlerts(alertData.alerts || []);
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
            {/* Pintasan Cepat & Statistik Nyata */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="md:col-span-2 p-5 bg-white rounded-xl border border-[#E5E0D8] flex flex-col justify-between gap-4">
                <div>
                  <p className="text-xs font-semibold text-[#4B5563]">
                    Selamat datang, {me?.fullName || "Keluarga"}
                  </p>
                  <h2 className="text-lg font-bold text-[#1F2937] mt-1">
                    Bantex Digital Rumah Tangga
                  </h2>
                  <p className="text-xs text-[#4B5563] mt-1">
                    Kelola berkas penting, lokasi map fisik, dan pantau jatuh tempo STNK, SIM, PBB, hingga asuransi keluarga.
                  </p>
                </div>
                <div className="flex flex-wrap gap-2.5">
                  <Link
                    href="/dokumen?new=1"
                    className="min-h-[44px] inline-flex items-center gap-2 px-4 rounded-lg bg-[#1E3A5F] text-white text-xs font-semibold hover:bg-[#162C48]"
                  >
                    <CameraScanIcon className="w-4 h-4" />
                    <span>Scan / Tambah Dokumen</span>
                  </Link>
                  <Link
                    href="/darurat"
                    className="min-h-[44px] inline-flex items-center gap-2 px-4 rounded-lg border border-[#E5E0D8] bg-[#FAF8F5] text-[#1F2937] text-xs font-semibold hover:bg-[#F2EFE9]"
                  >
                    <ShieldAlertIcon className="w-4 h-4 text-[#B45309]" />
                    <span>Dokumen Darurat Offline</span>
                  </Link>
                  {me?.role === "admin" && (
                    <Link
                      href="/brankas"
                      className="min-h-[44px] inline-flex items-center gap-2 px-4 rounded-lg border border-[#E5E0D8] bg-white text-[#1F2937] text-xs font-semibold hover:bg-[#FAF8F5]"
                    >
                      <VaultIcon className="w-4 h-4 text-[#1E3A5F]" />
                      <span>Buka Brankas PIN</span>
                    </Link>
                  )}
                </div>
              </div>

              <div className="p-5 bg-[#F2EFE9] rounded-xl border border-[#E5E0D8] grid grid-cols-3 md:grid-cols-1 gap-3">
                <div>
                  <div className="text-xs text-[#4B5563]">Total Dokumen</div>
                  <div className="text-2xl font-bold font-mono-code text-[#1E3A5F]">{docs.length}</div>
                </div>
                <div>
                  <div className="text-xs text-[#4B5563]">Aset Terdaftar</div>
                  <div className="text-2xl font-bold font-mono-code text-[#1F2937]">{assets.length}</div>
                </div>
                <div>
                  <div className="text-xs text-[#4B5563]">Perlu Perpanjangan / Servis</div>
                  <div className="text-2xl font-bold font-mono-code text-[#B45309]">
                    {totalAlerts}
                  </div>
                </div>
              </div>
            </div>

            {vehicleAlerts.length > 0 && (
              <section className="p-5 bg-amber-50 rounded-xl border border-amber-200 space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-bold text-[#92400E]">
                    Jadwal Servis & Ganti Oli Kendaraan ({vehicleAlerts.length})
                  </h2>
                  <Link href="/aset" className="text-xs font-semibold text-[#1E3A5F] hover:underline">
                    Kelola Kendaraan
                  </Link>
                </div>
                <ul className="divide-y divide-amber-200">
                  {vehicleAlerts.map((alert) => (
                    <li key={alert.serviceLogId} className="py-2.5 flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="text-sm font-bold text-[#1F2937]">
                          {alert.assetName}{alert.plateNumber ? ` (${alert.plateNumber})` : ""} - {alert.categoryLabel}
                        </div>
                        <div className="text-xs font-mono-code text-[#92400E]">
                          Tanggal Target: {alert.nextServiceDate || "-"} | Target KM:{" "}
                          {alert.nextServiceKm != null ? `${alert.nextServiceKm.toLocaleString("id-ID")} km` : "-"}
                          {alert.latestOdometerKm != null
                            ? ` (Saat ini: ${alert.latestOdometerKm.toLocaleString("id-ID")} km)`
                            : ""}
                        </div>
                      </div>
                      <Link
                        href={`/aset/${alert.assetId}`}
                        className="min-h-[44px] inline-flex items-center px-3.5 rounded-lg bg-white border border-amber-300 text-xs font-semibold text-[#1E3A5F]"
                      >
                        Buka Logbook
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {/* Seksi Jatuh Tempo */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              <section className="p-5 bg-white rounded-xl border border-[#E5E0D8] space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-bold text-[#B91C1C]">
                    Sudah Lewat Jatuh Tempo ({overdueDocs.length})
                  </h2>
                  <Link href="/dokumen?expiryStatus=overdue" className="text-xs font-semibold text-[#1E3A5F] hover:underline">
                    Lihat Semua
                  </Link>
                </div>
                {overdueDocs.length === 0 ? (
                  <p className="text-xs text-[#4B5563] py-2">
                    Tidak ada dokumen yang melewati jatuh tempo.
                  </p>
                ) : (
                  <ul className="divide-y divide-[#E5E0D8]">
                    {overdueDocs.map((doc) => (
                      <li key={doc.id} className="py-3 flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <Link href={`/dokumen?selected=${doc.id}`} className="text-sm font-semibold text-[#1F2937] hover:underline">
                            {doc.title}
                          </Link>
                          <div className="text-xs font-mono-code text-[#B91C1C]">
                            Jatuh tempo: {doc.expiryDate}
                          </div>
                        </div>
                        <button
                          type="button"
                          disabled={renewingId === doc.id}
                          onClick={() => handleRenew(doc.id)}
                          className="min-h-[44px] px-3 rounded-lg border border-[#1E3A5F] text-[#1E3A5F] text-xs font-semibold"
                        >
                          {renewingId === doc.id ? "Memperbarui..." : "Sudah Diperpanjang"}
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </section>

              <section className="p-5 bg-white rounded-xl border border-[#E5E0D8] space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-bold text-[#92400E]">
                    Akan Jatuh Tempo 30 Hari ({dueSoonDocs.length})
                  </h2>
                  <Link href="/dokumen?expiryStatus=due_soon" className="text-xs font-semibold text-[#1E3A5F] hover:underline">
                    Lihat Semua
                  </Link>
                </div>
                {dueSoonDocs.length === 0 ? (
                  <p className="text-xs text-[#4B5563] py-2">
                    Tidak ada dokumen yang jatuh tempo dalam 30 hari ke depan.
                  </p>
                ) : (
                  <ul className="divide-y divide-[#E5E0D8]">
                    {dueSoonDocs.map((doc) => (
                      <li key={doc.id} className="py-3 flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <Link href={`/dokumen?selected=${doc.id}`} className="text-sm font-semibold text-[#1F2937] hover:underline">
                            {doc.title}
                          </Link>
                          <div className="text-xs font-mono-code text-[#92400E]">
                            Jatuh tempo: {doc.expiryDate}
                          </div>
                        </div>
                        <button
                          type="button"
                          disabled={renewingId === doc.id}
                          onClick={() => handleRenew(doc.id)}
                          className="min-h-[44px] px-3 rounded-lg border border-[#E5E0D8] text-[#1F2937] text-xs font-semibold hover:bg-[#FAF8F5]"
                        >
                          {renewingId === doc.id ? "Memperbarui..." : "Sudah Diperpanjang"}
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            </div>

            {/* Pintasan Kategori Bantex */}
            <section className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-[#1F2937]">Map Kategori Bantex</h2>
                <Link href="/kategori" className="text-xs font-semibold text-[#1E3A5F] hover:underline">
                  Kelola Kategori
                </Link>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {categories.map((cat) => {
                  const count = docs.filter((d) => d.categoryId === cat.id).length;
                  return (
                    <Link
                      key={cat.id}
                      href={`/dokumen?categoryId=${cat.id}`}
                      className="p-4 bg-white rounded-xl border border-[#E5E0D8] hover:border-[#1E3A5F] transition-colors flex flex-col justify-between min-h-[88px]"
                    >
                      <div className="text-xs font-bold text-[#1F2937]">{cat.name}</div>
                      <div className="text-xs font-mono-code text-[#4B5563] mt-2">
                        {count} berkas
                      </div>
                    </Link>
                  );
                })}
              </div>
            </section>
          </div>
        </>
      )}
    </AppShell>
  );
}
