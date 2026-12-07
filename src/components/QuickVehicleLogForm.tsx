"use client";

import React, { useState } from "react";
import { compressImageIfNeeded } from "@/lib/client/compressImage";
import {
  computeSmartNextSchedule,
  NEXT_SCHEDULE_PRESETS,
  VEHICLE_SERVICE_CATEGORY_LABELS,
  type NextSchedulePreset,
} from "@/lib/vehicles/logbook";
import type { VehicleServiceCategory, VehicleServiceItem } from "@/lib/types";

export type QuickLogPreset = "oil_change" | "fuel" | "repair" | "routine_service";

interface QuickVehicleLogFormProps {
  assetId: string;
  initialPreset?: QuickLogPreset;
  showPresetBar?: boolean;
  onSuccess: (message: string) => Promise<void> | void;
}

const PRESET_TABS: Array<{ key: QuickLogPreset; label: string }> = [
  { key: "oil_change", label: "Ganti Oli" },
  { key: "fuel", label: "Isi Bensin" },
  { key: "repair", label: "Perbaikan / Sparepart" },
  { key: "routine_service", label: "Servis Berkala" },
];

export function QuickVehicleLogForm({
  assetId,
  initialPreset = "oil_change",
  showPresetBar = true,
  onSuccess,
}: QuickVehicleLogFormProps) {
  const [preset, setPreset] = useState<QuickLogPreset>(initialPreset);
  const [error, setError] = useState("");

  // State Mode Cepat Servis / Oli / Perbaikan
  const [serviceDate, setServiceDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [serviceCost, setServiceCost] = useState("");
  const [serviceOdometer, setServiceOdometer] = useState("");
  const [workshopName, setWorkshopName] = useState("");
  const [serviceNotes, setServiceNotes] = useState("");
  const [nextServiceDate, setNextServiceDate] = useState("");
  const [nextServiceKm, setNextServiceKm] = useState("");
  const [serviceReceipt, setServiceReceipt] = useState<File | null>(null);
  const [showItemBreakdown, setShowItemBreakdown] = useState(false);
  const [serviceItems, setServiceItems] = useState<VehicleServiceItem[]>([
    { name: "", itemType: "oil", cost: 0 },
  ]);
  const [serviceAiMsg, setServiceAiMsg] = useState("");
  const [serviceAiBusy, setServiceAiBusy] = useState(false);
  const [savingService, setSavingService] = useState(false);

  // State Mode Cepat Isi Bensin
  const [fuelDate, setFuelDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [stationName, setStationName] = useState("");
  const [fuelType, setFuelType] = useState("Pertamax");
  const [fuelCost, setFuelCost] = useState("");
  const [fuelLiters, setFuelLiters] = useState("");
  const [fuelOdometer, setFuelOdometer] = useState("");
  const [isFullTank, setIsFullTank] = useState(false);
  const [fuelReceipt, setFuelReceipt] = useState<File | null>(null);
  const [fuelAiMsg, setFuelAiMsg] = useState("");
  const [fuelAiBusy, setFuelAiBusy] = useState(false);
  const [savingFuel, setSavingFuel] = useState(false);

  const serviceCategory: VehicleServiceCategory =
    preset === "oil_change"
      ? "oil_change"
      : preset === "repair"
        ? "repair"
        : "routine_service";

  async function handleReceiptPick(
    files: FileList | null,
    setter: (f: File | null) => void
  ) {
    if (!files || files.length === 0) return;
    setter(await compressImageIfNeeded(files[0]));
  }

  function applySmartSchedule(presetKey: NextSchedulePreset) {
    const kmNum = serviceOdometer ? Number(serviceOdometer) : null;
    const computed = computeSmartNextSchedule(
      serviceDate,
      kmNum != null && Number.isFinite(kmNum) ? kmNum : null,
      presetKey
    );
    setNextServiceDate(computed.nextServiceDate);
    if (computed.nextServiceKm != null) {
      setNextServiceKm(String(computed.nextServiceKm));
    }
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
        if (d.totalCost != null) setServiceCost(String(d.totalCost));
        if (Array.isArray(d.items) && d.items.length > 0) {
          setServiceItems(d.items);
          setShowItemBreakdown(true);
        }
        setServiceAiMsg("Draf nota bengkel terisi dari AI. Periksa kembali sebelum simpan.");
      } else {
        const d = data.draft;
        if (d.fuelDate) setFuelDate(d.fuelDate);
        if (d.stationName) setStationName(d.stationName);
        if (d.fuelType) setFuelType(d.fuelType);
        if (d.liters != null) setFuelLiters(String(d.liters));
        if (d.totalCost != null) setFuelCost(String(d.totalCost));
        if (d.odometerKm != null) setFuelOdometer(String(d.odometerKm));
        setFuelAiMsg("Draf struk SPBU terisi dari AI. Periksa kembali sebelum simpan.");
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
    setError("");
    setSavingService(true);
    try {
      const cleanItems = showItemBreakdown
        ? serviceItems
            .filter((i) => i.name.trim())
            .map((i) => ({ ...i, cost: Number(i.cost) || 0 }))
        : [];
      const itemsSum = cleanItems.reduce((s, i) => s + i.cost, 0);
      const totalCost = serviceCost ? Number(serviceCost) : itemsSum;

      const payload = {
        serviceDate,
        odometerKm: serviceOdometer ? Number(serviceOdometer) : null,
        workshopName: workshopName.trim() || "Catat Cepat",
        category: serviceCategory,
        items: cleanItems,
        totalCost,
        notes: serviceNotes,
        nextServiceDate: nextServiceDate || null,
        nextServiceKm: nextServiceKm ? Number(nextServiceKm) : null,
      };

      const fd = new FormData();
      fd.append("payload", JSON.stringify(payload));
      if (serviceReceipt) fd.append("receipt", serviceReceipt);

      const res = await fetch(`/api/assets/${assetId}/services`, {
        method: "POST",
        body: fd,
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Gagal menyimpan catatan.");
        return;
      }

      setServiceCost("");
      setServiceOdometer("");
      setWorkshopName("");
      setServiceNotes("");
      setNextServiceDate("");
      setNextServiceKm("");
      setServiceReceipt(null);
      setServiceItems([{ name: "", itemType: "oil", cost: 0 }]);
      setShowItemBreakdown(false);
      setServiceAiMsg("");
      await onSuccess(
        `Catatan ${VEHICLE_SERVICE_CATEGORY_LABELS[serviceCategory]} berhasil disimpan.`
      );
    } finally {
      setSavingService(false);
    }
  }

  async function handleSaveFuel(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setSavingFuel(true);
    try {
      const payload = {
        fuelDate,
        stationName,
        fuelType,
        totalCost: Number(fuelCost),
        liters: fuelLiters ? Number(fuelLiters) : null,
        odometerKm: fuelOdometer ? Number(fuelOdometer) : null,
        isFullTank,
        notes: "",
      };
      const fd = new FormData();
      fd.append("payload", JSON.stringify(payload));
      if (fuelReceipt) fd.append("receipt", fuelReceipt);

      const res = await fetch(`/api/assets/${assetId}/fuel`, {
        method: "POST",
        body: fd,
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Gagal menyimpan catatan BBM.");
        return;
      }

      setStationName("");
      setFuelCost("");
      setFuelLiters("");
      setFuelOdometer("");
      setIsFullTank(false);
      setFuelReceipt(null);
      setFuelAiMsg("");
      await onSuccess("Catatan isi bensin berhasil disimpan.");
    } finally {
      setSavingFuel(false);
    }
  }

  const autoItemsSum = serviceItems.reduce((sum, i) => sum + (Number(i.cost) || 0), 0);

  return (
    <div className="space-y-4">
      {showPresetBar && (
        <div
          role="group"
          aria-label="Preset Catat Cepat"
          className="grid grid-cols-2 sm:grid-cols-4 gap-2"
        >
          {PRESET_TABS.map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => {
                setPreset(tab.key);
                setError("");
              }}
              className={`min-h-[44px] px-3 py-2 rounded-lg text-xs font-semibold border transition-colors ${
                preset === tab.key
                  ? "bg-[#1E3A5F] text-white border-[#1E3A5F]"
                  : "bg-white text-[#1F2937] border-[#E5E0D8] hover:bg-[#FAF8F5]"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      )}

      {error && (
        <div role="alert" className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-[#B91C1C]">
          {error}
        </div>
      )}

      {preset === "fuel" ? (
        <form onSubmit={handleSaveFuel} className="p-5 bg-white rounded-xl border border-[#E5E0D8] space-y-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-[#1F2937]">Catat Cepat Isi Bensin (SPBU)</h3>
            <div className="flex flex-wrap gap-2">
              <label className="min-h-[44px] inline-flex items-center px-3 rounded-lg border border-[#E5E0D8] bg-[#FAF8F5] text-xs font-semibold">
                <span>{fuelReceipt ? fuelReceipt.name : "Foto Struk"}</span>
                <input
                  type="file"
                  accept="image/*,application/pdf"
                  capture="environment"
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

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="qf-cost" className="block text-xs font-semibold mb-1">
                Total Biaya (Rp)
              </label>
              <input
                id="qf-cost"
                type="number"
                min={1}
                required
                value={fuelCost}
                onChange={(e) => setFuelCost(e.target.value)}
                placeholder="250000"
                className="w-full min-h-[44px] px-3 rounded-lg border border-[#E5E0D8] text-sm font-mono-code"
              />
            </div>
            <div>
              <label htmlFor="qf-station" className="block text-xs font-semibold mb-1">
                Lokasi / Nama SPBU
              </label>
              <input
                id="qf-station"
                required
                value={stationName}
                onChange={(e) => setStationName(e.target.value)}
                placeholder="Contoh: SPBU Pertamina Kalimalang"
                className="w-full min-h-[44px] px-3 rounded-lg border border-[#E5E0D8] text-sm"
              />
            </div>
            <div>
              <label htmlFor="qf-type" className="block text-xs font-semibold mb-1">
                Jenis BBM
              </label>
              <input
                id="qf-type"
                required
                list="qf-fuel-types"
                value={fuelType}
                onChange={(e) => setFuelType(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-lg border border-[#E5E0D8] text-sm"
              />
              <datalist id="qf-fuel-types">
                <option value="Pertalite" />
                <option value="Pertamax" />
                <option value="Pertamax Turbo" />
                <option value="Dexlite" />
                <option value="Pertamina Dex" />
                <option value="Shell Super" />
              </datalist>
            </div>
            <div>
              <label htmlFor="qf-date" className="block text-xs font-semibold mb-1">
                Tanggal
              </label>
              <input
                id="qf-date"
                type="date"
                required
                value={fuelDate}
                onChange={(e) => setFuelDate(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-lg border border-[#E5E0D8] text-sm"
              />
            </div>
            <div>
              <label htmlFor="qf-liters" className="block text-xs font-semibold mb-1">
                Liter (opsional)
              </label>
              <input
                id="qf-liters"
                type="number"
                step="0.01"
                min={0}
                value={fuelLiters}
                onChange={(e) => setFuelLiters(e.target.value)}
                placeholder="20.5"
                className="w-full min-h-[44px] px-3 rounded-lg border border-[#E5E0D8] text-sm font-mono-code"
              />
            </div>
            <div>
              <label htmlFor="qf-km" className="block text-xs font-semibold mb-1">
                Odometer KM (opsional)
              </label>
              <input
                id="qf-km"
                type="number"
                min={0}
                value={fuelOdometer}
                onChange={(e) => setFuelOdometer(e.target.value)}
                placeholder="45400"
                className="w-full min-h-[44px] px-3 rounded-lg border border-[#E5E0D8] text-sm font-mono-code"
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
            <span>Isi Penuh (Full Tank) untuk hitung otomatis km/liter</span>
          </label>

          <button
            type="submit"
            disabled={savingFuel}
            className="w-full min-h-[44px] rounded-lg bg-[#1E3A5F] text-white text-xs font-semibold hover:bg-[#162C48]"
          >
            {savingFuel ? "Menyimpan..." : "Simpan Catatan BBM"}
          </button>
        </form>
      ) : (
        <form onSubmit={handleSaveService} className="p-5 bg-white rounded-xl border border-[#E5E0D8] space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-[#1F2937]">
              Catat Cepat: {VEHICLE_SERVICE_CATEGORY_LABELS[serviceCategory]}
            </h3>
            <div className="flex flex-wrap gap-2">
              <label className="min-h-[44px] inline-flex items-center px-3 rounded-lg border border-[#E5E0D8] bg-[#FAF8F5] text-xs font-semibold">
                <span>{serviceReceipt ? serviceReceipt.name : "Foto Nota"}</span>
                <input
                  type="file"
                  accept="image/*,application/pdf"
                  capture="environment"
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
            <p className="text-xs text-[#92400E] bg-amber-50 p-2 rounded border border-amber-200">
              {serviceAiMsg}
            </p>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="qs-cost" className="block text-xs font-semibold mb-1">
                Total Biaya (Rp)
              </label>
              <input
                id="qs-cost"
                type="number"
                min={0}
                required={!showItemBreakdown}
                value={serviceCost}
                onChange={(e) => setServiceCost(e.target.value)}
                placeholder={showItemBreakdown ? String(autoItemsSum) : "450000"}
                className="w-full min-h-[44px] px-3 rounded-lg border border-[#E5E0D8] text-sm font-mono-code"
              />
            </div>
            <div>
              <label htmlFor="qs-km" className="block text-xs font-semibold mb-1">
                Odometer (KM)
              </label>
              <input
                id="qs-km"
                type="number"
                min={0}
                value={serviceOdometer}
                onChange={(e) => setServiceOdometer(e.target.value)}
                placeholder="45000"
                className="w-full min-h-[44px] px-3 rounded-lg border border-[#E5E0D8] text-sm font-mono-code"
              />
            </div>
            <div>
              <label htmlFor="qs-workshop" className="block text-xs font-semibold mb-1">
                Bengkel / Tempat
              </label>
              <input
                id="qs-workshop"
                required
                value={workshopName}
                onChange={(e) => setWorkshopName(e.target.value)}
                placeholder="Contoh: Shop&Drive / Bengkel Langganan"
                className="w-full min-h-[44px] px-3 rounded-lg border border-[#E5E0D8] text-sm"
              />
            </div>
            <div>
              <label htmlFor="qs-date" className="block text-xs font-semibold mb-1">
                Tanggal
              </label>
              <input
                id="qs-date"
                type="date"
                required
                value={serviceDate}
                onChange={(e) => setServiceDate(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-lg border border-[#E5E0D8] text-sm"
              />
            </div>
          </div>

          <div>
            <label htmlFor="qs-notes" className="block text-xs font-semibold mb-1">
              Catatan Ringkas (oli, sparepart, atau keluhan)
            </label>
            <input
              id="qs-notes"
              value={serviceNotes}
              onChange={(e) => setServiceNotes(e.target.value)}
              placeholder="Contoh: Ganti oli Shell HX7 4L + filter oli"
              className="w-full min-h-[44px] px-3 rounded-lg border border-[#E5E0D8] text-sm"
            />
          </div>

          {/* Chip Pintar Jadwal Berikutnya */}
          <div className="p-3.5 rounded-xl bg-[#FAF8F5] border border-[#E5E0D8] space-y-2.5">
            <div className="text-xs font-bold text-[#1F2937]">
              Hitung Otomatis Jadwal Berikutnya (1 Klik)
            </div>
            <div className="flex flex-wrap gap-2">
              {NEXT_SCHEDULE_PRESETS.map((p) => (
                <button
                  key={p.key}
                  type="button"
                  onClick={() => applySmartSchedule(p.key)}
                  className="min-h-[44px] px-3 rounded-lg border border-[#1E3A5F] bg-white text-[#1E3A5F] text-xs font-semibold hover:bg-[#F2EFE9]"
                >
                  {p.label}
                </button>
              ))}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label htmlFor="qs-next-date" className="block text-[11px] font-semibold mb-1">
                  Target Tanggal Berikutnya
                </label>
                <input
                  id="qs-next-date"
                  type="date"
                  value={nextServiceDate}
                  onChange={(e) => setNextServiceDate(e.target.value)}
                  className="w-full min-h-[44px] px-3 rounded-lg border border-[#E5E0D8] bg-white text-xs"
                />
              </div>
              <div>
                <label htmlFor="qs-next-km" className="block text-[11px] font-semibold mb-1">
                  Target KM Berikutnya
                </label>
                <input
                  id="qs-next-km"
                  type="number"
                  min={0}
                  value={nextServiceKm}
                  onChange={(e) => setNextServiceKm(e.target.value)}
                  placeholder="50000"
                  className="w-full min-h-[44px] px-3 rounded-lg border border-[#E5E0D8] bg-white text-xs font-mono-code"
                />
              </div>
            </div>
          </div>

          {/* Toggle Rincian Multi-Item Opsional */}
          <div>
            <button
              type="button"
              onClick={() => setShowItemBreakdown((v) => !v)}
              className="min-h-[44px] text-xs font-semibold text-[#1E3A5F] underline"
            >
              {showItemBreakdown
                ? "Sembunyikan rincian per item"
                : "+ Tambah rincian per item (opsional)"}
            </button>

            {showItemBreakdown && (
              <div className="mt-2.5 space-y-2 p-3 rounded-xl bg-[#FAF8F5] border border-[#E5E0D8]">
                {serviceItems.map((item, idx) => (
                  <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                    <input
                      aria-label={`Nama item ${idx + 1}`}
                      value={item.name}
                      onChange={(e) =>
                        setServiceItems((prev) =>
                          prev.map((r, rIdx) =>
                            rIdx === idx ? { ...r, name: e.target.value } : r
                          )
                        )
                      }
                      placeholder="Nama oli / sparepart / jasa"
                      className="col-span-12 sm:col-span-6 min-h-[44px] px-2.5 rounded-lg border border-[#E5E0D8] bg-white text-xs"
                    />
                    <select
                      aria-label={`Jenis item ${idx + 1}`}
                      value={item.itemType}
                      onChange={(e) =>
                        setServiceItems((prev) =>
                          prev.map((r, rIdx) =>
                            rIdx === idx
                              ? { ...r, itemType: e.target.value as VehicleServiceItem["itemType"] }
                              : r
                          )
                        )
                      }
                      className="col-span-5 sm:col-span-3 min-h-[44px] px-2 rounded-lg border border-[#E5E0D8] bg-white text-xs"
                    >
                      <option value="oil">Oli</option>
                      <option value="sparepart">Sparepart</option>
                      <option value="labor">Jasa</option>
                      <option value="other">Lainnya</option>
                    </select>
                    <input
                      aria-label={`Biaya item ${idx + 1}`}
                      type="number"
                      min={0}
                      value={item.cost || ""}
                      onChange={(e) =>
                        setServiceItems((prev) =>
                          prev.map((r, rIdx) =>
                            rIdx === idx ? { ...r, cost: Number(e.target.value) || 0 } : r
                          )
                        )
                      }
                      placeholder="Rp"
                      className="col-span-5 sm:col-span-2 min-h-[44px] px-2 rounded-lg border border-[#E5E0D8] bg-white text-xs font-mono-code"
                    />
                    <button
                      type="button"
                      disabled={serviceItems.length === 1}
                      onClick={() =>
                        setServiceItems((prev) => prev.filter((_, rIdx) => rIdx !== idx))
                      }
                      className="col-span-2 sm:col-span-1 min-h-[44px] rounded-lg border border-[#E5E0D8] bg-white text-xs text-[#B91C1C] disabled:opacity-40"
                    >
                      Hapus
                    </button>
                  </div>
                ))}
                <button
                  type="button"
                  onClick={() =>
                    setServiceItems((prev) => [
                      ...prev,
                      { name: "", itemType: "sparepart", cost: 0 },
                    ])
                  }
                  className="min-h-[44px] px-3 rounded-lg border border-[#E5E0D8] bg-white text-xs font-semibold text-[#1E3A5F]"
                >
                  + Tambah Baris Item
                </button>
              </div>
            )}
          </div>

          <button
            type="submit"
            disabled={savingService}
            className="w-full min-h-[44px] rounded-lg bg-[#1E3A5F] text-white text-xs font-semibold hover:bg-[#162C48]"
          >
            {savingService ? "Menyimpan..." : "Simpan Catatan"}
          </button>
        </form>
      )}
    </div>
  );
}
