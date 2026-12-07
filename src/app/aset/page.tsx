"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { AppShell } from "@/components/AppShell";
import type { Asset, PublicFamilyMember } from "@/lib/types";

export default function AsetPage() {
  const [me, setMe] = useState<PublicFamilyMember | null>(null);
  const [assets, setAssets] = useState<Asset[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [type, setType] = useState<"vehicle" | "property">("vehicle");
  const [name, setName] = useState("");
  const [plateNumber, setPlateNumber] = useState("");
  const [year, setYear] = useState("");
  const [address, setAddress] = useState("");
  const [nopPbb, setNopPbb] = useState("");
  const [notes, setNotes] = useState("");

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
    const res = await fetch("/api/assets", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        type,
        name,
        plateNumber: type === "vehicle" ? plateNumber || null : null,
        year: type === "vehicle" && year ? Number(year) : null,
        address: type === "property" ? address || null : null,
        nopPbb: type === "property" ? nopPbb || null : null,
        notes,
      }),
    });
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
    setNotes("");
    await loadData();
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

  return (
    <AppShell title="Aset Kendaraan & Properti">
      {loading ? (
        <p className="text-sm text-[#4B5563]">Memuat data aset keluarga...</p>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-3">
            {error && (
              <div role="alert" className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-[#B91C1C]">
                {error}
              </div>
            )}

            {assets.length === 0 ? (
              <div className="p-6 bg-white rounded-xl border border-[#E5E0D8] text-sm text-[#4B5563]">
                Belum ada aset kendaraan atau properti yang didaftarkan.
              </div>
            ) : (
              <div className="space-y-3">
                {assets.map((asset) => (
                  <div
                    key={asset.id}
                    className="p-4 bg-white rounded-xl border border-[#E5E0D8] flex flex-wrap items-center justify-between gap-3"
                  >
                    <div>
                      <span className="inline-block text-[11px] font-semibold px-2 py-0.5 rounded bg-[#F2EFE9] text-[#1E3A5F] mb-1">
                        {asset.type === "vehicle" ? "Kendaraan" : "Properti"}
                      </span>
                      <div className="font-bold text-sm text-[#1F2937]">{asset.name}</div>
                      <div className="text-xs text-[#4B5563] font-mono-code">
                        {asset.type === "vehicle"
                          ? `No. Polisi: ${asset.plateNumber || "-"} • Tahun ${asset.year || "-"}`
                          : `NOP PBB: ${asset.nopPbb || "-"} • ${asset.address || "-"}`}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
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
                onChange={(e) => setType(e.target.value as "vehicle" | "property")}
                className="w-full min-h-[44px] px-3 rounded-lg border border-[#E5E0D8] text-sm bg-white"
              >
                <option value="vehicle">Kendaraan (Mobil / Motor)</option>
                <option value="property">Properti (Rumah / Tanah)</option>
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
                placeholder={type === "vehicle" ? "Contoh: Avanza Hitam" : "Contoh: Rumah Utama Bekasi"}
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
            ) : (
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
            )}

            <div>
              <label htmlFor="asset-notes" className="block text-xs font-semibold mb-1">
                Catatan Tambahan
              </label>
              <textarea
                id="asset-notes"
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-[#E5E0D8] text-sm"
              />
            </div>

            <button
              type="submit"
              className="w-full min-h-[44px] rounded-lg bg-[#1E3A5F] text-white text-xs font-semibold hover:bg-[#162C48]"
            >
              Simpan Aset
            </button>
          </form>
        </div>
      )}
    </AppShell>
  );
}
