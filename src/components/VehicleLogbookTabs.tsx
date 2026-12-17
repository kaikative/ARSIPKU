"use client";

import React, { useCallback, useEffect, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { QuickVehicleLogForm } from "@/components/QuickVehicleLogForm";
import { EditFuelLogDialog } from "@/components/EditFuelLogDialog";
import { VehicleQrStickerModal } from "@/components/VehicleQrStickerModal";
import { formatRupiah } from "@/lib/format";
import {
  computeVehicleFuelAnalytics,
  VEHICLE_SERVICE_CATEGORY_LABELS,
  type VehicleFuelAnalytics,
} from "@/lib/vehicles/logbook";

const VehicleFuelAnalyticsCard = dynamic(
  () =>
    import("@/components/VehicleFuelAnalyticsCard").then(
      (mod) => mod.VehicleFuelAnalyticsCard
    ),
  {
    ssr: false,
    loading: () => <div className="h-[180px] rounded-xl border bg-muted/40" />,
  }
);
import type {
  Asset,
  DocumentRecord,
  PublicFamilyMember,
  VehicleFuelLog,
  VehicleServiceLog,
} from "@/lib/types";
import type {
  VehicleCostSummary,
  VehicleMaintenanceAlert,
} from "@/lib/vehicles/logbook";

interface ServiceLogWithUrls extends VehicleServiceLog {
  receiptPreviewUrl: string | null;
  receiptDownloadUrl: string | null;
}

interface FuelLogWithUrls extends VehicleFuelLog {
  kmPerLiter: number | null;
  receiptPreviewUrl: string | null;
  receiptDownloadUrl: string | null;
}

interface VehicleLogbookTabsProps {
  asset: Asset;
  documents: DocumentRecord[];
  me: PublicFamilyMember | null;
}

export function VehicleLogbookTabs({
  asset,
  documents,
  me,
}: VehicleLogbookTabsProps) {
  const [activeTab, setActiveTab] = useState<"dokumen" | "servis" | "bbm" | "ringkasan">("dokumen");
  const [services, setServices] = useState<ServiceLogWithUrls[]>([]);
  const [fuelLogs, setFuelLogs] = useState<FuelLogWithUrls[]>([]);
  const [summary, setSummary] = useState<VehicleCostSummary | null>(null);
  const [fuelAnalytics, setFuelAnalytics] = useState<VehicleFuelAnalytics | null>(null);
  const [alerts, setAlerts] = useState<VehicleMaintenanceAlert[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [qrToken, setQrToken] = useState<string | null>(asset.qrToken);
  const [showQrModal, setShowQrModal] = useState(false);
  const [editingFuelLog, setEditingFuelLog] = useState<VehicleFuelLog | null>(null);

  // Filter servis & toggle form ringkas
  const [serviceQuery, setServiceQuery] = useState("");
  const [serviceCatFilter, setServiceCatFilter] = useState("all");
  const [showServiceForm, setShowServiceForm] = useState(false);

  const loadLogbook = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const qs = new URLSearchParams();
      if (serviceQuery.trim()) qs.set("q", serviceQuery.trim());
      if (serviceCatFilter !== "all") qs.set("category", serviceCatFilter);

      const [svcRes, fuelRes] = await Promise.all([
        fetch(`/api/assets/${asset.id}/services?${qs.toString()}`, { cache: "no-store" }),
        fetch(`/api/assets/${asset.id}/fuel`, { cache: "no-store" }),
      ]);
      if (!svcRes.ok || !fuelRes.ok) {
        throw new Error("Gagal memuat logbook kendaraan.");
      }
      const [svcData, fuelData] = await Promise.all([svcRes.json(), fuelRes.json()]);
      setServices(svcData.services || []);
      const nextFuel = fuelData.fuelLogs || [];
      setFuelLogs(nextFuel);
      setSummary(fuelData.summary || svcData.summary || null);
      setFuelAnalytics(
        fuelData.fuelAnalytics || computeVehicleFuelAnalytics(nextFuel)
      );
      setAlerts(fuelData.alerts || svcData.alerts || []);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Terjadi kesalahan memuat logbook.");
    } finally {
      setLoading(false);
    }
  }, [asset.id, serviceQuery, serviceCatFilter]);

  useEffect(() => {
    loadLogbook();
  }, [loadLogbook]);

  async function handleDeleteService(logId: string) {
    const res = await fetch(`/api/assets/${asset.id}/services/${logId}`, {
      method: "DELETE",
    });
    if (res.ok) await loadLogbook();
  }

  async function handleDeleteFuel(logId: string) {
    const res = await fetch(`/api/assets/${asset.id}/fuel/${logId}`, {
      method: "DELETE",
    });
    if (res.ok) await loadLogbook();
  }

  const isAdmin = me?.role === "admin";
  const urgentAlerts = alerts.filter((a) => a.isUrgent);

  return (
    <div className="space-y-5">
      {/* Banner Odometer, Stiker QR & Peringatan Ganda */}
      <div className="p-4 bg-muted rounded-xl border border-border flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-6 text-xs">
          <div>
            <span className="text-muted-foreground block">Odometer Terakhir</span>
            <span className="tabular-nums font-bold text-sm text-primary">
              {summary?.latestOdometerKm != null
                ? `${summary.latestOdometerKm.toLocaleString("id-ID")} km`
                : "Belum dicatat"}
            </span>
          </div>
          <div>
            <span className="text-muted-foreground block">Rata-rata Konsumsi</span>
            <span className="tabular-nums font-bold text-sm text-foreground">
              {summary?.averageKmPerLiter != null
                ? `${summary.averageKmPerLiter} km/L`
                : "Belum ada data Full Tank"}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {urgentAlerts.length > 0 && (
            <span className="text-xs font-semibold px-3 py-1.5 rounded-lg bg-amber-100 text-amber-700 dark:text-amber-400 border border-amber-300 dark:border-amber-800">
              {urgentAlerts.length} Jadwal Servis Mendekati Batas
            </span>
          )}
          <button
            type="button"
            onClick={() => setShowQrModal(true)}
            className="min-h-[44px] px-3.5 rounded-lg bg-primary text-primary-foreground text-xs font-semibold hover:bg-primary/90"
          >
            Stiker QR Kendaraan
          </button>
          {qrToken && (
            <Link
              href={`/q/${qrToken}`}
              className="min-h-[44px] inline-flex items-center px-3.5 rounded-lg border border-primary bg-card text-primary text-xs font-semibold hover:bg-background"
            >
              Catat Cepat
            </Link>
          )}
        </div>
      </div>

      {/* 4 Tab Navigasi */}
      <div role="tablist" aria-label="Menu Logbook Kendaraan" className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        {[
          { key: "dokumen", label: `Dokumen (${documents.length})` },
          { key: "servis", label: `Servis & Sparepart (${services.length})` },
          { key: "bbm", label: `Isi Bensin (${fuelLogs.length})` },
          { key: "ringkasan", label: "Ringkasan Biaya" },
        ].map((tab) => (
          <button
            key={tab.key}
            role="tab"
            type="button"
            aria-selected={activeTab === tab.key}
            onClick={() => setActiveTab(tab.key as typeof activeTab)}
            className={`min-h-[44px] px-3 py-2 rounded-lg text-xs font-semibold border transition-colors ${
              activeTab === tab.key
                ? "bg-primary text-primary-foreground border-primary"
                : "bg-card text-foreground border-border hover:bg-background"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {error && (
        <div role="alert" className="p-3 rounded-lg bg-destructive/10 border border-destructive/30 text-xs text-destructive">
          {error}
        </div>
      )}

      {/* TAB 1: DOKUMEN */}
      {activeTab === "dokumen" && (
        <div className="p-5 bg-card rounded-xl border border-border space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-foreground">Dokumen Legal Kendaraan</h3>
            <Link
              href={`/dokumen?assetId=${asset.id}&new=1`}
              className="min-h-[44px] inline-flex items-center px-3.5 rounded-lg bg-primary text-primary-foreground text-xs font-semibold"
            >
              + Tambah Dokumen
            </Link>
          </div>
          {documents.length === 0 ? (
            <p className="text-xs text-muted-foreground">
              Belum ada dokumen (BPKB, STNK, Faktur, Polis Asuransi) yang ditautkan ke kendaraan ini.
            </p>
          ) : (
            <ul className="divide-y divide-border">
              {documents.map((doc) => (
                <li key={doc.id} className="py-3 flex items-center justify-between gap-3">
                  <div>
                    <div className="text-sm font-semibold text-foreground">{doc.title}</div>
                    <div className="text-xs text-muted-foreground tabular-nums">
                      {doc.documentNumber || "Tanpa nomor"} • {doc.physicalLocation || "Lokasi fisik belum diisi"}
                    </div>
                  </div>
                  <Link
                    href={`/dokumen?selected=${doc.id}`}
                    className="min-h-[44px] inline-flex items-center px-3 rounded-lg border border-border text-xs font-semibold text-primary"
                  >
                    Lihat
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {/* TAB 2: SERVIS, OLI & SPAREPART (Mode Cepat + Toggle Rincian) */}
      {activeTab === "servis" && (
        <div className="space-y-4">
          <div className="p-4 bg-card rounded-xl border border-border flex flex-col sm:flex-row gap-2.5">
            <input
              type="search"
              value={serviceQuery}
              onChange={(e) => setServiceQuery(e.target.value)}
              placeholder="Cari sparepart, oli, aki, kampas rem, atau bengkel..."
              aria-label="Cari riwayat servis dan sparepart"
              className="flex-1 min-h-[44px] px-3 rounded-lg border border-border text-sm"
            />
            <select
              aria-label="Filter kategori servis"
              value={serviceCatFilter}
              onChange={(e) => setServiceCatFilter(e.target.value)}
              className="min-h-[44px] px-3 rounded-lg border border-border text-xs bg-card"
            >
              <option value="all">Semua Jenis Servis</option>
              {Object.entries(VEHICLE_SERVICE_CATEGORY_LABELS).map(([k, label]) => (
                <option key={k} value={k}>
                  {label}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => setShowServiceForm((v) => !v)}
              className="min-h-[44px] px-4 rounded-lg bg-primary text-primary-foreground text-xs font-semibold"
            >
              {showServiceForm ? "Tutup Form" : "+ Catat Servis / Oli"}
            </button>
          </div>

          {showServiceForm && (
            <QuickVehicleLogForm
              assetId={asset.id}
              asset={asset}
              initialPreset="oil_change"
              showPresetBar={true}
              onSuccess={async () => {
                setShowServiceForm(false);
                await loadLogbook();
              }}
            />
          )}

          {loading ? (
            <p className="text-sm text-muted-foreground">Memuat riwayat servis...</p>
          ) : services.length === 0 ? (
            <div className="p-6 bg-card rounded-xl border border-border text-sm text-muted-foreground">
              Belum ada catatan servis atau pergantian sparepart untuk kendaraan ini.
            </div>
          ) : (
            <div className="space-y-3">
              {services.map((s) => (
                <div key={s.id} className="p-4 bg-card rounded-xl border border-border space-y-2.5">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-muted text-primary">
                        {VEHICLE_SERVICE_CATEGORY_LABELS[s.category]}
                      </span>
                      <h4 className="text-sm font-bold text-foreground mt-1">{s.workshopName}</h4>
                      <div className="text-xs tabular-nums text-muted-foreground">
                        {s.serviceDate} •{" "}
                        {s.odometerKm != null ? `${s.odometerKm.toLocaleString("id-ID")} km` : "KM tidak dicatat"}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-sm font-bold tabular-nums text-foreground">
                        {formatRupiah(s.totalCost)}
                      </div>
                      {isAdmin && (
                        <button
                          type="button"
                          onClick={() => handleDeleteService(s.id)}
                          className="mt-1 min-h-[44px] px-2.5 text-xs font-semibold text-destructive"
                        >
                          Hapus
                        </button>
                      )}
                    </div>
                  </div>

                  {s.notes && (
                    <p className="text-xs text-muted-foreground bg-background px-3 py-2 rounded-lg">
                      {s.notes}
                    </p>
                  )}

                  {s.items.length > 0 && (
                    <ul className="bg-background rounded-lg p-3 space-y-1 text-xs">
                      {s.items.map((item, idx) => (
                        <li key={idx} className="flex justify-between gap-2">
                          <span>{item.name}</span>
                          <span className="tabular-nums">{formatRupiah(item.cost)}</span>
                        </li>
                      ))}
                    </ul>
                  )}

                  {(s.nextServiceDate || s.nextServiceKm != null) && (
                    <div className="text-xs text-amber-700 dark:text-amber-400 tabular-nums">
                      Target berikutnya: {s.nextServiceDate || "-"} |{" "}
                      {s.nextServiceKm != null
                        ? `${s.nextServiceKm.toLocaleString("id-ID")} km`
                        : "-"}
                    </div>
                  )}

                  {s.receiptPreviewUrl && (
                    <div className="flex gap-2">
                      <a
                        href={s.receiptPreviewUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="min-h-[44px] inline-flex items-center px-3 rounded-lg border border-border text-xs font-semibold text-primary"
                      >
                        Lihat Foto Nota
                      </a>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: RIWAYAT ISI BENSIN (BBM) */}
      {activeTab === "bbm" && (
        <div className="space-y-5">
          {fuelAnalytics && (
            <VehicleFuelAnalyticsCard
              analytics={fuelAnalytics}
              vehicleName={asset.name}
            />
          )}

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            <div className="lg:col-span-5">
              <QuickVehicleLogForm
                assetId={asset.id}
                asset={asset}
                initialPreset="fuel"
                showPresetBar={false}
                onSuccess={async () => {
                  await loadLogbook();
                }}
              />
            </div>

            <div className="lg:col-span-7 space-y-3">
              <h3 className="text-sm font-bold text-foreground">Riwayat Pengisian BBM</h3>
            {fuelLogs.length === 0 ? (
              <div className="p-6 bg-card rounded-xl border border-border text-sm text-muted-foreground">
                Belum ada catatan pengisian bensin untuk kendaraan ini.
              </div>
            ) : (
              fuelLogs.map((f) => (
                <div key={f.id} className="p-4 bg-card rounded-xl border border-border flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-bold text-foreground">{f.stationName}</span>
                      <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-muted text-primary">
                        {f.fuelType}
                      </span>
                      {f.isFullTank && (
                        <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-emerald-100 dark:bg-emerald-950/60 text-emerald-900 dark:text-emerald-300">
                          Full Tank
                        </span>
                      )}
                      {f.kmPerLiter != null && (
                        <span className="text-[11px] font-bold tabular-nums px-2 py-0.5 rounded bg-amber-100 text-amber-700 dark:text-amber-400">
                          {f.kmPerLiter} km/L
                        </span>
                      )}
                    </div>
                    <div className="text-xs tabular-nums text-muted-foreground mt-1">
                      {f.fuelDate}
                      {f.liters != null ? ` • ${f.liters} L` : ""}
                      {f.pricePerLiter != null
                        ? ` (@ ${formatRupiah(f.pricePerLiter)}/L)`
                        : ""}
                      {f.odometerKm != null ? ` • ${f.odometerKm.toLocaleString("id-ID")} km` : ""}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="text-sm font-bold tabular-nums text-foreground">
                      {formatRupiah(f.totalCost)}
                    </div>
                    {f.receiptPreviewUrl && (
                      <a
                        href={f.receiptPreviewUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="min-h-[44px] inline-flex items-center px-3 rounded-lg border border-border text-xs font-semibold text-primary"
                      >
                        Struk
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() => setEditingFuelLog(f)}
                      className="min-h-[44px] px-2.5 rounded-lg border border-border text-xs font-semibold text-primary hover:bg-muted"
                    >
                      Edit
                    </button>
                    {isAdmin && (
                      <button
                        type="button"
                        onClick={() => handleDeleteFuel(f.id)}
                        className="min-h-[44px] px-2.5 text-xs font-semibold text-destructive"
                      >
                        Hapus
                      </button>
                    )}
                  </div>
                </div>
              ))
            )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: RINGKASAN BIAYA & STATISTIK */}
      {activeTab === "ringkasan" && summary && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="p-5 bg-card rounded-xl border border-border space-y-2">
              <div className="text-xs font-semibold text-muted-foreground">Bulan Berjalan</div>
              <div className="text-xs text-muted-foreground">
                Servis & Sparepart:{" "}
                <span className="tabular-nums font-bold text-foreground">
                  {formatRupiah(summary.monthServiceCost)}
                </span>
              </div>
              <div className="text-xs text-muted-foreground">
                BBM:{" "}
                <span className="tabular-nums font-bold text-foreground">
                  {formatRupiah(summary.monthFuelCost)}
                </span>
              </div>
            </div>

            <div className="p-5 bg-card rounded-xl border border-border space-y-2">
              <div className="text-xs font-semibold text-muted-foreground">Tahun Berjalan</div>
              <div className="text-xs text-muted-foreground">
                Servis & Sparepart:{" "}
                <span className="tabular-nums font-bold text-foreground">
                  {formatRupiah(summary.yearServiceCost)}
                </span>
              </div>
              <div className="text-xs text-muted-foreground">
                BBM:{" "}
                <span className="tabular-nums font-bold text-foreground">
                  {formatRupiah(summary.yearFuelCost)}
                </span>
              </div>
            </div>

            <div className="p-5 bg-card rounded-xl border border-border space-y-2">
              <div className="text-xs font-semibold text-muted-foreground">Sepanjang Waktu</div>
              <div className="text-xs text-muted-foreground">
                Servis ({summary.totalServiceVisits}x):{" "}
                <span className="tabular-nums font-bold text-primary">
                  {formatRupiah(summary.allTimeServiceCost)}
                </span>
              </div>
              <div className="text-xs text-muted-foreground">
                BBM ({summary.totalFuelFills}x):{" "}
                <span className="tabular-nums font-bold text-primary">
                  {formatRupiah(summary.allTimeFuelCost)}
                </span>
              </div>
            </div>
          </div>

          <div className="p-5 bg-card rounded-xl border border-border space-y-3">
            <h3 className="text-sm font-bold text-foreground">Status Jadwal Servis & Ganti Oli Berikutnya</h3>
            {alerts.length === 0 ? (
              <p className="text-xs text-muted-foreground">
                Belum ada target tanggal atau target kilometer servis berikutnya yang dicatat.
              </p>
            ) : (
              <ul className="divide-y divide-border">
                {alerts.map((a) => (
                  <li key={a.serviceLogId} className="py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div>
                      <div className="font-bold text-foreground">{a.categoryLabel}</div>
                      <div className="text-muted-foreground tabular-nums">
                        Target Tanggal: {a.nextServiceDate || "-"} • Target KM:{" "}
                        {a.nextServiceKm != null
                          ? `${a.nextServiceKm.toLocaleString("id-ID")} km`
                          : "-"}
                      </div>
                    </div>
                    <span
                      className={`px-2.5 py-1 rounded font-semibold ${
                        a.isUrgent
                          ? "bg-amber-100 text-amber-700 dark:text-amber-400"
                          : "bg-muted text-muted-foreground"
                      }`}
                    >
                      {a.isUrgent ? "Segera / Lewat Jadwal" : "Masih Aman"}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}

      {showQrModal && (
        <VehicleQrStickerModal
          asset={{ ...asset, qrToken }}
          isAdmin={isAdmin}
          onClose={() => setShowQrModal(false)}
          onQrReset={(newToken) => setQrToken(newToken)}
        />
      )}

      <EditFuelLogDialog
        assetId={asset.id}
        log={editingFuelLog}
        open={Boolean(editingFuelLog)}
        onOpenChange={(open) => {
          if (!open) setEditingFuelLog(null);
        }}
        onSaved={loadLogbook}
      />
    </div>
  );
}
