"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { AppShell } from "@/components/AppShell";
import { AssetIcon } from "@/components/Icons";
import { compressImageIfNeeded } from "@/lib/client/compressImage";
import { diffCalendarDays } from "@/lib/documents/query";
import type { Asset, AssetType, PublicFamilyMember } from "@/lib/types";

interface AssetWithPhoto extends Asset {
  photoUrl?: string | null;
}

function renderWarrantyBadge(warrantyExpiryDate?: string | null) {
  if (!warrantyExpiryDate) return null;
  const days = diffCalendarDays(warrantyExpiryDate);
  if (days < 0) {
    return (
      <span className="inline-block text-[11px] font-semibold px-2 py-0.5 rounded bg-red-100 text-[#B91C1C]">
        Garansi Berakhir ({warrantyExpiryDate})
      </span>
    );
  }
  if (days <= 30) {
    return (
      <span className="inline-block text-[11px] font-semibold px-2 py-0.5 rounded bg-[#FEF3C7] text-[#92400E]">
        Garansi Segera Habis ({warrantyExpiryDate})
      </span>
    );
  }
  return (
    <span className="inline-block text-[11px] font-semibold px-2 py-0.5 rounded bg-emerald-100 text-emerald-900">
      Garansi Aktif s.d. {warrantyExpiryDate}
    </span>
  );
}

export default function AsetPage() {
  const [me, setMe] = useState<PublicFamilyMember | null>(null);
  const [assets, setAssets] = useState<AssetWithPhoto[]>([]);
  const [filterType, setFilterType] = useState<"all" | AssetType>("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const [type, setType] = useState<AssetType>("vehicle");
  const [name, setName] = useState("");
  const [plateNumber, setPlateNumber] = useState("");
  const [year, setYear] = useState("");
  const [address, setAddress] = useState("");
  const [nopPbb, setNopPbb] = useState("");
  const [brandModel, setBrandModel] = useState("");
  const [serialNumber, setSerialNumber] = useState("");
  const [purchaseDate, setPurchaseDate] = useState("");
  const [warrantyExpiryDate, setWarrantyExpiryDate] = useState("");
  const [nextMaintenanceDate, setNextMaintenanceDate] = useState("");
  const [notes, setNotes] = useState("");
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoPreviewUrl, setPhotoPreviewUrl] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      if (photoPreviewUrl) URL.revokeObjectURL(photoPreviewUrl);
    };
  }, [photoPreviewUrl]);

  async function handlePhotoSelect(files: FileList | null) {
    const raw = files?.[0];
    if (!raw) return;
    const compressed = await compressImageIfNeeded(raw);
    if (photoPreviewUrl) URL.revokeObjectURL(photoPreviewUrl);
    setPhotoFile(compressed);
    setPhotoPreviewUrl(URL.createObjectURL(compressed));
  }

  function clearSelectedPhoto() {
    if (photoPreviewUrl) URL.revokeObjectURL(photoPreviewUrl);
    setPhotoFile(null);
    setPhotoPreviewUrl(null);
  }

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [meRes, assetRes] = await Promise.all([
        fetch("/api/auth/me", { cache: "no-store" }),
        fetch("/api/assets", { cache: "no-store" }),
      ]);
      if (!assetRes.ok) throw new Error("Gagal memuat daftar aset keluarga.");
      const meData = await meRes.json();
      const assetData = await assetRes.json();
      setMe(meData.member || null);
      setAssets(assetData.assets || []);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Terjadi kesalahan.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setSaving(true);
    try {
      const payload = {
        type,
        name,
        plateNumber: type === "vehicle" ? plateNumber || null : null,
        year: type === "vehicle" && year ? Number(year) : null,
        address: type === "property" ? address || null : null,
        nopPbb: type === "property" ? nopPbb || null : null,
        brandModel: type === "electronics" ? brandModel || null : null,
        serialNumber: type === "electronics" ? serialNumber || null : null,
        purchaseDate: type === "electronics" ? purchaseDate || null : null,
        warrantyExpiryDate: type === "electronics" ? warrantyExpiryDate || null : null,
        nextMaintenanceDate: type === "electronics" ? nextMaintenanceDate || null : null,
        notes,
      };

      let res: Response;
      if (photoFile) {
        const fd = new FormData();
        fd.append("payload", JSON.stringify(payload));
        fd.append("photo", photoFile);
        res = await fetch("/api/assets", { method: "POST", body: fd });
      } else {
        res = await fetch("/api/assets", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
      }

      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Gagal menyimpan aset.");
        return;
      }
      setName("");
      setPlateNumber("");
      setYear("");
      setAddress("");
      setNopPbb("");
      setBrandModel("");
      setSerialNumber("");
      setPurchaseDate("");
      setWarrantyExpiryDate("");
      setNextMaintenanceDate("");
      setNotes("");
      clearSelectedPhoto();
      await loadData();
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: string) {
    setError("");
    const res = await fetch(`/api/assets/${id}`, { method: "DELETE" });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Gagal menghapus aset.");
      return;
    }
    await loadData();
  }

  const isAdmin = me?.role === "admin";
  const filteredAssets =
    filterType === "all" ? assets : assets.filter((a) => a.type === filterType);

  return (
    <AppShell title="Aset, Kendaraan & Garansi">
      {loading ? (
        <p className="text-sm text-[#4B5563]">Memuat data aset keluarga...</p>
      ) : (
        <div className="space-y-4">
          {/* Tab Filter Aset */}
          <div className="flex flex-wrap gap-2">
            {(
              [
                { id: "all", label: `Semua (${assets.length})` },
                {
                  id: "vehicle",
                  label: `Kendaraan (${assets.filter((a) => a.type === "vehicle").length})`,
                },
                {
                  id: "property",
                  label: `Properti (${assets.filter((a) => a.type === "property").length})`,
                },
                {
                  id: "electronics",
                  label: `Elektronik & Garansi (${assets.filter((a) => a.type === "electronics").length})`,
                },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilterType(tab.id)}
                className={`min-h-[44px] px-3.5 rounded-lg text-xs font-semibold border transition-colors ${
                  filterType === tab.id
                    ? "bg-[#1E3A5F] text-white border-[#1E3A5F]"
                    : "bg-white text-[#1F2937] border-[#E5E0D8] hover:bg-[#FAF8F5]"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 space-y-3">
              {error && (
                <div role="alert" className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-[#B91C1C]">
                  {error}
                </div>
              )}

              {filteredAssets.length === 0 ? (
                <div className="p-6 bg-white rounded-xl border border-[#E5E0D8] text-sm text-[#4B5563]">
                  Belum ada aset pada kategori ini. Tambahkan kendaraan, properti, atau elektronik bergaransi di formulir.
                </div>
              ) : (
                <div className="space-y-3">
                  {filteredAssets.map((asset) => (
                    <div
                      key={asset.id}
                      className="p-4 bg-white rounded-xl border border-[#E5E0D8] flex flex-wrap items-center justify-between gap-3"
                    >
                      <div className="flex items-start gap-3.5 min-w-0 flex-1">
                        {asset.photoUrl ? (
                          <img
                            src={asset.photoUrl}
                            alt={asset.name}
                            className="w-20 h-20 rounded-xl object-cover border border-[#E5E0D8] bg-[#FAF8F5] shrink-0"
                          />
                        ) : (
                          <div
                            aria-hidden="true"
                            className="w-20 h-20 rounded-xl bg-[#F2EFE9] border border-[#E5E0D8] flex flex-col items-center justify-center text-[#1E3A5F] shrink-0"
                          >
                            <AssetIcon className="w-6 h-6" />
                            <span className="text-[10px] font-semibold mt-1">
                              {asset.type === "vehicle"
                                ? "Motor/Mobil"
                                : asset.type === "property"
                                  ? "Properti"
                                  : "Elektronik"}
                            </span>
                          </div>
                        )}

                        <div className="space-y-1 min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span
                              className={`inline-block text-[11px] font-semibold px-2 py-0.5 rounded ${
                                asset.type === "electronics"
                                  ? "bg-[#FEF3C7] text-[#92400E]"
                                  : "bg-[#F2EFE9] text-[#1E3A5F]"
                              }`}
                            >
                              {asset.type === "vehicle"
                                ? "Kendaraan"
                                : asset.type === "property"
                                  ? "Properti"
                                  : "Elektronik & Garansi"}
                            </span>
                            {asset.type === "electronics" && renderWarrantyBadge(asset.warrantyExpiryDate)}
                          </div>
                          <div className="font-bold text-sm text-[#1F2937]">{asset.name}</div>
                          <div className="text-xs text-[#4B5563] font-mono-code">
                            {asset.type === "vehicle"
                              ? `No. Polisi: ${asset.plateNumber || "-"} | Tahun ${asset.year || "-"}`
                              : asset.type === "property"
                                ? `NOP PBB: ${asset.nopPbb || "-"} | ${asset.address || "-"}`
                                : `Merk: ${asset.brandModel || "-"} | SN: ${asset.serialNumber || "-"}`}
                          </div>
                          {asset.type === "electronics" && (asset.purchaseDate || asset.nextMaintenanceDate) && (
                            <div className="text-[11px] text-[#4B5563] font-mono-code">
                              {asset.purchaseDate ? `Beli: ${asset.purchaseDate}` : ""}
                              {asset.purchaseDate && asset.nextMaintenanceDate ? " | " : ""}
                              {asset.nextMaintenanceDate
                                ? `Perawatan berikutnya: ${asset.nextMaintenanceDate}`
                                : ""}
                            </div>
                          )}
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        {asset.type === "electronics" && (
                          <Link
                            href={`/dokumen?assetId=${asset.id}`}
                            className="min-h-[44px] inline-flex items-center px-3.5 rounded-lg bg-[#FAF8F5] border border-[#E5E0D8] text-xs font-semibold text-[#1E3A5F] hover:bg-[#F2EFE9]"
                          >
                            Struk & Garansi
                          </Link>
                        )}
                        <Link
                          href={`/aset/${asset.id}`}
                          className="min-h-[44px] inline-flex items-center px-3.5 rounded-lg border border-[#E5E0D8] text-xs font-semibold text-[#1E3A5F] hover:bg-[#FAF8F5]"
                        >
                          Detail & Dokumen
                        </Link>
                        {isAdmin && (
                          <button
                            type="button"
                            onClick={() => handleDelete(asset.id)}
                            className="min-h-[44px] px-3 rounded-lg border border-red-200 text-xs font-semibold text-[#B91C1C]"
                          >
                            Hapus
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <form onSubmit={handleCreate} className="p-5 bg-white rounded-xl border border-[#E5E0D8] space-y-3 h-fit">
              <h2 className="text-sm font-bold text-[#1F2937]">Daftarkan Aset Baru</h2>
              <div>
                <label htmlFor="asset-type" className="block text-xs font-semibold mb-1">
                  Jenis Aset
                </label>
                <select
                  id="asset-type"
                  value={type}
                  onChange={(e) => setType(e.target.value as AssetType)}
                  className="w-full min-h-[44px] px-3 rounded-lg border border-[#E5E0D8] text-sm bg-white"
                >
                  <option value="vehicle">Kendaraan (Mobil / Motor)</option>
                  <option value="property">Properti (Rumah / Tanah)</option>
                  <option value="electronics">Elektronik & Buku Garansi</option>
                </select>
              </div>
              <div>
                <label htmlFor="asset-name" className="block text-xs font-semibold mb-1">
                  Nama Aset
                </label>
                <input
                  id="asset-name"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder={
                    type === "vehicle"
                      ? "Contoh: Avanza Hitam"
                      : type === "property"
                        ? "Contoh: Rumah Utama Bekasi"
                        : "Contoh: AC Kamar Utama / Kulkas 2 Pintu"
                  }
                  className="w-full min-h-[44px] px-3 rounded-lg border border-[#E5E0D8] text-sm"
                />
              </div>

              {type === "vehicle" ? (
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label htmlFor="asset-plate" className="block text-xs font-semibold mb-1">
                      Nomor Polisi
                    </label>
                    <input
                      id="asset-plate"
                      value={plateNumber}
                      onChange={(e) => setPlateNumber(e.target.value)}
                      placeholder="B 1234 XYZ"
                      className="w-full min-h-[44px] px-3 rounded-lg border border-[#E5E0D8] text-sm font-mono-code"
                    />
                  </div>
                  <div>
                    <label htmlFor="asset-year" className="block text-xs font-semibold mb-1">
                      Tahun
                    </label>
                    <input
                      id="asset-year"
                      type="number"
                      value={year}
                      onChange={(e) => setYear(e.target.value)}
                      placeholder="2022"
                      className="w-full min-h-[44px] px-3 rounded-lg border border-[#E5E0D8] text-sm font-mono-code"
                    />
                  </div>
                </div>
              ) : type === "property" ? (
                <>
                  <div>
                    <label htmlFor="asset-addr" className="block text-xs font-semibold mb-1">
                      Alamat Properti
                    </label>
                    <input
                      id="asset-addr"
                      value={address}
                      onChange={(e) => setAddress(e.target.value)}
                      className="w-full min-h-[44px] px-3 rounded-lg border border-[#E5E0D8] text-sm"
                    />
                  </div>
                  <div>
                    <label htmlFor="asset-nop" className="block text-xs font-semibold mb-1">
                      NOP PBB
                    </label>
                    <input
                      id="asset-nop"
                      value={nopPbb}
                      onChange={(e) => setNopPbb(e.target.value)}
                      className="w-full min-h-[44px] px-3 rounded-lg border border-[#E5E0D8] text-sm font-mono-code"
                    />
                  </div>
                </>
              ) : (
                <>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label htmlFor="el-brand" className="block text-xs font-semibold mb-1">
                        Merk / Model
                      </label>
                      <input
                        id="el-brand"
                        value={brandModel}
                        onChange={(e) => setBrandModel(e.target.value)}
                        placeholder="Daikin 1 PK"
                        className="w-full min-h-[44px] px-3 rounded-lg border border-[#E5E0D8] text-sm"
                      />
                    </div>
                    <div>
                      <label htmlFor="el-sn" className="block text-xs font-semibold mb-1">
                        Nomor Seri (SN)
                      </label>
                      <input
                        id="el-sn"
                        value={serialNumber}
                        onChange={(e) => setSerialNumber(e.target.value)}
                        placeholder="SN-88210"
                        className="w-full min-h-[44px] px-3 rounded-lg border border-[#E5E0D8] text-sm font-mono-code"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label htmlFor="el-buy" className="block text-xs font-semibold mb-1">
                        Tanggal Beli
                      </label>
                      <input
                        id="el-buy"
                        type="date"
                        value={purchaseDate}
                        onChange={(e) => setPurchaseDate(e.target.value)}
                        className="w-full min-h-[44px] px-3 rounded-lg border border-[#E5E0D8] text-sm font-mono-code"
                      />
                    </div>
                    <div>
                      <label htmlFor="el-war" className="block text-xs font-semibold mb-1">
                        Garansi Berakhir
                      </label>
                      <input
                        id="el-war"
                        type="date"
                        value={warrantyExpiryDate}
                        onChange={(e) => setWarrantyExpiryDate(e.target.value)}
                        className="w-full min-h-[44px] px-3 rounded-lg border border-[#E5E0D8] text-sm font-mono-code"
                      />
                    </div>
                  </div>
                  <div>
                    <label htmlFor="el-mnt" className="block text-xs font-semibold mb-1">
                      Jadwal Perawatan Berikutnya (opsional)
                    </label>
                    <input
                      id="el-mnt"
                      type="date"
                      value={nextMaintenanceDate}
                      onChange={(e) => setNextMaintenanceDate(e.target.value)}
                      className="w-full min-h-[44px] px-3 rounded-lg border border-[#E5E0D8] text-sm font-mono-code"
                    />
                  </div>
                </>
              )}

              <div>
                <span className="block text-xs font-semibold mb-1.5">
                  Foto Utama Aset (opsional)
                </span>
                <div className="flex flex-wrap gap-2">
                  <label className="min-h-[44px] inline-flex items-center px-3 rounded-lg border border-[#E5E0D8] bg-[#FAF8F5] text-xs font-semibold text-[#1E3A5F] cursor-pointer">
                    <span>Foto Kamera</span>
                    <input
                      type="file"
                      accept="image/*"
                      capture="environment"
                      className="sr-only"
                      onChange={(e) => handlePhotoSelect(e.target.files)}
                    />
                  </label>
                  <label className="min-h-[44px] inline-flex items-center px-3 rounded-lg border border-[#E5E0D8] bg-white text-xs font-semibold text-[#1F2937] cursor-pointer">
                    <span>Pilih Galeri</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="sr-only"
                      onChange={(e) => handlePhotoSelect(e.target.files)}
                    />
                  </label>
                </div>
                {photoPreviewUrl && (
                  <div className="mt-2.5 flex items-center gap-3 p-2 rounded-lg border border-[#E5E0D8] bg-[#FAF8F5]">
                    <img
                      src={photoPreviewUrl}
                      alt="Pratinjau foto aset"
                      className="w-14 h-14 rounded-lg object-cover border border-[#E5E0D8]"
                    />
                    <button
                      type="button"
                      onClick={clearSelectedPhoto}
                      className="min-h-[36px] px-2.5 rounded-lg border border-red-200 bg-white text-xs font-semibold text-[#B91C1C]"
                    >
                      Hapus Pilihan
                    </button>
                  </div>
                )}
              </div>

              <div>
                <label htmlFor="asset-notes" className="block text-xs font-semibold mb-1">
                  Catatan Tambahan
                </label>
                <textarea
                  id="asset-notes"
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder={type === "electronics" ? "Contoh: Beli di toko resmi, cuci rutin tiap 3 bulan" : ""}
                  className="w-full px-3 py-2 rounded-lg border border-[#E5E0D8] text-sm"
                />
              </div>

              <button
                type="submit"
                disabled={saving}
                className="w-full min-h-[44px] rounded-lg bg-[#1E3A5F] text-white text-xs font-semibold hover:bg-[#162C48] disabled:opacity-50"
              >
                {saving ? "Menyimpan..." : "Simpan Aset"}
              </button>
            </form>
          </div>
        </div>
      )}
    </AppShell>
  );
}
