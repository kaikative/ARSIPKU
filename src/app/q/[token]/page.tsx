"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { ArchiveIcon, CarFrontIcon, SearchIcon } from "lucide-react";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { PageSkeleton } from "@/components/PageSkeleton";
import { EditFuelLogDialog } from "@/components/EditFuelLogDialog";
import { PdfViewer } from "@/components/PdfViewer";
import { QuickVehicleLogForm } from "@/components/QuickVehicleLogForm";
import { formatRupiah } from "@/lib/format";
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
  const [editingFuelLog, setEditingFuelLog] = useState<VehicleFuelLog | null>(null);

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
      <div className="min-h-dvh bg-background p-4 md:p-6">
        <div className="max-w-xl mx-auto">
          <PageSkeleton variant="list" />
        </div>
      </div>
    );
  }

  if (notFoundError || !data) {
    return (
      <div className="min-h-dvh bg-background flex items-center justify-center p-4">
        <div className="w-full max-w-md bg-card rounded-xl border border-border p-6 space-y-4">
          <h1 className="text-base font-bold text-destructive">Stiker QR Tidak Berlaku</h1>
          <p className="text-sm text-muted-foreground">
            {notFoundError || "Stiker QR tidak ditemukan atau sudah di-reset oleh Admin Keluarga."}
          </p>
          <Link
            href="/aset"
            className="min-h-[44px] inline-flex items-center px-4 rounded-lg bg-primary text-primary-foreground text-xs font-semibold"
          >
            Buka Daftar Aset Keluarga
          </Link>
        </div>
      </div>
    );
  }

  const urgentAlerts = data.alerts.filter((a) => a.isUrgent);

  return (
    <div className="min-h-dvh bg-background text-foreground pb-10">
      <header className="bg-primary text-primary-foreground px-4 py-3.5">
        <div className="max-w-xl mx-auto flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <ArchiveIcon className="w-5 h-5 shrink-0" aria-hidden="true" />
            <div className="min-w-0">
              <div className="text-xs opacity-80">ARSIPKU | QR Kendaraan</div>
              <h1 className="text-base font-bold truncate">{data.asset.name}</h1>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <ThemeToggle compact />
            <Link
              href={`/aset/${data.asset.id}`}
              className="min-h-[44px] inline-flex items-center px-3 rounded-lg border border-primary-foreground/20 bg-primary-foreground/15 text-primary-foreground text-xs font-semibold shrink-0"
            >
              Detail Lengkap
            </Link>
          </div>
        </div>
      </header>

      <main className="max-w-xl mx-auto px-4 py-5 space-y-4">
        {/* Ringkasan Kendaraan + Foto */}
        <div className="p-4 bg-card rounded-xl border border-border flex items-center gap-3.5">
          {data.asset.photoUrl ? (
            <img
              src={data.asset.photoUrl}
              alt={data.asset.name}
              width={80}
              height={80}
              className="w-20 h-20 rounded-xl object-cover border border-border bg-background shrink-0"
            />
          ) : (
            <div
              aria-hidden="true"
              className="w-20 h-20 rounded-xl bg-muted border border-border flex items-center justify-center text-primary shrink-0"
            >
              <CarFrontIcon className="w-7 h-7" aria-hidden="true" />
            </div>
          )}

          <div className="flex-1 min-w-0 grid grid-cols-2 gap-2">
            <div>
              <div className="text-[11px] text-muted-foreground">Nomor Polisi</div>
              <div className="text-sm font-bold tabular-nums text-foreground truncate">
                {data.asset.plateNumber || "Tanpa Plat"}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-muted-foreground">Odometer</div>
              <div className="text-sm font-bold tabular-nums text-primary">
                {data.summary.latestOdometerKm != null
                  ? `${data.summary.latestOdometerKm.toLocaleString("id-ID")} km`
                  : "Belum dicatat"}
              </div>
            </div>
            <div className="col-span-2 text-xs tabular-nums text-muted-foreground">
              Konsumsi rata-rata:{" "}
              <span className="font-semibold text-foreground">
                {data.summary.averageKmPerLiter != null
                  ? `${data.summary.averageKmPerLiter} km/L`
                  : "-"}
              </span>{" "}
              | {allServices.length} servis | {allFuel.length} isi BBM
            </div>
            <div className="col-span-2 grid grid-cols-2 gap-2 pt-2 border-t border-border">
              <div>
                <div className="text-[11px] text-muted-foreground">BBM Bulan Ini</div>
                <div className="text-xs font-semibold tabular-nums text-foreground">
                  {formatRupiah(data.summary.monthFuelCost)}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-muted-foreground">Total Biaya BBM</div>
                <div className="text-xs font-semibold tabular-nums text-foreground">
                  {formatRupiah(data.summary.allTimeFuelCost)}
                </div>
              </div>
            </div>
          </div>
        </div>

        {urgentAlerts.length > 0 && (
          <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900 text-xs text-amber-700 dark:text-amber-400 space-y-1">
            <div className="font-bold">Pengingat Jadwal Perawatan:</div>
            {urgentAlerts.map((a) => (
              <div key={a.serviceLogId} className="tabular-nums">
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
          className="grid grid-cols-2 gap-2 bg-muted p-1 rounded-xl border border-border"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "quick"}
            onClick={() => setActiveTab("quick")}
            className={`min-h-[44px] rounded-lg text-xs font-bold transition-colors ${
              activeTab === "quick"
                ? "bg-primary text-primary-foreground shadow-sm"
                : "text-foreground hover:bg-card/60"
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
                ? "bg-primary text-primary-foreground shadow-sm"
                : "text-foreground hover:bg-card/60"
            }`}
          >
            Riwayat Lengkap ({allServices.length + allFuel.length})
          </button>
        </div>

        {successMsg && (
          <div className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 text-xs text-emerald-900 dark:text-emerald-300 flex flex-wrap items-center justify-between gap-2">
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
            asset={data.asset}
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
            <div className="p-3.5 bg-card rounded-xl border border-border space-y-2.5">
              <div className="flex items-center gap-2 px-3 rounded-lg border border-border bg-background min-h-[44px] focus-within:ring-2 focus-within:ring-ring">
                <SearchIcon className="w-4 h-4 text-muted-foreground shrink-0" aria-hidden="true" />
                <input
                  type="search"
                  value={searchQ}
                  onChange={(e) => setSearchQ(e.target.value)}
                  aria-label="Cari riwayat sparepart, bengkel, BBM, atau dokumen"
                  placeholder="Cari vanbelt, kampas, bengkel, SPBU, STNK..."
                  className="w-full bg-transparent text-base md:text-sm text-foreground focus:outline-none min-h-[44px]"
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
                    className={`min-h-[44px] px-2 rounded-lg text-[11px] font-semibold border transition-colors truncate ${
                      historyFilter === pill.id
                        ? "bg-primary text-primary-foreground border-primary"
                        : "bg-background text-foreground border-border"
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
                <h2 className="text-xs font-bold uppercase tracking-wide text-muted-foreground">
                  Riwayat Servis & Penggantian Sparepart ({filteredServices.length})
                </h2>
                {filteredServices.length === 0 ? (
                  <div className="p-4 bg-card rounded-xl border border-border text-xs text-muted-foreground">
                    Tidak ada catatan servis yang cocok.
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {filteredServices.map((s) => (
                      <div
                        key={s.id}
                        className="p-4 bg-card rounded-xl border border-border space-y-2"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="text-xs font-bold text-primary">
                              {VEHICLE_SERVICE_CATEGORY_LABELS[s.category]} | {s.workshopName}
                            </div>
                            <div className="text-[11px] tabular-nums text-muted-foreground">
                              {s.serviceDate}
                              {s.odometerKm != null ? ` | ${s.odometerKm.toLocaleString("id-ID")} km` : ""}
                            </div>
                          </div>
                          <div className="text-xs tabular-nums font-bold text-foreground shrink-0">
                            {formatRupiah(s.totalCost)}
                          </div>
                        </div>

                        {s.items.length > 0 && (
                          <ul className="bg-background rounded-lg p-2.5 space-y-1 text-[11px]">
                            {s.items.map((item, idx) => (
                              <li key={`${s.id}-${idx}`} className="flex justify-between gap-2">
                                <span className="text-foreground">{item.name}</span>
                                <span className="tabular-nums text-muted-foreground shrink-0">
                                  {formatRupiah(item.cost)}
                                </span>
                              </li>
                            ))}
                          </ul>
                        )}

                        {(s.nextServiceDate || s.nextServiceKm != null) && (
                          <div className="text-[11px] tabular-nums text-amber-700 dark:text-amber-400 bg-amber-100/70 dark:bg-amber-950/50 px-2.5 py-1.5 rounded-lg">
                            Jadwal Berikutnya: {s.nextServiceDate || "-"} |{" "}
                            {s.nextServiceKm != null
                              ? `${s.nextServiceKm.toLocaleString("id-ID")} km`
                              : "-"}
                          </div>
                        )}

                        {s.notes && <p className="text-[11px] text-muted-foreground">{s.notes}</p>}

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
                            className="min-h-[44px] px-3.5 rounded-lg border border-primary text-primary text-xs font-semibold hover:bg-background"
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
                <h2 className="text-xs font-bold uppercase tracking-wide text-muted-foreground">
                  Riwayat Pengisian BBM ({filteredFuel.length})
                </h2>
                {filteredFuel.length === 0 ? (
                  <div className="p-4 bg-card rounded-xl border border-border text-xs text-muted-foreground">
                    Tidak ada catatan BBM yang cocok.
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {filteredFuel.map((f) => (
                      <div
                        key={f.id}
                        className="p-4 bg-card rounded-xl border border-border space-y-2"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="text-xs font-bold text-foreground">
                                {f.fuelType} | {f.stationName}
                              </span>
                              {f.isFullTank && (
                                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-900 dark:text-emerald-300">
                                  Full Tank
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] tabular-nums text-muted-foreground">
                              {f.fuelDate}
                              {f.liters != null ? ` | ${f.liters} L` : ""}
                              {f.pricePerLiter != null
                                ? ` (@ ${formatRupiah(f.pricePerLiter)}/L)`
                                : ""}
                              {f.odometerKm != null ? ` | ${f.odometerKm.toLocaleString("id-ID")} km` : ""}
                              {f.kmPerLiter != null ? ` | ${f.kmPerLiter} km/L` : ""}
                            </div>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <div className="text-xs tabular-nums font-bold text-foreground">
                              {formatRupiah(f.totalCost)}
                            </div>
                            <button
                              type="button"
                              onClick={() => setEditingFuelLog(f)}
                              className="min-h-[36px] px-2.5 rounded-lg border border-border text-[11px] font-semibold text-primary hover:bg-muted"
                            >
                              Edit
                            </button>
                          </div>
                        </div>
                        {f.notes && <p className="text-[11px] text-muted-foreground">{f.notes}</p>}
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
                            className="min-h-[44px] px-3.5 rounded-lg border border-primary text-primary text-xs font-semibold hover:bg-background"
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
                <h2 className="text-xs font-bold uppercase tracking-wide text-muted-foreground">
                  Dokumen Kendaraan Terkait ({filteredDocs.length})
                </h2>
                {filteredDocs.length === 0 ? (
                  <div className="p-4 bg-card rounded-xl border border-border text-xs text-muted-foreground">
                    Belum ada dokumen kendaraan non-Brankas yang ditautkan ke kendaraan ini.
                  </div>
                ) : (
                  <div className="space-y-2">
                    {filteredDocs.map((doc) => (
                      <div
                        key={doc.id}
                        className="p-3.5 bg-card rounded-xl border border-border flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="text-xs font-bold text-foreground truncate">
                              {doc.title}
                            </span>
                            {doc.expiryStatus === "overdue" && (
                              <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-destructive/15 text-destructive">
                                Lewat Tempo
                              </span>
                            )}
                            {doc.expiryStatus === "due_soon" && (
                              <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-400">
                                Segera Habis
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] tabular-nums text-muted-foreground">
                            No: {doc.documentNumber || "-"} | Tempo: {doc.expiryDate || "-"}
                          </div>
                          {doc.physicalLocation && (
                            <div className="text-[11px] text-muted-foreground">
                              Fisik: {doc.physicalLocation}
                            </div>
                          )}
                        </div>
                        <Link
                          href={`/dokumen?selected=${doc.id}`}
                          className="min-h-[44px] inline-flex items-center px-3 rounded-lg border border-primary text-primary text-xs font-semibold shrink-0"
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
      <EditFuelLogDialog
        assetId={data.asset.id}
        log={editingFuelLog}
        open={Boolean(editingFuelLog)}
        onOpenChange={(open) => {
          if (!open) setEditingFuelLog(null);
        }}
        onSaved={async () => {
          setSuccessMsg("Riwayat pengisian BBM berhasil diperbarui.");
          await loadVehicle();
        }}
      />

      {receiptPreview && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="qr-receipt-title"
          className="fixed inset-0 z-50 bg-black/60 flex items-end sm:items-center justify-center p-0 sm:p-4"
        >
          <div className="bg-card rounded-t-2xl sm:rounded-xl border border-border w-full max-w-lg max-h-[90dvh] flex flex-col overflow-hidden">
            <div className="flex items-center justify-between gap-2 border-b border-border px-4 py-3.5 shrink-0">
              <h2 id="qr-receipt-title" className="text-xs font-bold text-foreground truncate">
                {receiptPreview.title}
              </h2>
              <button
                type="button"
                onClick={() => setReceiptPreview(null)}
                className="min-h-[44px] px-3 rounded-lg border border-border text-xs font-semibold shrink-0"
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
                  className="w-full h-auto rounded-lg border border-border object-contain"
                />
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
