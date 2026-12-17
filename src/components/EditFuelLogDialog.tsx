"use client";

import React, { useEffect, useMemo, useState } from "react";
import { RotateCcwIcon } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  CreatableCombobox,
  type ComboboxOption,
} from "@/components/ui/creatable-combobox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  CurrencyInput,
  FormattedNumberInput,
} from "@/components/ui/formatted-inputs";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatRupiah } from "@/lib/format";
import {
  computeFuelLitersFromCost,
  DEFAULT_FUEL_PRICE_PRESETS,
} from "@/lib/vehicles/logbook";
import type { FuelPricePreset, VehicleFuelLog } from "@/lib/types";
import { cn } from "@/lib/utils";

interface EditFuelLogDialogProps {
  assetId: string;
  log: VehicleFuelLog | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSaved: () => Promise<void> | void;
}

export function EditFuelLogDialog({
  assetId,
  log,
  open,
  onOpenChange,
  onSaved,
}: EditFuelLogDialogProps) {
  const [presets, setPresets] = useState<FuelPricePreset[]>(() => {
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
  const [stations, setStations] = useState<string[]>([]);

  const [fuelType, setFuelType] = useState("Pertalite");
  const [totalCost, setTotalCost] = useState("");
  const [liters, setLiters] = useState("");
  const [manualLiters, setManualLiters] = useState(false);
  const [pricePerLiter, setPricePerLiter] = useState<number | null>(null);
  const [odometerKm, setOdometerKm] = useState("");
  const [stationName, setStationName] = useState("");
  const [fuelDate, setFuelDate] = useState("");
  const [isFullTank, setIsFullTank] = useState(false);
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  // Modal tambah BBM baru dari combobox edit
  const [addFuelOpen, setAddFuelOpen] = useState(false);
  const [newFuelName, setNewFuelName] = useState("");
  const [newFuelPrice, setNewFuelPrice] = useState("");
  const [addingFuel, setAddingFuel] = useState(false);

  useEffect(() => {
    if (!open || !log) return;
    setError("");
    setFuelType(log.fuelType || "Pertalite");
    setTotalCost(log.totalCost ? String(Math.round(log.totalCost)) : "");
    setLiters(log.liters != null ? String(log.liters) : "");
    setManualLiters(log.liters != null);
    setPricePerLiter(log.pricePerLiter ?? null);
    setOdometerKm(log.odometerKm != null ? String(log.odometerKm) : "");
    setStationName(log.stationName === "SPBU" ? "" : log.stationName || "");
    setFuelDate((log.fuelDate || "").slice(0, 10));
    setIsFullTank(Boolean(log.isFullTank));
    setNotes(log.notes || "");

    Promise.all([
      fetch("/api/vehicles/fuel-presets", { cache: "no-store" }).then((r) =>
        r.ok ? r.json() : null
      ),
      fetch("/api/vehicles/fuel-stations", { cache: "no-store" }).then((r) =>
        r.ok ? r.json() : null
      ),
    ])
      .then(([presetJson, stationJson]) => {
        if (presetJson && Array.isArray(presetJson.presets)) {
          setPresets(presetJson.presets);
        }
        if (stationJson && Array.isArray(stationJson.stations)) {
          setStations(stationJson.stations);
        }
      })
      .catch(() => {});
  }, [open, log]);

  const activePreset = useMemo(
    () =>
      presets.find(
        (p) => p.name.trim().toLowerCase() === fuelType.trim().toLowerCase()
      ) ?? null,
    [presets, fuelType]
  );

  const effectivePricePerLiter = activePreset?.pricePerLiter ?? pricePerLiter;
  const autoLitersPreview = useMemo(
    () => computeFuelLitersFromCost(Number(totalCost), effectivePricePerLiter),
    [totalCost, effectivePricePerLiter]
  );

  const stationOptions = useMemo<ComboboxOption[]>(() => {
    const base: ComboboxOption[] = [
      { value: "", label: "SPBU (Umum)", description: "Default tanpa nama spesifik" },
    ];
    const seen = new Set<string>();
    for (const s of stations) {
      if (!s || s.toLowerCase() === "spbu") continue;
      if (!seen.has(s.toLowerCase())) {
        seen.add(s.toLowerCase());
        base.push({ value: s, label: s });
      }
    }
    if (stationName && !seen.has(stationName.toLowerCase())) {
      base.push({ value: stationName, label: stationName });
    }
    return base;
  }, [stations, stationName]);

  const fuelOptions = useMemo<ComboboxOption[]>(() => {
    const list = presets.map((p) => ({
      value: p.name,
      label: p.name,
      description: `${formatRupiah(p.pricePerLiter)}/L`,
    }));
    if (
      fuelType &&
      !presets.some((p) => p.name.toLowerCase() === fuelType.trim().toLowerCase())
    ) {
      list.push({
        value: fuelType,
        label: fuelType,
        description: pricePerLiter ? `${formatRupiah(pricePerLiter)}/L` : "Kustom",
      });
    }
    return list;
  }, [presets, fuelType, pricePerLiter]);

  function handleFuelSelect(nextName: string) {
    setFuelType(nextName);
    const matched = presets.find(
      (p) => p.name.trim().toLowerCase() === nextName.trim().toLowerCase()
    );
    const nextPrice = matched?.pricePerLiter ?? null;
    setPricePerLiter(nextPrice);
    if (!manualLiters) {
      const calc = computeFuelLitersFromCost(Number(totalCost), nextPrice);
      setLiters(calc != null ? String(calc) : "");
    }
  }

  function handleCostChange(rawDigits: string) {
    setTotalCost(rawDigits);
    if (!manualLiters) {
      const calc = computeFuelLitersFromCost(Number(rawDigits), effectivePricePerLiter);
      setLiters(calc != null ? String(calc) : "");
    }
  }

  async function handleCreateStation(name: string) {
    const res = await fetch("/api/vehicles/fuel-stations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name }),
    });
    const data = await res.json();
    if (res.ok) {
      setStations(data.stations || []);
      setStationName(data.station || name);
    } else {
      setStationName(name);
    }
  }

  async function handleCreateFuelPresetSubmit(e: React.FormEvent) {
    e.preventDefault();
    const price = Number(newFuelPrice);
    if (newFuelName.trim().length < 2 || !Number.isFinite(price) || price < 100) {
      return;
    }
    setAddingFuel(true);
    try {
      const res = await fetch("/api/vehicles/fuel-presets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: newFuelName.trim(), pricePerLiter: Math.round(price) }),
      });
      const data = await res.json();
      if (res.ok) {
        setPresets(data.presets);
        setFuelType(data.preset.name);
        setPricePerLiter(data.preset.pricePerLiter);
        if (!manualLiters) {
          const calc = computeFuelLitersFromCost(
            Number(totalCost),
            data.preset.pricePerLiter
          );
          setLiters(calc != null ? String(calc) : "");
        }
        setAddFuelOpen(false);
        setNewFuelName("");
        setNewFuelPrice("");
      }
    } finally {
      setAddingFuel(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!log) return;
    const costNum = Number(totalCost);
    if (!Number.isFinite(costNum) || costNum < 1) {
      setError("Total bayar wajib diisi.");
      return;
    }

    setError("");
    setSaving(true);
    try {
      const res = await fetch(`/api/assets/${assetId}/fuel/${log.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fuelDate,
          stationName: stationName.trim() || "SPBU",
          fuelType,
          totalCost: Math.round(costNum),
          liters: liters.trim() ? Number(liters) : null,
          pricePerLiter: effectivePricePerLiter,
          odometerKm: odometerKm.trim() ? Number(odometerKm) : null,
          isFullTank,
          notes,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Gagal menyimpan perubahan BBM.");
        return;
      }
      onOpenChange(false);
      await onSaved();
    } catch {
      setError("Koneksi gagal saat menyimpan perubahan.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Edit Riwayat Isi BBM</DialogTitle>
            <DialogDescription>
              Perbarui nominal, jenis BBM, tanggal, odometer, atau nama SPBU.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmit} className="space-y-4">
            {error && (
              <div
                role="alert"
                className="rounded-lg border border-destructive/30 bg-destructive/10 p-2.5 text-xs text-destructive"
              >
                {error}
              </div>
            )}

            <div className="space-y-1.5">
              <Label className="text-xs">Jenis BBM</Label>
              <CreatableCombobox
                options={fuelOptions}
                value={fuelType}
                onChange={handleFuelSelect}
                placeholder="Pilih jenis BBM..."
                searchPlaceholder="Cari Pertalite, Pertamax, Dexlite..."
                allowCreate
                createLabel={(q) => `Tambah BBM "${q}"`}
                onCreateNew={(q) => {
                  setNewFuelName(q);
                  setNewFuelPrice("");
                  setAddFuelOpen(true);
                }}
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <Label htmlFor="edit-fuel-cost" className="text-xs">
                    Total Bayar
                  </Label>
                  {autoLitersPreview != null && (
                    <Badge variant="secondary" className="text-[11px] tabular-nums">
                      ≈ {autoLitersPreview} L
                    </Badge>
                  )}
                </div>
                <CurrencyInput
                  id="edit-fuel-cost"
                  required
                  value={totalCost}
                  onValueChange={handleCostChange}
                  className="min-h-[44px] font-semibold"
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <Label htmlFor="edit-fuel-liters" className="text-xs">
                    Liter
                  </Label>
                  {autoLitersPreview != null && manualLiters && (
                    <button
                      type="button"
                      onClick={() => {
                        setManualLiters(false);
                        setLiters(String(autoLitersPreview));
                      }}
                      className="inline-flex items-center gap-1 text-[11px] font-medium text-primary underline"
                    >
                      <RotateCcwIcon className="size-3" />
                      Hitung ulang
                    </button>
                  )}
                </div>
                <Input
                  id="edit-fuel-liters"
                  type="number"
                  step="0.01"
                  min={0}
                  value={liters}
                  onChange={(e) => {
                    const val = e.target.value;
                    setLiters(val);
                    setManualLiters(val.trim() !== "");
                  }}
                  placeholder={autoLitersPreview != null ? String(autoLitersPreview) : "0"}
                  className="min-h-[44px] tabular-nums"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="edit-fuel-date" className="text-xs">
                  Tanggal
                </Label>
                <Input
                  id="edit-fuel-date"
                  type="date"
                  required
                  value={fuelDate}
                  onChange={(e) => setFuelDate(e.target.value)}
                  className="min-h-[44px]"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="edit-fuel-km" className="text-xs">
                  Odometer KM
                </Label>
                <FormattedNumberInput
                  id="edit-fuel-km"
                  value={odometerKm}
                  onValueChange={setOdometerKm}
                  suffix="km"
                  placeholder="45.400"
                  className="min-h-[44px]"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs">Lokasi / Nama SPBU</Label>
              <CreatableCombobox
                options={stationOptions}
                value={stationName}
                onChange={setStationName}
                placeholder="SPBU (Umum) atau pilih riwayat..."
                searchPlaceholder="Cari atau ketik nama SPBU baru..."
                allowCreate
                createLabel={(q) => `Simpan SPBU "${q}"`}
                onCreateNew={handleCreateStation}
              />
            </div>

            <label className="flex min-h-[40px] items-center gap-2 text-xs font-medium">
              <input
                type="checkbox"
                checked={isFullTank}
                onChange={(e) => setIsFullTank(e.target.checked)}
                className={cn("size-4 accent-primary")}
              />
              <span>Isi Penuh (Full Tank)</span>
            </label>

            <div className="space-y-1.5">
              <Label htmlFor="edit-fuel-notes" className="text-xs">
                Catatan (opsional)
              </Label>
              <Input
                id="edit-fuel-notes"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Catatan tambahan..."
                className="min-h-[44px]"
              />
            </div>

            <DialogFooter className="gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
                className="min-h-[44px]"
              >
                Batal
              </Button>
              <Button type="submit" disabled={saving} className="min-h-[44px]">
                {saving ? "Menyimpan..." : "Simpan Perubahan"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Nested dialog tambah jenis BBM dengan detail harga per liter */}
      <Dialog open={addFuelOpen} onOpenChange={setAddFuelOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Tambah Jenis BBM Baru</DialogTitle>
            <DialogDescription>
              Isi nama BBM dan harga per liternya untuk daftar keluarga.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreateFuelPresetSubmit} className="space-y-3">
            <div className="space-y-1">
              <Label className="text-xs">Nama BBM</Label>
              <Input
                required
                value={newFuelName}
                onChange={(e) => setNewFuelName(e.target.value)}
                className="min-h-[44px]"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Harga per Liter</Label>
              <CurrencyInput
                required
                value={newFuelPrice}
                onValueChange={setNewFuelPrice}
                placeholder="15.800"
                className="min-h-[44px]"
              />
            </div>
            <DialogFooter className="gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setAddFuelOpen(false)}
                className="min-h-[44px]"
              >
                Batal
              </Button>
              <Button type="submit" disabled={addingFuel} className="min-h-[44px]">
                {addingFuel ? "Menyimpan..." : "Tambah BBM"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
