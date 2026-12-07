"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { AppShell } from "@/components/AppShell";
import { CameraScanIcon, ShieldAlertIcon, VaultIcon } from "@/components/Icons";
import type { Asset, Category, DocumentRecord, PublicFamilyMember } from "@/lib/types";
import type { VehicleMaintenanceAlert } from "@/lib/vehicles/logbook";

interface DashboardDoc extends DocumentRecord {
  attachmentCount: number;
  expiryStatus: "none" | "overdue" | "due_soon" | "active";
}

export default function DashboardPage() {
  const [me, setMe] = useState<PublicFamilyMember | null>(null);
  const [docs, setDocs] = useState<DashboardDoc[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [assets, setAssets] = useState<Asset[]>([]);
  const [vehicleAlerts, setVehicleAlerts] = useState<VehicleMaintenanceAlert[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [renewingId, setRenewingId] = useState<string | null>(null);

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

  const overdueDocs = docs
    .filter((d) => d.expiryStatus === "overdue")
    .sort((a, b) => (a.expiryDate || "").localeCompare(b.expiryDate || ""));
  const dueSoonDocs = docs
    .filter((d) => d.expiryStatus === "due_soon")
    .sort((a, b) => (a.expiryDate || "").localeCompare(b.expiryDate || ""));

  return (
    <AppShell title="Ringkasan Keluarga">
      {loading ? (
        <p className="text-sm text-[#4B5563]">Memuat ringkasan arsip keluarga...</p>
      ) : error ? (
        <div role="alert" className="p-4 rounded-xl bg-red-50 border border-red-200 text-sm text-[#B91C1C]">
          {error}
        </div>
      ) : (
        <div className="space-y-6">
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
                  {overdueDocs.length + dueSoonDocs.length + vehicleAlerts.length}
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
      )}
    </AppShell>
  );
}
