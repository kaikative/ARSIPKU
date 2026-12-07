"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { AppShell } from "@/components/AppShell";
import { VehicleLogbookTabs } from "@/components/VehicleLogbookTabs";
import type { Asset, DocumentRecord, PublicFamilyMember } from "@/lib/types";

export default function AssetDetailPage() {
  const params = useParams<{ id: string }>();
  const [me, setMe] = useState<PublicFamilyMember | null>(null);
  const [asset, setAsset] = useState<Asset | null>(null);
  const [documents, setDocuments] = useState<DocumentRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    Promise.all([
      fetch("/api/auth/me", { cache: "no-store" }).then((r) => r.json()),
      fetch(`/api/assets/${params.id}`, { cache: "no-store" }).then(async (res) => {
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Aset tidak ditemukan.");
        return data;
      }),
    ])
      .then(([meData, assetData]) => {
        setMe(meData.member || null);
        setAsset(assetData.asset);
        setDocuments(assetData.documents || []);
      })
      .catch((e) => setError(e instanceof Error ? e.message : "Gagal memuat aset."))
      .finally(() => setLoading(false));
  }, [params.id]);

  return (
    <AppShell title={asset ? asset.name : "Detail Aset"}>
      {loading ? (
        <p className="text-sm text-[#4B5563]">Memuat detail aset...</p>
      ) : error || !asset ? (
        <div role="alert" className="p-4 rounded-xl bg-red-50 border border-red-200 text-sm text-[#B91C1C]">
          {error || "Aset tidak ditemukan."}
        </div>
      ) : (
        <div className="space-y-6">
          <div className="p-5 bg-white rounded-xl border border-[#E5E0D8] space-y-2">
            <div className="flex items-center justify-between gap-3">
              <span className="text-xs font-semibold px-2.5 py-1 rounded bg-[#F2EFE9] text-[#1E3A5F]">
                {asset.type === "vehicle" ? "Kendaraan" : "Properti"}
              </span>
              <Link href="/aset" className="text-xs font-semibold text-[#1E3A5F] hover:underline">
                Kembali ke Daftar Aset
              </Link>
            </div>
            <h2 className="text-lg font-bold text-[#1F2937]">{asset.name}</h2>
            <div className="text-sm text-[#4B5563] font-mono-code">
              {asset.type === "vehicle"
                ? `Nomor Polisi: ${asset.plateNumber || "-"} | Tahun: ${asset.year || "-"}`
                : `NOP PBB: ${asset.nopPbb || "-"} | Alamat: ${asset.address || "-"}`}
            </div>
            {asset.notes && <p className="text-xs text-[#4B5563] pt-1">{asset.notes}</p>}
          </div>

          {asset.type === "vehicle" ? (
            <VehicleLogbookTabs asset={asset} documents={documents} me={me} />
          ) : (
            <div className="p-5 bg-white rounded-xl border border-[#E5E0D8] space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-[#1F2937]">Dokumen Terkait Aset Ini</h3>
                <Link
                  href={`/dokumen?assetId=${asset.id}&new=1`}
                  className="min-h-[44px] inline-flex items-center px-3.5 rounded-lg bg-[#1E3A5F] text-white text-xs font-semibold"
                >
                  + Tambah Dokumen Aset
                </Link>
              </div>
              {documents.length === 0 ? (
                <p className="text-xs text-[#4B5563]">
                  Belum ada dokumen yang ditautkan ke aset ini.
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
        </div>
      )}
    </AppShell>
  );
}
