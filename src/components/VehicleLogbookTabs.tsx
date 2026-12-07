"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { compressImageIfNeeded } from "@/lib/client/compressImage";
import { VEHICLE_SERVICE_CATEGORY_LABELS } from "@/lib/vehicles/logbook";
import type {
  Asset,
  DocumentRecord,
  PublicFamilyMember,
  VehicleFuelLog,
  VehicleServiceCategory,
  VehicleServiceItem,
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

function formatRupiah(amount: number): string {
  return `Rp ${amount.toLocaleString("id-ID")}`;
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
  const [alerts, setAlerts] = useState<VehicleMaintenanceAlert[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Filter servis
  const [serviceQuery, setServiceQuery] = useState("");
  const [serviceCatFilter, setServiceCatFilter] = useState("all");

  // Form tambah servis
  const [showServiceForm, setShowServiceForm] = useState(false);
  const [serviceDate, setServiceDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [serviceOdometer, setServiceOdometer] = useState("");
  const [workshopName, setWorkshopName] = useState("");
  const [serviceCategory, setServiceCategory] =
    useState<VehicleServiceCategory>("oil_change");
  const [serviceItems, setServiceItems] = useState<VehicleServiceItem[]>([
    { name: "", itemType: "oil", cost: 0 },
  ]);
  const [serviceTotalOverride, setServiceTotalOverride] = useState("");
  const [serviceNotes, setServiceNotes] = useState("");
  const [nextServiceDate, setNextServiceDate] = useState("");
  const [nextServiceKm, setNextServiceKm] = useState("");
  const [serviceReceipt, setServiceReceipt] = useState<File | null>(null);
  const [serviceAiMsg, setServiceAiMsg] = useState("");
  const [serviceAiBusy, setServiceAiBusy] = useState(false);
  const [savingService, setSavingService] = useState(false);

  // Form tambah BBM
  const [fuelDate, setFuelDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [stationName, setStationName] = useState("");
  const [fuelType, setFuelType] = useState("Pertamax");
  const [fuelCost, setFuelCost] = useState("");
  const [fuelLiters, setFuelLiters] = useState("");
  const [fuelOdometer, setFuelOdometer] = useState("");
  const [isFullTank, setIsFullTank] = useState(false);
  const [fuelNotes, setFuelNotes] = useState("");
  const [fuelReceipt, setFuelReceipt] = useState<File | null>(null);
  const [fuelAiMsg, setFuelAiMsg] = useState("");
  const [fuelAiBusy, setFuelAiBusy] = useState(false);
  const [savingFuel, setSavingFuel] = useState(false);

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
      setFuelLogs(fuelData.fuelLogs || []);
      setSummary(fuelData.summary || svcData.summary || null);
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

  async function handleReceiptPick(
    files: FileList | null,
    setter: (f: File | null) => void
  ) {
    if (!files || files.length === 0) return;
    const compressed = await compressImageIfNeeded(files[0]);
    setter(compressed);
  }

  async function handleScanReceiptAi(kind: "service" | "fuel") {
    const file = kind === "service" ? serviceReceipt : fuelReceipt;
    if (!file) {
      if (kind === "service") {
        setServiceAiMsg("Pilih atau foto nota bengkel dulu sebelum scan AI.");
      } else {
        setFuelAiMsg("Pilih atau foto struk SPBU dulu sebelum scan AI.");
      }
      return;
    }

    if (kind === "service") {
      setServiceAiBusy(true);
      setServiceAiMsg("");
    } else {
      setFuelAiBusy(true);
      setFuelAiMsg("");
    }

    try {
      const fd = new FormData();
      fd.append("kind", kind);
      fd.append("file", file);
      const res = await fetch("/api/ai/extract-receipt", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) {
        const msg = data.error || "Scan AI gagal. Silakan isi data secara manual.";
        if (kind === "service") setServiceAiMsg(msg);
        else setFuelAiMsg(msg);
        return;
      }

      if (kind === "service") {
        const d = data.draft;
        if (d.serviceDate) setServiceDate(d.serviceDate);
        if (d.workshopName) setWorkshopName(d.workshopName);
        if (d.odometerKm != null) setServiceOdometer(String(d.odometerKm));
        if (d.category) setServiceCategory(d.category);
        if (Array.isArray(d.items) && d.items.length > 0) setServiceItems(d.items);
        if (d.totalCost != null) setServiceTotalOverride(String(d.totalCost));
        setServiceAiMsg("Draf nota bengkel terisi dari AI. Periksa kembali sebelum menyimpan.");
      } else {
        const d = data.draft;
        if (d.fuelDate) setFuelDate(d.fuelDate);
        if (d.stationName) setStationName(d.stationName);
        if (d.fuelType) setFuelType(d.fuelType);
        if (d.liters != null) setFuelLiters(String(d.liters));
        if (d.totalCost != null) setFuelCost(String(d.totalCost));
        if (d.odometerKm != null) setFuelOdometer(String(d.odometerKm));
        setFuelAiMsg("Draf struk SPBU terisi dari AI. Periksa kembali sebelum menyimpan.");
      }
    } catch {
      const msg = "Koneksi AI gagal. Silakan isi data secara manual.";
      if (kind === "service") setServiceAiMsg(msg);
      else setFuelAiMsg(msg);
    } finally {
      if (kind === "service") setServiceAiBusy(false);
      else setFuelAiBusy(false);
    }
  }

  async function handleSaveService(e: React.FormEvent) {
    e.preventDefault();
    setSavingService(true);
    setError("");
    try {
      const cleanItems = serviceItems
        .filter((i) => i.name.trim())
        .map((i) => ({ ...i, cost: Number(i.cost) || 0 }));
      const payload = {
        serviceDate,
        odometerKm: serviceOdometer ? Number(serviceOdometer) : null,
        workshopName,
        category: serviceCategory,
        items: cleanItems,
        totalCost: serviceTotalOverride
          ? Number(serviceTotalOverride)
          : cleanItems.reduce((s, i) => s + i.cost, 0),
        notes: serviceNotes,
        nextServiceDate: nextServiceDate || null,
        nextServiceKm: nextServiceKm ? Number(nextServiceKm) : null,
      };

      const fd = new FormData();
      fd.append("payload", JSON.stringify(payload));
      if (serviceReceipt) fd.append("receipt", serviceReceipt);

      const res = await fetch(`/api/assets/${asset.id}/services`, {
        method: "POST",
        body: fd,
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Gagal menyimpan catatan servis.");
        return;
      }

      setWorkshopName("");
      setServiceOdometer("");
      setServiceItems([{ name: "", itemType: "oil", cost: 0 }]);
      setServiceTotalOverride("");
      setServiceNotes("");
      setNextServiceDate("");
      setNextServiceKm("");
      setServiceReceipt(null);
      setServiceAiMsg("");
      setShowServiceForm(false);
      await loadLogbook();
    } finally {
      setSavingService(false);
    }
  }

  async function handleSaveFuel(e: React.FormEvent) {
    e.preventDefault();
    setSavingFuel(true);
    setError("");
    try {
      const payload = {
        fuelDate,
        stationName,
        fuelType,
        totalCost: Number(fuelCost),
        liters: fuelLiters ? Number(fuelLiters) : null,
        odometerKm: fuelOdometer ? Number(fuelOdometer) : null,
        isFullTank,
        notes: fuelNotes,
      };
      const fd = new FormData();
      fd.append("payload", JSON.stringify(payload));
      if (fuelReceipt) fd.append("receipt", fuelReceipt);

      const res = await fetch(`/api/assets/${asset.id}/fuel`, {
        method: "POST",
        body: fd,
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Gagal menyimpan catatan isi bensin.");
        return;
      }

      setStationName("");
      setFuelCost("");
      setFuelLiters("");
      setFuelOdometer("");
      setIsFullTank(false);
      setFuelNotes("");
      setFuelReceipt(null);
      setFuelAiMsg("");
      await loadLogbook();
    } finally {
      setSavingFuel(false);
    }
  }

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
  const autoItemsSum = serviceItems.reduce((sum, i) => sum + (Number(i.cost) || 0), 0);

  return (
    <div className="space-y-5">
      {/* Banner Odometer & Peringatan Ganda */}
      <div className="p-4 bg-[#F2EFE9] rounded-xl border border-[#E5E0D8] flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-6 text-xs">
          <div>
            <span className="text-[#4B5563] block">Odometer Terakhir</span>
            <span className="font-mono-code font-bold text-sm text-[#1E3A5F]">
              {summary?.latestOdometerKm != null
                ? `${summary.latestOdometerKm.toLocaleString("id-ID")} km`
                : "Belum dicatat"}
            </span>
          </div>
          <div>
            <span className="text-[#4B5563] block">Rata-rata Konsumsi</span>
            <span className="font-mono-code font-bold text-sm text-[#1F2937]">
              {summary?.averageKmPerLiter != null
                ? `${summary.averageKmPerLiter} km/L`
                : "Belum ada data Full Tank"}
            </span>
          </div>
        </div>
        {urgentAlerts.length > 0 && (
          <div className="text-xs font-semibold px-3 py-1.5 rounded-lg bg-amber-100 text-[#92400E] border border-amber-300">
            {urgentAlerts.length} Jadwal Servis / Ganti Oli Mendekati Batas
          </div>
        )}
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
                ? "bg-[#1E3A5F] text-white border-[#1E3A5F]"
                : "bg-white text-[#1F2937] border-[#E5E0D8] hover:bg-[#FAF8F5]"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {error && (
        <div role="alert" className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-[#B91C1C]">
          {error}
        </div>
      )}

      {/* TAB 1: DOKUMEN */}
      {activeTab === "dokumen" && (
        <div className="p-5 bg-white rounded-xl border border-[#E5E0D8] space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-[#1F2937]">Dokumen Legal Kendaraan</h3>
            <Link
              href={`/dokumen?assetId=${asset.id}&new=1`}
              className="min-h-[44px] inline-flex items-center px-3.5 rounded-lg bg-[#1E3A5F] text-white text-xs font-semibold"
            >
              + Tambah Dokumen
            </Link>
          </div>
          {documents.length === 0 ? (
            <p className="text-xs text-[#4B5563]">
              Belum ada dokumen (BPKB, STNK, Faktur, Polis Asuransi) yang ditautkan ke kendaraan ini.
            </p>
          ) : (
            <ul className="divide-y divide-[#E5E0D8]">
              {documents.map((doc) => (
                <li key={doc.id} className="py-3 flex items-center justify-between gap-3">
                  <div>
                    <div className="text-sm font-semibold text-[#1F2937]">{doc.title}</div>
                    <div className="text-xs text-[#4B5563] font-mono-code">
                      {doc.documentNumber || "Tanpa nomor"} • {doc.physicalLocation || "Lokasi fisik belum diisi"}
                    </div>
                  </div>
                  <Link
                    href={`/dokumen?selected=${doc.id}`}
                    className="min-h-[44px] inline-flex items-center px-3 rounded-lg border border-[#E5E0D8] text-xs font-semibold text-[#1E3A5F]"
                  >
                    Lihat
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {/* TAB 2: SERVIS, OLI & SPAREPART */}
      {activeTab === "servis" && (
        <div className="space-y-4">
          <div className="p-4 bg-white rounded-xl border border-[#E5E0D8] flex flex-col sm:flex-row gap-2.5">
            <input
              type="search"
              value={serviceQuery}
              onChange={(e) => setServiceQuery(e.target.value)}
              placeholder="Cari sparepart, oli, aki, kampas rem, atau bengkel..."
              aria-label="Cari riwayat servis dan sparepart"
              className="flex-1 min-h-[44px] px-3 rounded-lg border border-[#E5E0D8] text-sm"
            />
            <select
              aria-label="Filter kategori servis"
              value={serviceCatFilter}
              onChange={(e) => setServiceCatFilter(e.target.value)}
              className="min-h-[44px] px-3 rounded-lg border border-[#E5E0D8] text-xs bg-white"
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
              className="min-h-[44px] px-4 rounded-lg bg-[#1E3A5F] text-white text-xs font-semibold"
            >
              {showServiceForm ? "Tutup Form" : "+ Catat Servis / Sparepart"}
            </button>
          </div>

          {showServiceForm && (
            <form onSubmit={handleSaveService} className="p-5 bg-white rounded-xl border border-[#1E3A5F] space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-[#1F2937]">Catat Kunjungan Bengkel / Ganti Oli</h3>
                <div className="flex flex-wrap gap-2">
                  <label className="min-h-[44px] inline-flex items-center px-3 rounded-lg border border-[#E5E0D8] bg-[#FAF8F5] text-xs font-semibold">
                    <span>{serviceReceipt ? serviceReceipt.name : "Foto / Pilih Nota"}</span>
                    <input
                      type="file"
                      accept="image/*,application/pdf"
                      className="sr-only"
                      onChange={(e) => handleReceiptPick(e.target.files, setServiceReceipt)}
                    />
                  </label>
                  <button
                    type="button"
                    disabled={serviceAiBusy}
                    onClick={() => handleScanReceiptAi("service")}
                    className="min-h-[44px] px-3 rounded-lg border border-[#B45309] bg-amber-50 text-[#92400E] text-xs font-semibold"
                  >
                    {serviceAiBusy ? "Membaca..." : "Scan Nota AI"}
                  </button>
                </div>
              </div>

              {serviceAiMsg && (
                <p className="text-xs text-[#92400E] bg-amber-50 p-2.5 rounded border border-amber-200">
                  {serviceAiMsg}
                </p>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="svc-date" className="block text-xs font-semibold mb-1">
                    Tanggal Servis
                  </label>
                  <input
                    id="svc-date"
                    type="date"
                    required
                    value={serviceDate}
                    onChange={(e) => setServiceDate(e.target.value)}
                    className="w-full min-h-[44px] px-3 rounded-lg border border-[#E5E0D8] text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="svc-km" className="block text-xs font-semibold mb-1">
                    Odometer (KM)
                  </label>
                  <input
                    id="svc-km"
                    type="number"
                    min={0}
                    value={serviceOdometer}
                    onChange={(e) => setServiceOdometer(e.target.value)}
                    placeholder="Contoh: 45000"
                    className="w-full min-h-[44px] px-3 rounded-lg border border-[#E5E0D8] text-sm font-mono-code"
                  />
                </div>
                <div>
                  <label htmlFor="svc-workshop" className="block text-xs font-semibold mb-1">
                    Nama Bengkel / Tempat
                  </label>
                  <input
                    id="svc-workshop"
                    required
                    value={workshopName}
                    onChange={(e) => setWorkshopName(e.target.value)}
                    placeholder="Contoh: Auto2000 Bekasi / Shop&Drive"
                    className="w-full min-h-[44px] px-3 rounded-lg border border-[#E5E0D8] text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="svc-cat" className="block text-xs font-semibold mb-1">
                    Kategori Servis
                  </label>
                  <select
                    id="svc-cat"
                    value={serviceCategory}
                    onChange={(e) => setServiceCategory(e.target.value as VehicleServiceCategory)}
                    className="w-full min-h-[44px] px-3 rounded-lg border border-[#E5E0D8] text-sm bg-white"
                  >
                    {Object.entries(VEHICLE_SERVICE_CATEGORY_LABELS).map(([k, label]) => (
                      <option key={k} value={k}>
                        {label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Daftar Multi-Item Sparepart & Pekerjaan */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-[#1F2937]">
                    Rincian Oli, Sparepart & Jasa
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setServiceItems((prev) => [
                        ...prev,
                        { name: "", itemType: "sparepart", cost: 0 },
                      ])
                    }
                    className="min-h-[44px] px-3 rounded-lg border border-[#E5E0D8] text-xs font-semibold text-[#1E3A5F]"
                  >
                    + Tambah Baris Item
                  </button>
                </div>
                {serviceItems.map((item, idx) => (
                  <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                    <input
                      aria-label={`Nama item ${idx + 1}`}
                      value={item.name}
                      onChange={(e) =>
                        setServiceItems((prev) =>
                          prev.map((row, rIdx) =>
                            rIdx === idx ? { ...row, name: e.target.value } : row
                          )
                        )
                      }
                      placeholder="Misal: Oli TMO 4L / Filter Oli / Kampas Rem"
                      className="col-span-12 sm:col-span-6 min-h-[44px] px-3 rounded-lg border border-[#E5E0D8] text-xs"
                    />
                    <select
                      aria-label={`Jenis item ${idx + 1}`}
                      value={item.itemType}
                      onChange={(e) =>
                        setServiceItems((prev) =>
                          prev.map((row, rIdx) =>
                            rIdx === idx
                              ? { ...row, itemType: e.target.value as VehicleServiceItem["itemType"] }
                              : row
                          )
                        )
                      }
                      className="col-span-5 sm:col-span-3 min-h-[44px] px-2 rounded-lg border border-[#E5E0D8] text-xs bg-white"
                    >
                      <option value="oil">Oli / Cairan</option>
                      <option value="sparepart">Sparepart</option>
                      <option value="labor">Jasa Servis</option>
                      <option value="other">Lainnya</option>
                    </select>
                    <input
                      aria-label={`Biaya item ${idx + 1}`}
                      type="number"
                      min={0}
                      value={item.cost || ""}
                      onChange={(e) =>
                        setServiceItems((prev) =>
                          prev.map((row, rIdx) =>
                            rIdx === idx ? { ...row, cost: Number(e.target.value) || 0 } : row
                          )
                        )
                      }
                      placeholder="Rp"
                      className="col-span-5 sm:col-span-2 min-h-[44px] px-2 rounded-lg border border-[#E5E0D8] text-xs font-mono-code"
                    />
                    <button
                      type="button"
                      disabled={serviceItems.length === 1}
                      onClick={() =>
                        setServiceItems((prev) => prev.filter((_, rIdx) => rIdx !== idx))
                      }
                      className="col-span-2 sm:col-span-1 min-h-[44px] rounded-lg border border-[#E5E0D8] text-xs text-[#B91C1C] disabled:opacity-40"
                    >
                      Hapus
                    </button>
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label htmlFor="svc-total" className="block text-xs font-semibold mb-1">
                    Total Biaya (otomatis: {formatRupiah(autoItemsSum)})
                  </label>
                  <input
                    id="svc-total"
                    type="number"
                    min={0}
                    value={serviceTotalOverride}
                    onChange={(e) => setServiceTotalOverride(e.target.value)}
                    placeholder={String(autoItemsSum)}
                    className="w-full min-h-[44px] px-3 rounded-lg border border-[#E5E0D8] text-sm font-mono-code"
                  />
                </div>
                <div>
                  <label htmlFor="svc-next-date" className="block text-xs font-semibold mb-1">
                    Jadwal Servis Berikutnya (Tanggal)
                  </label>
                  <input
                    id="svc-next-date"
                    type="date"
                    value={nextServiceDate}
                    onChange={(e) => setNextServiceDate(e.target.value)}
                    className="w-full min-h-[44px] px-3 rounded-lg border border-[#E5E0D8] text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="svc-next-km" className="block text-xs font-semibold mb-1">
                    Target KM Berikutnya
                  </label>
                  <input
                    id="svc-next-km"
                    type="number"
                    min={0}
                    value={nextServiceKm}
                    onChange={(e) => setNextServiceKm(e.target.value)}
                    placeholder="Contoh: 50000"
                    className="w-full min-h-[44px] px-3 rounded-lg border border-[#E5E0D8] text-sm font-mono-code"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="svc-notes" className="block text-xs font-semibold mb-1">
                  Catatan Tambahan
                </label>
                <textarea
                  id="svc-notes"
                  rows={2}
                  value={serviceNotes}
                  onChange={(e) => setServiceNotes(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[#E5E0D8] text-sm"
                />
              </div>

              <button
                type="submit"
                disabled={savingService}
                className="min-h-[44px] px-5 rounded-lg bg-[#1E3A5F] text-white text-xs font-semibold"
              >
                {savingService ? "Menyimpan..." : "Simpan Riwayat Servis"}
              </button>
            </form>
          )}

          {loading ? (
            <p className="text-sm text-[#4B5563]">Memuat riwayat servis...</p>
          ) : services.length === 0 ? (
            <div className="p-6 bg-white rounded-xl border border-[#E5E0D8] text-sm text-[#4B5563]">
              Belum ada catatan servis atau pergantian sparepart untuk kendaraan ini.
            </div>
          ) : (
            <div className="space-y-3">
              {services.map((s) => (
                <div key={s.id} className="p-4 bg-white rounded-xl border border-[#E5E0D8] space-y-2.5">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-[#F2EFE9] text-[#1E3A5F]">
                        {VEHICLE_SERVICE_CATEGORY_LABELS[s.category]}
                      </span>
                      <h4 className="text-sm font-bold text-[#1F2937] mt-1">{s.workshopName}</h4>
                      <div className="text-xs font-mono-code text-[#4B5563]">
                        {s.serviceDate} •{" "}
                        {s.odometerKm != null ? `${s.odometerKm.toLocaleString("id-ID")} km` : "KM tidak dicatat"}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-sm font-bold font-mono-code text-[#1F2937]">
                        {formatRupiah(s.totalCost)}
                      </div>
                      {isAdmin && (
                        <button
                          type="button"
                          onClick={() => handleDeleteService(s.id)}
                          className="mt-1 min-h-[44px] px-2.5 text-xs font-semibold text-[#B91C1C]"
                        >
                          Hapus
                        </button>
                      )}
                    </div>
                  </div>

                  {s.items.length > 0 && (
                    <ul className="bg-[#FAF8F5] rounded-lg p-3 space-y-1 text-xs">
                      {s.items.map((item, idx) => (
                        <li key={idx} className="flex justify-between gap-2">
                          <span>{item.name}</span>
                          <span className="font-mono-code">{formatRupiah(item.cost)}</span>
                        </li>
                      ))}
                    </ul>
                  )}

                  {(s.nextServiceDate || s.nextServiceKm != null) && (
                    <div className="text-xs text-[#92400E] font-mono-code">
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
                        className="min-h-[44px] inline-flex items-center px-3 rounded-lg border border-[#E5E0D8] text-xs font-semibold text-[#1E3A5F]"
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
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <form onSubmit={handleSaveFuel} className="lg:col-span-5 p-5 bg-white rounded-xl border border-[#E5E0D8] space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-[#1F2937]">Catat Isi Bensin (SPBU)</h3>
              <div className="flex gap-2">
                <label className="min-h-[44px] inline-flex items-center px-3 rounded-lg border border-[#E5E0D8] bg-[#FAF8F5] text-xs font-semibold">
                  <span>{fuelReceipt ? fuelReceipt.name : "Foto Struk"}</span>
                  <input
                    type="file"
                    accept="image/*,application/pdf"
                    className="sr-only"
                    onChange={(e) => handleReceiptPick(e.target.files, setFuelReceipt)}
                  />
                </label>
                <button
                  type="button"
                  disabled={fuelAiBusy}
                  onClick={() => handleScanReceiptAi("fuel")}
                  className="min-h-[44px] px-3 rounded-lg border border-[#B45309] bg-amber-50 text-[#92400E] text-xs font-semibold"
                >
                  {fuelAiBusy ? "Membaca..." : "Scan Struk AI"}
                </button>
              </div>
            </div>

            {fuelAiMsg && (
              <p className="text-xs text-[#92400E] bg-amber-50 p-2 rounded border border-amber-200">
                {fuelAiMsg}
              </p>
            )}

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label htmlFor="fuel-date" className="block text-xs font-semibold mb-1">
                  Tanggal
                </label>
                <input
                  id="fuel-date"
                  type="date"
                  required
                  value={fuelDate}
                  onChange={(e) => setFuelDate(e.target.value)}
                  className="w-full min-h-[44px] px-3 rounded-lg border border-[#E5E0D8] text-sm"
                />
              </div>
              <div>
                <label htmlFor="fuel-type" className="block text-xs font-semibold mb-1">
                  Jenis BBM
                </label>
                <input
                  id="fuel-type"
                  required
                  list="fuel-type-list"
                  value={fuelType}
                  onChange={(e) => setFuelType(e.target.value)}
                  className="w-full min-h-[44px] px-3 rounded-lg border border-[#E5E0D8] text-sm"
                />
                <datalist id="fuel-type-list">
                  <option value="Pertalite" />
                  <option value="Pertamax" />
                  <option value="Pertamax Turbo" />
                  <option value="Dexlite" />
                  <option value="Pertamina Dex" />
                  <option value="Shell Super" />
                  <option value="BP 92" />
                </datalist>
              </div>
            </div>

            <div>
              <label htmlFor="fuel-station" className="block text-xs font-semibold mb-1">
                Lokasi / Nama SPBU
              </label>
              <input
                id="fuel-station"
                required
                value={stationName}
                onChange={(e) => setStationName(e.target.value)}
                placeholder="Contoh: SPBU Pertamina Kalimalang"
                className="w-full min-h-[44px] px-3 rounded-lg border border-[#E5E0D8] text-sm"
              />
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div>
                <label htmlFor="fuel-cost" className="block text-xs font-semibold mb-1">
                  Total (Rp)
                </label>
                <input
                  id="fuel-cost"
                  type="number"
                  min={1}
                  required
                  value={fuelCost}
                  onChange={(e) => setFuelCost(e.target.value)}
                  placeholder="250000"
                  className="w-full min-h-[44px] px-2.5 rounded-lg border border-[#E5E0D8] text-sm font-mono-code"
                />
              </div>
              <div>
                <label htmlFor="fuel-liters" className="block text-xs font-semibold mb-1">
                  Liter (ops.)
                </label>
                <input
                  id="fuel-liters"
                  type="number"
                  step="0.01"
                  min={0}
                  value={fuelLiters}
                  onChange={(e) => setFuelLiters(e.target.value)}
                  placeholder="20.5"
                  className="w-full min-h-[44px] px-2.5 rounded-lg border border-[#E5E0D8] text-sm font-mono-code"
                />
              </div>
              <div>
                <label htmlFor="fuel-km" className="block text-xs font-semibold mb-1">
                  KM (ops.)
                </label>
                <input
                  id="fuel-km"
                  type="number"
                  min={0}
                  value={fuelOdometer}
                  onChange={(e) => setFuelOdometer(e.target.value)}
                  placeholder="45400"
                  className="w-full min-h-[44px] px-2.5 rounded-lg border border-[#E5E0D8] text-sm font-mono-code"
                />
              </div>
            </div>

            <label className="flex items-center gap-2 text-xs font-semibold min-h-[44px]">
              <input
                type="checkbox"
                checked={isFullTank}
                onChange={(e) => setIsFullTank(e.target.checked)}
                className="w-4 h-4"
              />
              <span>Isi Penuh (Full Tank) untuk hitung km/liter</span>
            </label>

            <button
              type="submit"
              disabled={savingFuel}
              className="w-full min-h-[44px] rounded-lg bg-[#1E3A5F] text-white text-xs font-semibold"
            >
              {savingFuel ? "Menyimpan..." : "Simpan Catatan BBM"}
            </button>
          </form>

          <div className="lg:col-span-7 space-y-3">
            <h3 className="text-sm font-bold text-[#1F2937]">Riwayat Pengisian BBM</h3>
            {fuelLogs.length === 0 ? (
              <div className="p-6 bg-white rounded-xl border border-[#E5E0D8] text-sm text-[#4B5563]">
                Belum ada catatan pengisian bensin untuk kendaraan ini.
              </div>
            ) : (
              fuelLogs.map((f) => (
                <div key={f.id} className="p-4 bg-white rounded-xl border border-[#E5E0D8] flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-bold text-[#1F2937]">{f.stationName}</span>
                      <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-[#F2EFE9] text-[#1E3A5F]">
                        {f.fuelType}
                      </span>
                      {f.isFullTank && (
                        <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-emerald-100 text-emerald-900">
                          Full Tank
                        </span>
                      )}
                      {f.kmPerLiter != null && (
                        <span className="text-[11px] font-bold font-mono-code px-2 py-0.5 rounded bg-amber-100 text-[#92400E]">
                          {f.kmPerLiter} km/L
                        </span>
                      )}
                    </div>
                    <div className="text-xs font-mono-code text-[#4B5563] mt-1">
                      {f.fuelDate}
                      {f.liters != null ? ` • ${f.liters} L` : ""}
                      {f.odometerKm != null ? ` • ${f.odometerKm.toLocaleString("id-ID")} km` : ""}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="text-sm font-bold font-mono-code text-[#1F2937]">
                      {formatRupiah(f.totalCost)}
                    </div>
                    {f.receiptPreviewUrl && (
                      <a
                        href={f.receiptPreviewUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="min-h-[44px] inline-flex items-center px-3 rounded-lg border border-[#E5E0D8] text-xs font-semibold text-[#1E3A5F]"
                      >
                        Struk
                      </a>
                    )}
                    {isAdmin && (
                      <button
                        type="button"
                        onClick={() => handleDeleteFuel(f.id)}
                        className="min-h-[44px] px-2.5 text-xs font-semibold text-[#B91C1C]"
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
      )}

      {/* TAB 4: RINGKASAN BIAYA & STATISTIK */}
      {activeTab === "ringkasan" && summary && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="p-5 bg-white rounded-xl border border-[#E5E0D8] space-y-2">
              <div className="text-xs font-semibold text-[#4B5563]">Bulan Berjalan</div>
              <div className="text-xs text-[#4B5563]">
                Servis & Sparepart:{" "}
                <span className="font-mono-code font-bold text-[#1F2937]">
                  {formatRupiah(summary.monthServiceCost)}
                </span>
              </div>
              <div className="text-xs text-[#4B5563]">
                BBM:{" "}
                <span className="font-mono-code font-bold text-[#1F2937]">
                  {formatRupiah(summary.monthFuelCost)}
                </span>
              </div>
            </div>

            <div className="p-5 bg-white rounded-xl border border-[#E5E0D8] space-y-2">
              <div className="text-xs font-semibold text-[#4B5563]">Tahun Berjalan</div>
              <div className="text-xs text-[#4B5563]">
                Servis & Sparepart:{" "}
                <span className="font-mono-code font-bold text-[#1F2937]">
                  {formatRupiah(summary.yearServiceCost)}
                </span>
              </div>
              <div className="text-xs text-[#4B5563]">
                BBM:{" "}
                <span className="font-mono-code font-bold text-[#1F2937]">
                  {formatRupiah(summary.yearFuelCost)}
                </span>
              </div>
            </div>

            <div className="p-5 bg-white rounded-xl border border-[#E5E0D8] space-y-2">
              <div className="text-xs font-semibold text-[#4B5563]">Sepanjang Waktu</div>
              <div className="text-xs text-[#4B5563]">
                Servis ({summary.totalServiceVisits}x):{" "}
                <span className="font-mono-code font-bold text-[#1E3A5F]">
                  {formatRupiah(summary.allTimeServiceCost)}
                </span>
              </div>
              <div className="text-xs text-[#4B5563]">
                BBM ({summary.totalFuelFills}x):{" "}
                <span className="font-mono-code font-bold text-[#1E3A5F]">
                  {formatRupiah(summary.allTimeFuelCost)}
                </span>
              </div>
            </div>
          </div>

          <div className="p-5 bg-white rounded-xl border border-[#E5E0D8] space-y-3">
            <h3 className="text-sm font-bold text-[#1F2937]">Status Jadwal Servis & Ganti Oli Berikutnya</h3>
            {alerts.length === 0 ? (
              <p className="text-xs text-[#4B5563]">
                Belum ada target tanggal atau target kilometer servis berikutnya yang dicatat.
              </p>
            ) : (
              <ul className="divide-y divide-[#E5E0D8]">
                {alerts.map((a) => (
                  <li key={a.serviceLogId} className="py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div>
                      <div className="font-bold text-[#1F2937]">{a.categoryLabel}</div>
                      <div className="text-[#4B5563] font-mono-code">
                        Target Tanggal: {a.nextServiceDate || "-"} • Target KM:{" "}
                        {a.nextServiceKm != null
                          ? `${a.nextServiceKm.toLocaleString("id-ID")} km`
                          : "-"}
                      </div>
                    </div>
                    <span
                      className={`px-2.5 py-1 rounded font-semibold ${
                        a.isUrgent
                          ? "bg-amber-100 text-[#92400E]"
                          : "bg-[#F2EFE9] text-[#4B5563]"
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
    </div>
  );
}
