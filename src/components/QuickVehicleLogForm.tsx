"use client";

import React, { useEffect, useMemo, useState } from "react";
import { compressImageIfNeeded } from "@/lib/client/compressImage";
import {
  computeFuelLitersFromCost,
  computeSmartNextSchedule,
  DEFAULT_FUEL_PRICE_PRESETS,
  NEXT_SCHEDULE_PRESETS,
  QUICK_FUEL_AMOUNTS,
  VEHICLE_SERVICE_CATEGORY_LABELS,
  type NextSchedulePreset,
} from "@/lib/vehicles/logbook";
import type {
  FuelPricePreset,
  VehicleServiceCategory,
  VehicleServiceItem,
} from "@/lib/types";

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
  const [fuelPresets, setFuelPresets] = useState<FuelPricePreset[]>(() => {
    const now = new Date().toISOString();
    return DEFAULT_FUEL_PRICE_PRESETS.map((p, idx) => ({
      id: `default-${idx + 1}`,
      name: p.name,
      pricePerLiter: p.pricePerLiter,
      sortOrder: p.sortOrder,
      createdAt: now,
      updatedAt: now,
    }));
  });
  const [fuelType, setFuelType] = useState("Pertamax");
  const [fuelCost, setFuelCost] = useState("");
  const [fuelLiters, setFuelLiters] = useState("");
  const [manualLitersOverride, setManualLitersOverride] = useState(false);
  const [fuelOdometer, setFuelOdometer] = useState("");
  const [isFullTank, setIsFullTank] = useState(false);
  const [fuelReceipt, setFuelReceipt] = useState<File | null>(null);
  const [fuelAiMsg, setFuelAiMsg] = useState("");
  const [fuelAiBusy, setFuelAiBusy] = useState(false);
  const [savingFuel, setSavingFuel] = useState(false);

  // Panel Atur Harga BBM
  const [showFuelManager, setShowFuelManager] = useState(false);
  const [presetEdits, setPresetEdits] = useState<Record<string, { name: string; price: string }>>({});
  const [newPresetName, setNewPresetName] = useState("");
  const [newPresetPrice, setNewPresetPrice] = useState("");
  const [presetBusy, setPresetBusy] = useState(false);
  const [presetFeedback, setPresetFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(
    null
  );

  useEffect(() => {
    let active = true;
    fetch("/api/vehicles/fuel-presets", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data || !Array.isArray(data.presets) || data.presets.length === 0) {
          return;
        }
        setFuelPresets(data.presets);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const map: Record<string, { name: string; price: string }> = {};
    for (const p of fuelPresets) {
      map[p.id] = { name: p.name, price: String(p.pricePerLiter) };
    }
    setPresetEdits(map);
  }, [fuelPresets]);

  const selectedFuelPreset = useMemo(
    () =>
      fuelPresets.find(
        (p) => p.name.trim().toLowerCase() === fuelType.trim().toLowerCase()
      ) ?? null,
    [fuelPresets, fuelType]
  );

  const autoLitersPreview = useMemo(
    () => computeFuelLitersFromCost(Number(fuelCost), selectedFuelPreset?.pricePerLiter),
    [fuelCost, selectedFuelPreset]
  );

  function syncLitersIfAuto(
    nextCostStr: string,
    nextFuelName: string,
    override: boolean,
    presetsList: FuelPricePreset[] = fuelPresets
  ) {
    if (override) return;
    const preset = presetsList.find(
      (p) => p.name.trim().toLowerCase() === nextFuelName.trim().toLowerCase()
    );
    const calc = computeFuelLitersFromCost(Number(nextCostStr), preset?.pricePerLiter);
    setFuelLiters(calc != null ? String(calc) : "");
  }

  function handleSelectFuelType(nextName: string) {
    setFuelType(nextName);
    syncLitersIfAuto(fuelCost, nextName, manualLitersOverride);
  }

  function handleChangeFuelCost(nextCostStr: string) {
    setFuelCost(nextCostStr);
    syncLitersIfAuto(nextCostStr, fuelType, manualLitersOverride);
  }

  async function handleAddFuelPreset() {
    setPresetFeedback(null);
    const name = newPresetName.trim();
    const price = Number(newPresetPrice);
    if (name.length < 2 || !Number.isFinite(price) || price < 100) {
      setPresetFeedback({ type: "err", text: "Isi nama BBM dan harga per liter (minimal Rp 100)." });
      return;
    }
    setPresetBusy(true);
    try {
      const res = await fetch("/api/vehicles/fuel-presets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, pricePerLiter: Math.round(price) }),
      });
      const data = await res.json();
      if (!res.ok) {
        setPresetFeedback({ type: "err", text: data.error || "Gagal menambah jenis BBM." });
        return;
      }
      setFuelPresets(data.presets);
      setNewPresetName("");
      setNewPresetPrice("");
      setFuelType(data.preset.name);
      syncLitersIfAuto(fuelCost, data.preset.name, manualLitersOverride, data.presets);
      setPresetFeedback({ type: "ok", text: `${data.preset.name} ditambahkan.` });
    } finally {
      setPresetBusy(false);
    }
  }

  async function handleUpdateFuelPreset(presetItem: FuelPricePreset) {
    setPresetFeedback(null);
    const edit = presetEdits[presetItem.id];
    if (!edit) return;
    const nextName = edit.name.trim();
    const nextPrice = Number(edit.price);
    if (nextName.length < 2 || !Number.isFinite(nextPrice) || nextPrice < 100) {
      setPresetFeedback({ type: "err", text: "Nama BBM minimal 2 huruf dan harga minimal Rp 100." });
      return;
    }
    setPresetBusy(true);
    try {
      const res = await fetch(`/api/vehicles/fuel-presets/${presetItem.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: nextName, pricePerLiter: Math.round(nextPrice) }),
      });
      const data = await res.json();
      if (!res.ok) {
        setPresetFeedback({ type: "err", text: data.error || "Gagal memperbarui harga BBM." });
        return;
      }
      setFuelPresets(data.presets);
      const wasSelected =
        presetItem.name.trim().toLowerCase() === fuelType.trim().toLowerCase();
      const activeName = wasSelected ? data.preset.name : fuelType;
      if (wasSelected) setFuelType(activeName);
      syncLitersIfAuto(fuelCost, activeName, manualLitersOverride, data.presets);
      setPresetFeedback({ type: "ok", text: `Harga ${data.preset.name} diperbarui.` });
    } finally {
      setPresetBusy(false);
    }
  }

  async function handleDeleteFuelPreset(presetItem: FuelPricePreset) {
    setPresetFeedback(null);
    setPresetBusy(true);
    try {
      const res = await fetch(`/api/vehicles/fuel-presets/${presetItem.id}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok) {
        setPresetFeedback({ type: "err", text: data.error || "Gagal menghapus jenis BBM." });
        return;
      }
      setFuelPresets(data.presets);
      if (
        presetItem.name.trim().toLowerCase() === fuelType.trim().toLowerCase() &&
        data.presets.length > 0
      ) {
        const fallbackName = data.presets[0].name;
        setFuelType(fallbackName);
        syncLitersIfAuto(fuelCost, fallbackName, manualLitersOverride, data.presets);
      }
      setPresetFeedback({ type: "ok", text: `${presetItem.name} dihapus.` });
    } finally {
      setPresetBusy(false);
    }
  }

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
        const nextDate = d.fuelDate || fuelDate;
        const nextType = d.fuelType || fuelType;
        const nextCostStr = d.totalCost != null ? String(d.totalCost) : fuelCost;
        if (d.fuelDate) setFuelDate(nextDate);
        if (d.stationName) setStationName(d.stationName);
        if (d.fuelType) setFuelType(nextType);
        if (d.totalCost != null) setFuelCost(nextCostStr);
        if (d.liters != null) {
          setFuelLiters(String(d.liters));
          setManualLitersOverride(true);
        } else {
          syncLitersIfAuto(nextCostStr, nextType, false);
        }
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
        stationName: stationName.trim() || "SPBU",
        fuelType,
        totalCost: Number(fuelCost),
        liters: fuelLiters ? Number(fuelLiters) : null,
        pricePerLiter: selectedFuelPreset?.pricePerLiter ?? null,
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
      setManualLitersOverride(false);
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
                  ? "bg-primary text-primary-foreground border-primary"
                  : "bg-card text-foreground border-border hover:bg-background"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      )}

      {error && (
        <div role="alert" className="p-3 rounded-lg bg-destructive/10 border border-destructive/30 text-xs text-destructive">
          {error}
        </div>
      )}

      {preset === "fuel" ? (
        <form onSubmit={handleSaveFuel} className="p-5 bg-card rounded-xl border border-border space-y-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-foreground">Catat Cepat Isi Bensin (SPBU)</h3>
            <div className="flex flex-wrap gap-2">
              <label className="min-h-[44px] inline-flex items-center px-3 rounded-lg border border-border bg-background text-xs font-semibold">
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
                className="min-h-[44px] px-3 rounded-lg border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-400 text-xs font-semibold"
              >
                {fuelAiBusy ? "Membaca..." : "Scan Struk AI"}
              </button>
            </div>
          </div>

          {fuelAiMsg && (
            <p className="text-xs text-amber-700 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/40 p-2 rounded border border-amber-200 dark:border-amber-900">
              {fuelAiMsg}
            </p>
          )}

          {/* 1. Pilih Jenis BBM (1-Tap Chips + Atur Harga) */}
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-foreground">1. Pilih Jenis BBM</span>
              <button
                type="button"
                onClick={() => {
                  setShowFuelManager((v) => !v);
                  setPresetFeedback(null);
                }}
                className="min-h-[36px] px-2.5 rounded-lg border border-border bg-background text-[11px] font-semibold text-primary hover:bg-muted"
              >
                {showFuelManager ? "Tutup Pengaturan BBM" : "Atur Harga BBM"}
              </button>
            </div>
            <div className="flex flex-wrap gap-2" role="group" aria-label="Pilihan Jenis BBM">
              {fuelPresets.map((p) => {
                const active = p.name.trim().toLowerCase() === fuelType.trim().toLowerCase();
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => handleSelectFuelType(p.name)}
                    className={`min-h-[44px] px-3 py-1.5 rounded-xl border text-left transition-colors ${
                      active
                        ? "bg-primary text-primary-foreground border-primary"
                        : "bg-background text-foreground border-border hover:bg-muted"
                    }`}
                  >
                    <span className="block text-xs font-bold leading-tight">{p.name}</span>
                    <span
                      className={`block text-[11px] font-mono-code ${
                        active ? "text-primary-foreground/85" : "text-muted-foreground"
                      }`}
                    >
                      Rp {p.pricePerLiter.toLocaleString("id-ID")}/L
                    </span>
                  </button>
                );
              })}
            </div>

            {showFuelManager && (
              <div className="p-3.5 rounded-xl bg-background border border-border space-y-3">
                <div className="text-xs font-bold text-foreground">
                  Daftar & Harga BBM Keluarga
                </div>
                {presetFeedback && (
                  <div
                    className={`p-2 rounded-lg text-[11px] border ${
                      presetFeedback.type === "ok"
                        ? "bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-900 text-emerald-900 dark:text-emerald-300"
                        : "bg-destructive/10 border-destructive/30 text-destructive"
                    }`}
                  >
                    {presetFeedback.text}
                  </div>
                )}
                <div className="space-y-2">
                  {fuelPresets.map((item) => {
                    const edit = presetEdits[item.id] || {
                      name: item.name,
                      price: String(item.pricePerLiter),
                    };
                    return (
                      <div key={item.id} className="grid grid-cols-12 gap-1.5 items-center">
                        <input
                          aria-label={`Nama BBM ${item.name}`}
                          value={edit.name}
                          onChange={(e) =>
                            setPresetEdits((prev) => ({
                              ...prev,
                              [item.id]: { ...edit, name: e.target.value },
                            }))
                          }
                          className="col-span-5 sm:col-span-5 min-h-[44px] px-2.5 rounded-lg border border-border bg-card text-xs"
                        />
                        <input
                          aria-label={`Harga ${item.name} per liter`}
                          type="number"
                          min={100}
                          value={edit.price}
                          onChange={(e) =>
                            setPresetEdits((prev) => ({
                              ...prev,
                              [item.id]: { ...edit, price: e.target.value },
                            }))
                          }
                          className="col-span-4 sm:col-span-3 min-h-[44px] px-2.5 rounded-lg border border-border bg-card text-xs font-mono-code"
                        />
                        <button
                          type="button"
                          disabled={presetBusy}
                          onClick={() => handleUpdateFuelPreset(item)}
                          className="col-span-3 sm:col-span-2 min-h-[44px] px-2 rounded-lg bg-primary text-primary-foreground text-[11px] font-semibold hover:bg-primary/90"
                        >
                          Simpan
                        </button>
                        <button
                          type="button"
                          disabled={presetBusy || fuelPresets.length <= 1}
                          onClick={() => handleDeleteFuelPreset(item)}
                          className="col-span-12 sm:col-span-2 min-h-[40px] px-2 rounded-lg border border-border bg-card text-[11px] font-semibold text-destructive disabled:opacity-40"
                        >
                          Hapus
                        </button>
                      </div>
                    );
                  })}
                </div>

                <div className="pt-2 border-t border-border space-y-1.5">
                  <div className="text-[11px] font-semibold text-muted-foreground">
                    Tambah Jenis BBM Baru
                  </div>
                  <div className="grid grid-cols-12 gap-1.5 items-center">
                    <input
                      aria-label="Nama BBM baru"
                      value={newPresetName}
                      onChange={(e) => setNewPresetName(e.target.value)}
                      placeholder="Misal: Dexlite / Shell Super"
                      className="col-span-6 min-h-[44px] px-2.5 rounded-lg border border-border bg-card text-xs"
                    />
                    <input
                      aria-label="Harga BBM baru per liter"
                      type="number"
                      min={100}
                      value={newPresetPrice}
                      onChange={(e) => setNewPresetPrice(e.target.value)}
                      placeholder="Harga/L (Rp)"
                      className="col-span-3 min-h-[44px] px-2.5 rounded-lg border border-border bg-card text-xs font-mono-code"
                    />
                    <button
                      type="button"
                      disabled={presetBusy}
                      onClick={handleAddFuelPreset}
                      className="col-span-3 min-h-[44px] px-2 rounded-lg border border-primary bg-card text-primary text-[11px] font-bold hover:bg-muted"
                    >
                      + Tambah
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* 2. Nominal Bayar Cepat + Total Bayar (Rp) */}
          <div className="space-y-2">
            <label htmlFor="qf-cost" className="block text-xs font-semibold text-foreground">
              2. Total Bayar (Rp)
            </label>
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Nominal Cepat">
              {QUICK_FUEL_AMOUNTS.map((amt) => {
                const selectedAmt = Number(fuelCost) === amt;
                const label = `${amt / 1000}rb`;
                return (
                  <button
                    key={amt}
                    type="button"
                    onClick={() => handleChangeFuelCost(String(amt))}
                    className={`min-h-[40px] px-3 rounded-lg border text-xs font-mono-code font-semibold transition-colors ${
                      selectedAmt
                        ? "bg-primary text-primary-foreground border-primary"
                        : "bg-background text-foreground border-border hover:bg-muted"
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
            <input
              id="qf-cost"
              type="number"
              min={1}
              required
              value={fuelCost}
              onChange={(e) => handleChangeFuelCost(e.target.value)}
              placeholder="Atau ketik nominal, misal 50000"
              className="w-full min-h-[44px] px-3 rounded-lg border border-border text-sm font-mono-code"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <div className="flex items-center justify-between gap-2 mb-1">
                <label htmlFor="qf-liters" className="block text-xs font-semibold">
                  Liter (otomatis terhitung)
                </label>
                {manualLitersOverride && autoLitersPreview != null && (
                  <button
                    type="button"
                    onClick={() => {
                      setManualLitersOverride(false);
                      setFuelLiters(String(autoLitersPreview));
                    }}
                    className="text-[11px] font-semibold text-primary underline"
                  >
                    Hitung ulang ({autoLitersPreview} L)
                  </button>
                )}
              </div>
              <input
                id="qf-liters"
                type="number"
                step="0.01"
                min={0}
                value={fuelLiters}
                onChange={(e) => {
                  const val = e.target.value;
                  setFuelLiters(val);
                  setManualLitersOverride(val.trim() !== "");
                }}
                placeholder={autoLitersPreview != null ? String(autoLitersPreview) : "Otomatis dari Rp"}
                className="w-full min-h-[44px] px-3 rounded-lg border border-border text-sm font-mono-code"
              />
              {selectedFuelPreset && autoLitersPreview != null && !manualLitersOverride && (
                <p className="text-[11px] font-mono-code text-muted-foreground mt-1">
                  ≈ {autoLitersPreview} L (@ Rp{" "}
                  {selectedFuelPreset.pricePerLiter.toLocaleString("id-ID")}/L)
                </p>
              )}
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
                className="w-full min-h-[44px] px-3 rounded-lg border border-border text-sm font-mono-code"
              />
            </div>
            <div>
              <label htmlFor="qf-station" className="block text-xs font-semibold mb-1">
                Lokasi / Nama SPBU (opsional)
              </label>
              <input
                id="qf-station"
                value={stationName}
                onChange={(e) => setStationName(e.target.value)}
                placeholder="Kosongkan = SPBU"
                className="w-full min-h-[44px] px-3 rounded-lg border border-border text-sm"
              />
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
                className="w-full min-h-[44px] px-3 rounded-lg border border-border text-sm"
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
            className="w-full min-h-[44px] rounded-lg bg-primary text-primary-foreground text-xs font-semibold hover:bg-primary/90"
          >
            {savingFuel ? "Menyimpan..." : "Simpan Catatan BBM"}
          </button>
        </form>
      ) : (
        <form onSubmit={handleSaveService} className="p-5 bg-card rounded-xl border border-border space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-foreground">
              Catat Cepat: {VEHICLE_SERVICE_CATEGORY_LABELS[serviceCategory]}
            </h3>
            <div className="flex flex-wrap gap-2">
              <label className="min-h-[44px] inline-flex items-center px-3 rounded-lg border border-border bg-background text-xs font-semibold">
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
                className="min-h-[44px] px-3 rounded-lg border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-400 text-xs font-semibold"
              >
                {serviceAiBusy ? "Membaca..." : "Scan Nota AI"}
              </button>
            </div>
          </div>

          {serviceAiMsg && (
            <p className="text-xs text-amber-700 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/40 p-2 rounded border border-amber-200 dark:border-amber-900">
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
                className="w-full min-h-[44px] px-3 rounded-lg border border-border text-sm font-mono-code"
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
                className="w-full min-h-[44px] px-3 rounded-lg border border-border text-sm font-mono-code"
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
                className="w-full min-h-[44px] px-3 rounded-lg border border-border text-sm"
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
                className="w-full min-h-[44px] px-3 rounded-lg border border-border text-sm"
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
              className="w-full min-h-[44px] px-3 rounded-lg border border-border text-sm"
            />
          </div>

          {/* Chip Pintar Jadwal Berikutnya */}
          <div className="p-3.5 rounded-xl bg-background border border-border space-y-2.5">
            <div className="text-xs font-bold text-foreground">
              Hitung Otomatis Jadwal Berikutnya (1 Klik)
            </div>
            <div className="flex flex-wrap gap-2">
              {NEXT_SCHEDULE_PRESETS.map((p) => (
                <button
                  key={p.key}
                  type="button"
                  onClick={() => applySmartSchedule(p.key)}
                  className="min-h-[44px] px-3 rounded-lg border border-primary bg-card text-primary text-xs font-semibold hover:bg-muted"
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
                  className="w-full min-h-[44px] px-3 rounded-lg border border-border bg-card text-xs"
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
                  className="w-full min-h-[44px] px-3 rounded-lg border border-border bg-card text-xs font-mono-code"
                />
              </div>
            </div>
          </div>

          {/* Toggle Rincian Multi-Item Opsional */}
          <div>
            <button
              type="button"
              onClick={() => setShowItemBreakdown((v) => !v)}
              className="min-h-[44px] text-xs font-semibold text-primary underline"
            >
              {showItemBreakdown
                ? "Sembunyikan rincian per item"
                : "+ Tambah rincian per item (opsional)"}
            </button>

            {showItemBreakdown && (
              <div className="mt-2.5 space-y-2 p-3 rounded-xl bg-background border border-border">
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
                      className="col-span-12 sm:col-span-6 min-h-[44px] px-2.5 rounded-lg border border-border bg-card text-xs"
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
                      className="col-span-5 sm:col-span-3 min-h-[44px] px-2 rounded-lg border border-border bg-card text-xs"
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
                      className="col-span-5 sm:col-span-2 min-h-[44px] px-2 rounded-lg border border-border bg-card text-xs font-mono-code"
                    />
                    <button
                      type="button"
                      disabled={serviceItems.length === 1}
                      onClick={() =>
                        setServiceItems((prev) => prev.filter((_, rIdx) => rIdx !== idx))
                      }
                      className="col-span-2 sm:col-span-1 min-h-[44px] rounded-lg border border-border bg-card text-xs text-destructive disabled:opacity-40"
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
                  className="min-h-[44px] px-3 rounded-lg border border-border bg-card text-xs font-semibold text-primary"
                >
                  + Tambah Baris Item
                </button>
              </div>
            )}
          </div>

          <button
            type="submit"
            disabled={savingService}
            className="w-full min-h-[44px] rounded-lg bg-primary text-primary-foreground text-xs font-semibold hover:bg-primary/90"
          >
            {savingService ? "Menyimpan..." : "Simpan Catatan"}
          </button>
        </form>
      )}
    </div>
  );
}
