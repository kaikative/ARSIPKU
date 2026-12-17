"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { AssetIcon, BinderIcon, SearchIcon } from "@/components/Icons";
import { PdfViewer } from "@/components/PdfViewer";
import { QuickVehicleLogForm } from "@/components/QuickVehicleLogForm";
import {
  VEHICLE_SERVICE_CATEGORY_LABELS,
  type VehicleCostSummary,
  type VehicleMaintenanceAlert,
} from "@/lib/vehicles/logbook";
import type { Asset, VehicleFuelLog, VehicleServiceLog } from "@/lib/types";

interface QrAsset extends Asset {
  photoUrl?: string | null;
}

interface QrServiceLog extends VehicleServiceLog {
  receiptUrl?: string | null;
}

interface QrFuelLog extends VehicleFuelLog {
  kmPerLiter: number | null;
  receiptUrl?: string | null;
}

interface QrVehicleDocument {
  id: string;
  title: string;
  documentNumber: string;
  expiryDate: string | null;
  physicalLocation: string;
  expiryStatus: "none" | "overdue" | "due_soon" | "active";
}

interface QrPayload {
  asset: QrAsset;
  summary: VehicleCostSummary;
  alerts: VehicleMaintenanceAlert[];
  serviceLogs?: QrServiceLog[];
  fuelLogs?: QrFuelLog[];
  recentServices: QrServiceLog[];
  recentFuel: QrFuelLog[];
  documents?: QrVehicleDocument[];
}

type MainTab = "quick" | "history";
type HistoryFilter = "all" | "service" | "fuel" | "docs";

export default function VehicleQuickLogPage() {
  const params = useParams<{ token: string }>();
  const router = useRouter();
  const [data, setData] = useState<QrPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFoundError, setNotFoundError] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  const [activeTab, setActiveTab] = useState<MainTab>("quick");
  const [historyFilter, setHistoryFilter] = useState<HistoryFilter>("all");
  const [searchQ, setSearchQ] = useState("");
  const [receiptPreview, setReceiptPreview] = useState<{
    url: string;
    title: string;
    mimeType?: string | null;
  } | null>(null);

  const loadVehicle = useCallback(async () => {
    setLoading(true);
    setNotFoundError("");
    try {
      const res = await fetch(`/api/vehicles/qr/${params.token}`, {
        cache: "no-store",
      });
      if (res.status === 401) {
        const nextPath = encodeURIComponent(`/q/${params.token}`);
        router.replace(`/login?next=${nextPath}`);
        return;
      }
      const body = await res.json();
      if (!res.ok) {
        setNotFoundError(
          body.error || "Stiker QR tidak ditemukan atau sudah di-reset oleh Admin Keluarga."
        );
        return;
      }
      setData(body as QrPayload);
    } catch {
      setNotFoundError("Gagal memuat data kendaraan dari stiker QR.");
    } finally {
      setLoading(false);
    }
  }, [params.token, router]);

  useEffect(() => {
    loadVehicle();
  }, [loadVehicle]);

  useEffect(() => {
    if (!receiptPreview) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setReceiptPreview(null);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [receiptPreview]);

  const allServices = useMemo(
    () => data?.serviceLogs ?? data?.recentServices ?? [],
    [data]
  );
  const allFuel = useMemo(() => data?.fuelLogs ?? data?.recentFuel ?? [], [data]);
  const allDocs = useMemo(() => data?.documents ?? [], [data]);

  const term = searchQ.trim().toLowerCase();

  const filteredServices = useMemo(() => {
    if (!term) return allServices;
    return allServices.filter((s) => {
      const text = [
        VEHICLE_SERVICE_CATEGORY_LABELS[s.category],
        s.workshopName,
        s.notes,
        s.serviceDate,
        ...s.items.map((i) => i.name),
      ]
        .join(" ")
        .toLowerCase();
      return text.includes(term);
    });
  }, [allServices, term]);

  const filteredFuel = useMemo(() => {
    if (!term) return allFuel;
    return allFuel.filter((f) => {
      const text = [f.stationName, f.fuelType, f.notes, f.fuelDate]
        .join(" ")
        .toLowerCase();
      return text.includes(term);
    });
  }, [allFuel, term]);

  const filteredDocs = useMemo(() => {
    if (!term) return allDocs;
    return allDocs.filter((d) => {
      const text = [d.title, d.documentNumber, d.physicalLocation, d.expiryDate || ""]
        .join(" ")
        .toLowerCase();
      return text.includes(term);
    });
  }, [allDocs, term]);

  if (loading) {
    return (
      <div className="min-h-screen bg-[#FAF8F5] flex items-center justify-center p-6">
        <p className="text-sm text-[#4B5563]">Membuka Catat Cepat ARSIPKU...</p>
      </div>
    );
  }

  if (notFoundError || !data) {
    return (
      <div className="min-h-screen bg-[#FAF8F5] flex items-center justify-center p-4">
        <div className="w-full max-w-md bg-white rounded-xl border border-[#E5E0D8] p-6 space-y-4">
          <h1 className="text-base font-bold text-[#B91C1C]">Stiker QR Tidak Berlaku</h1>
          <p className="text-sm text-[#4B5563]">
            {notFoundError || "Stiker QR tidak ditemukan atau sudah di-reset oleh Admin Keluarga."}
          </p>
          <Link
            href="/aset"
            className="min-h-[44px] inline-flex items-center px-4 rounded-lg bg-[#1E3A5F] text-white text-xs font-semibold"
          >
            Buka Daftar Aset Keluarga
          </Link>
        </div>
      </div>
    );
  }

  const urgentAlerts = data.alerts.filter((a) => a.isUrgent);

  return (
    <div className="min-h-screen bg-[#FAF8F5] text-[#1F2937] pb-10">
      <header className="bg-[#1E3A5F] text-white px-4 py-3.5">
        <div className="max-w-xl mx-auto flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <BinderIcon className="w-5 h-5 shrink-0" />
            <div className="min-w-0">
              <div className="text-xs opacity-80">ARSIPKU | QR Kendaraan</div>
              <h1 className="text-base font-bold truncate">{data.asset.name}</h1>
            </div>
          </div>
          <Link
            href={`/aset/${data.asset.id}`}
            className="min-h-[44px] inline-flex items-center px-3 rounded-lg bg-white/15 text-white text-xs font-semibold shrink-0"
          >
            Detail Lengkap
          </Link>
        </div>
      </header>

      <main className="max-w-xl mx-auto px-4 py-5 space-y-4">
        {/* Ringkasan Kendaraan + Foto */}
        <div className="p-4 bg-white rounded-xl border border-[#E5E0D8] flex items-center gap-3.5">
          {data.asset.photoUrl ? (
            <img
              src={data.asset.photoUrl}
              alt={data.asset.name}
              className="w-20 h-20 rounded-xl object-cover border border-[#E5E0D8] bg-[#FAF8F5] shrink-0"
            />
          ) : (
            <div
              aria-hidden="true"
              className="w-20 h-20 rounded-xl bg-[#F2EFE9] border border-[#E5E0D8] flex items-center justify-center text-[#1E3A5F] shrink-0"
            >
              <AssetIcon className="w-7 h-7" />
            </div>
          )}

          <div className="flex-1 min-w-0 grid grid-cols-2 gap-2">
            <div>
              <div className="text-[11px] text-[#4B5563]">Nomor Polisi</div>
              <div className="text-sm font-bold font-mono-code text-[#1F2937] truncate">
                {data.asset.plateNumber || "Tanpa Plat"}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-[#4B5563]">Odometer</div>
              <div className="text-sm font-bold font-mono-code text-[#1E3A5F]">
                {data.summary.latestOdometerKm != null
                  ? `${data.summary.latestOdometerKm.toLocaleString("id-ID")} km`
                  : "Belum dicatat"}
              </div>
            </div>
            <div className="col-span-2 text-[11px] font-mono-code text-[#4B5563]">
              Konsumsi rata-rata:{" "}
              <span className="font-bold text-[#1F2937]">
                {data.summary.averageKmPerLiter != null
                  ? `${data.summary.averageKmPerLiter} km/L`
                  : "-"}
              </span>{" "}
              | {allServices.length} servis | {allFuel.length} isi BBM
            </div>
          </div>
        </div>

        {urgentAlerts.length > 0 && (
          <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-[#92400E] space-y-1">
            <div className="font-bold">Pengingat Jadwal Perawatan:</div>
            {urgentAlerts.map((a) => (
              <div key={a.serviceLogId} className="font-mono-code">
                {a.categoryLabel}: Target {a.nextServiceDate || "-"} |{" "}
                {a.nextServiceKm != null ? `${a.nextServiceKm.toLocaleString("id-ID")} km` : "-"}
              </div>
            ))}
          </div>
        )}

        {/* 2 Tab Utama Mobile-First */}
        <div
          role="tablist"
          aria-label="Mode QR Kendaraan"
          className="grid grid-cols-2 gap-2 bg-[#F2EFE9] p-1 rounded-xl border border-[#E5E0D8]"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "quick"}
            onClick={() => setActiveTab("quick")}
            className={`min-h-[44px] rounded-lg text-xs font-bold transition-colors ${
              activeTab === "quick"
                ? "bg-[#1E3A5F] text-white shadow-sm"
                : "text-[#1F2937] hover:bg-white/60"
            }`}
          >
            Catat Cepat
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "history"}
            onClick={() => setActiveTab("history")}
            className={`min-h-[44px] rounded-lg text-xs font-bold transition-colors ${
              activeTab === "history"
                ? "bg-[#1E3A5F] text-white shadow-sm"
                : "text-[#1F2937] hover:bg-white/60"
            }`}
          >
            Riwayat Lengkap ({allServices.length + allFuel.length})
          </button>
        </div>

        {successMsg && (
          <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 flex flex-wrap items-center justify-between gap-2">
            <span className="font-semibold">{successMsg}</span>
            <button
              type="button"
              onClick={() => setActiveTab("history")}
              className="font-bold underline min-h-[36px]"
            >
              Lihat di Riwayat Lengkap
            </button>
          </div>
        )}

        {activeTab === "quick" ? (
          <QuickVehicleLogForm
            assetId={data.asset.id}
            initialPreset="oil_change"
            showPresetBar={true}
            onSuccess={async (msg) => {
              setSuccessMsg(msg);
              await loadVehicle();
            }}
          />
        ) : (
          <div className="space-y-4">
            {/* Pencarian & Sub-Filter Riwayat */}
            <div className="p-3.5 bg-white rounded-xl border border-[#E5E0D8] space-y-2.5">
              <div className="flex items-center gap-2 px-3 rounded-lg border border-[#E5E0D8] bg-[#FAF8F5] min-h-[44px]">
                <SearchIcon className="w-4 h-4 text-[#4B5563] shrink-0" />
                <input
                  type="search"
                  value={searchQ}
                  onChange={(e) => setSearchQ(e.target.value)}
                  aria-label="Cari riwayat sparepart, bengkel, BBM, atau dokumen"
                  placeholder="Cari vanbelt, kampas, bengkel, SPBU, STNK..."
                  className="w-full bg-transparent text-xs text-[#1F2937] focus:outline-none min-h-[44px]"
                />
              </div>
              <div className="grid grid-cols-4 gap-1.5">
                {(
                  [
                    { id: "all", label: "Semua" },
                    { id: "service", label: `Servis (${filteredServices.length})` },
                    { id: "fuel", label: `BBM (${filteredFuel.length})` },
                    { id: "docs", label: `Dok (${filteredDocs.length})` },
                  ] as const
                ).map((pill) => (
                  <button
                    key={pill.id}
                    type="button"
                    onClick={() => setHistoryFilter(pill.id)}
                    className={`min-h-[40px] px-2 rounded-lg text-[11px] font-semibold border transition-colors truncate ${
                      historyFilter === pill.id
                        ? "bg-[#1E3A5F] text-white border-[#1E3A5F]"
                        : "bg-[#FAF8F5] text-[#1F2937] border-[#E5E0D8]"
                    }`}
                  >
                    {pill.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Daftar Riwayat Servis */}
            {(historyFilter === "all" || historyFilter === "service") && (
              <section className="space-y-2.5">
                <h2 className="text-xs font-bold uppercase tracking-wide text-[#4B5563]">
                  Riwayat Servis & Penggantian Sparepart ({filteredServices.length})
                </h2>
                {filteredServices.length === 0 ? (
                  <div className="p-4 bg-white rounded-xl border border-[#E5E0D8] text-xs text-[#4B5563]">
                    Tidak ada catatan servis yang cocok.
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {filteredServices.map((s) => (
                      <div
                        key={s.id}
                        className="p-4 bg-white rounded-xl border border-[#E5E0D8] space-y-2"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="text-xs font-bold text-[#1E3A5F]">
                              {VEHICLE_SERVICE_CATEGORY_LABELS[s.category]} | {s.workshopName}
                            </div>
                            <div className="text-[11px] font-mono-code text-[#4B5563]">
                              {s.serviceDate}
                              {s.odometerKm != null ? ` | ${s.odometerKm.toLocaleString("id-ID")} km` : ""}
                            </div>
                          </div>
                          <div className="text-xs font-mono-code font-bold text-[#1F2937] shrink-0">
                            Rp {s.totalCost.toLocaleString("id-ID")}
                          </div>
                        </div>

                        {s.items.length > 0 && (
                          <ul className="bg-[#FAF8F5] rounded-lg p-2.5 space-y-1 text-[11px]">
                            {s.items.map((item, idx) => (
                              <li key={`${s.id}-${idx}`} className="flex justify-between gap-2">
                                <span className="text-[#1F2937]">{item.name}</span>
                                <span className="font-mono-code text-[#4B5563] shrink-0">
                                  Rp {item.cost.toLocaleString("id-ID")}
                                </span>
                              </li>
                            ))}
                          </ul>
                        )}

                        {(s.nextServiceDate || s.nextServiceKm != null) && (
                          <div className="text-[11px] font-mono-code text-[#92400E] bg-[#FEF3C7]/60 px-2.5 py-1.5 rounded-lg">
                            Jadwal Berikutnya: {s.nextServiceDate || "-"} |{" "}
                            {s.nextServiceKm != null
                              ? `${s.nextServiceKm.toLocaleString("id-ID")} km`
                              : "-"}
                          </div>
                        )}

                        {s.notes && <p className="text-[11px] text-[#4B5563]">{s.notes}</p>}

                        {s.receiptUrl && (
                          <button
                            type="button"
                            onClick={() =>
                              setReceiptPreview({
                                url: s.receiptUrl!,
                                title: `Nota Servis ${s.workshopName} (${s.serviceDate})`,
                                mimeType: s.receiptMimeType,
                              })
                            }
                            className="min-h-[44px] px-3.5 rounded-lg border border-[#1E3A5F] text-[#1E3A5F] text-xs font-semibold hover:bg-[#FAF8F5]"
                          >
                            Lihat Foto Nota
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </section>
            )}

            {/* Daftar Riwayat BBM */}
            {(historyFilter === "all" || historyFilter === "fuel") && (
              <section className="space-y-2.5">
                <h2 className="text-xs font-bold uppercase tracking-wide text-[#4B5563]">
                  Riwayat Pengisian BBM ({filteredFuel.length})
                </h2>
                {filteredFuel.length === 0 ? (
                  <div className="p-4 bg-white rounded-xl border border-[#E5E0D8] text-xs text-[#4B5563]">
                    Tidak ada catatan BBM yang cocok.
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {filteredFuel.map((f) => (
                      <div
                        key={f.id}
                        className="p-4 bg-white rounded-xl border border-[#E5E0D8] space-y-2"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="text-xs font-bold text-[#1F2937]">
                                {f.fuelType} | {f.stationName}
                              </span>
                              {f.isFullTank && (
                                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-900">
                                  Full Tank
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] font-mono-code text-[#4B5563]">
                              {f.fuelDate}
                              {f.liters != null ? ` | ${f.liters} L` : ""}
                              {f.pricePerLiter != null
                                ? ` (@ Rp ${f.pricePerLiter.toLocaleString("id-ID")}/L)`
                                : ""}
                              {f.odometerKm != null ? ` | ${f.odometerKm.toLocaleString("id-ID")} km` : ""}
                              {f.kmPerLiter != null ? ` | ${f.kmPerLiter} km/L` : ""}
                            </div>
                          </div>
                          <div className="text-xs font-mono-code font-bold text-[#1F2937] shrink-0">
                            Rp {f.totalCost.toLocaleString("id-ID")}
                          </div>
                        </div>
                        {f.notes && <p className="text-[11px] text-[#4B5563]">{f.notes}</p>}
                        {f.receiptUrl && (
                          <button
                            type="button"
                            onClick={() =>
                              setReceiptPreview({
                                url: f.receiptUrl!,
                                title: `Struk BBM ${f.stationName} (${f.fuelDate})`,
                                mimeType: f.receiptMimeType,
                              })
                            }
                            className="min-h-[44px] px-3.5 rounded-lg border border-[#1E3A5F] text-[#1E3A5F] text-xs font-semibold hover:bg-[#FAF8F5]"
                          >
                            Lihat Struk BBM
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </section>
            )}

            {/* Daftar Dokumen Kendaraan (Non-Brankas) */}
            {(historyFilter === "all" || historyFilter === "docs") && (
              <section className="space-y-2.5">
                <h2 className="text-xs font-bold uppercase tracking-wide text-[#4B5563]">
                  Dokumen Kendaraan Terkait ({filteredDocs.length})
                </h2>
                {filteredDocs.length === 0 ? (
                  <div className="p-4 bg-white rounded-xl border border-[#E5E0D8] text-xs text-[#4B5563]">
                    Belum ada dokumen kendaraan non-Brankas yang ditautkan ke kendaraan ini.
                  </div>
                ) : (
                  <div className="space-y-2">
                    {filteredDocs.map((doc) => (
                      <div
                        key={doc.id}
                        className="p-3.5 bg-white rounded-xl border border-[#E5E0D8] flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="text-xs font-bold text-[#1F2937] truncate">
                              {doc.title}
                            </span>
                            {doc.expiryStatus === "overdue" && (
                              <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-red-100 text-[#B91C1C]">
                                Lewat Tempo
                              </span>
                            )}
                            {doc.expiryStatus === "due_soon" && (
                              <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-[#FEF3C7] text-[#92400E]">
                                Segera Habis
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] font-mono-code text-[#4B5563]">
                            No: {doc.documentNumber || "-"} | Tempo: {doc.expiryDate || "-"}
                          </div>
                          {doc.physicalLocation && (
                            <div className="text-[11px] text-[#4B5563]">
                              Fisik: {doc.physicalLocation}
                            </div>
                          )}
                        </div>
                        <Link
                          href={`/dokumen?selected=${doc.id}`}
                          className="min-h-[44px] inline-flex items-center px-3 rounded-lg border border-[#1E3A5F] text-[#1E3A5F] text-xs font-semibold shrink-0"
                        >
                          Buka
                        </Link>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            )}
          </div>
        )}
      </main>

      {/* Modal Pratinjau Foto Nota / Struk */}
      {receiptPreview && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="qr-receipt-title"
          className="fixed inset-0 z-50 bg-black/60 flex items-end sm:items-center justify-center p-0 sm:p-4"
        >
          <div className="bg-white rounded-t-2xl sm:rounded-xl border border-[#E5E0D8] w-full max-w-lg max-h-[90dvh] flex flex-col overflow-hidden">
            <div className="flex items-center justify-between gap-2 border-b border-[#E5E0D8] px-4 py-3.5 shrink-0">
              <h2 id="qr-receipt-title" className="text-xs font-bold text-[#1F2937] truncate">
                {receiptPreview.title}
              </h2>
              <button
                type="button"
                onClick={() => setReceiptPreview(null)}
                className="min-h-[44px] px-3 rounded-lg border border-[#E5E0D8] text-xs font-semibold shrink-0"
              >
                Tutup
              </button>
            </div>
            <div className="overflow-y-auto flex-1 p-4 space-y-3">
              {receiptPreview.mimeType === "application/pdf" ? (
                <PdfViewer url={receiptPreview.url} title={receiptPreview.title} />
              ) : (
                <img
                  src={receiptPreview.url}
                  alt={receiptPreview.title}
                  className="w-full h-auto rounded-lg border border-[#E5E0D8] object-contain"
                />
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
