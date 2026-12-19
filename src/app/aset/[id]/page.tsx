"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { CarFrontIcon } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { PageHeader } from "@/components/PageHeader";
import { PageSkeleton } from "@/components/PageSkeleton";
import { VehicleLogbookTabs } from "@/components/VehicleLogbookTabs";
import { compressImageIfNeeded } from "@/lib/client/compressImage";
import type { Asset, DocumentRecord, PublicFamilyMember } from "@/lib/types";

interface AssetWithPhoto extends Asset {
  photoUrl?: string | null;
}

export default function AssetDetailPage() {
  const params = useParams<{ id: string }>();
  const [me, setMe] = useState<PublicFamilyMember | null>(null);
  const [asset, setAsset] = useState<AssetWithPhoto | null>(null);
  const [documents, setDocuments] = useState<DocumentRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [photoBusy, setPhotoBusy] = useState(false);
  const [photoNotice, setPhotoNotice] = useState("");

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

  async function handleUploadPhoto(files: FileList | null) {
    const raw = files?.[0];
    if (!raw || !asset) return;
    setPhotoBusy(true);
    setPhotoNotice("");
    setError("");
    try {
      const compressed = await compressImageIfNeeded(raw);
      const fd = new FormData();
      fd.append("photo", compressed);
      const res = await fetch(`/api/assets/${asset.id}/photo`, {
        method: "POST",
        body: fd,
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Gagal mengunggah foto aset.");
        return;
      }
      setAsset(data.asset);
      setPhotoNotice("Foto utama aset berhasil diperbarui.");
    } catch {
      setError("Gagal memproses foto aset.");
    } finally {
      setPhotoBusy(false);
    }
  }

  async function handleDeletePhoto() {
    if (!asset) return;
    setPhotoBusy(true);
    setPhotoNotice("");
    setError("");
    try {
      const res = await fetch(`/api/assets/${asset.id}/photo`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Gagal menghapus foto aset.");
        return;
      }
      setAsset(data.asset);
      setPhotoNotice("Foto aset dihapus.");
    } finally {
      setPhotoBusy(false);
    }
  }

  return (
    <AppShell title={asset ? asset.name : "Detail Aset"} backHref="/aset">
      {loading ? (
        <PageSkeleton variant="list" />
      ) : error && !asset ? (
        <div role="alert" className="p-4 rounded-xl bg-destructive/10 border border-destructive/30 text-sm text-destructive">
          {error || "Aset tidak ditemukan."}
        </div>
      ) : asset ? (
        <div className="space-y-6">
          <PageHeader
            breadcrumbs={[
              { label: "Dasbor", href: "/" },
              { label: "Aset & Kendaraan", href: "/aset" },
              { label: asset.name },
            ]}
            title={asset.name}
            description="Ringkasan aset, dokumen terkait, dan logbook perawatan."
          />
          {error && (
            <div role="alert" className="p-3 rounded-lg bg-destructive/10 border border-destructive/30 text-xs text-destructive">
              {error}
            </div>
          )}
          {photoNotice && (
            <div className="p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 text-xs text-emerald-900 dark:text-emerald-300">
              {photoNotice}
            </div>
          )}

          <div className="p-5 bg-card rounded-xl border border-border space-y-4">
            <div className="flex flex-wrap items-start gap-4">
              {asset.photoUrl ? (
                <img
                  src={asset.photoUrl}
                  alt={asset.name}
                  width={128}
                  height={128}
                  className="w-28 h-28 sm:w-32 sm:h-32 rounded-2xl object-cover border border-border bg-background shrink-0"
                />
              ) : (
                <div
                  aria-hidden="true"
                  className="w-28 h-28 sm:w-32 sm:h-32 rounded-2xl bg-muted border border-border flex flex-col items-center justify-center text-primary shrink-0"
                >
                  <CarFrontIcon className="w-8 h-8" aria-hidden="true" />
                  <span className="text-[11px] font-semibold mt-1">Belum ada foto</span>
                </div>
              )}

              <div className="flex-1 min-w-0 space-y-2">
                <div className="flex items-center justify-between gap-3 flex-wrap">
                  <span
                    className={`text-xs font-semibold px-2.5 py-1 rounded ${
                      asset.type === "electronics"
                        ? "bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-400"
                        : "bg-muted text-primary"
                    }`}
                  >
                    {asset.type === "vehicle"
                      ? "Kendaraan"
                      : asset.type === "property"
                        ? "Properti"
                        : "Elektronik & Garansi"}
                  </span>
                  <Link href="/aset" className="text-xs font-semibold text-primary hover:underline">
                    Kembali ke Daftar Aset
                  </Link>
                </div>

                <h2 className="text-lg font-bold text-foreground">{asset.name}</h2>
                <div className="text-sm text-muted-foreground tabular-nums">
                  {asset.type === "vehicle"
                    ? `Nomor Polisi: ${asset.plateNumber || "-"} | Tahun: ${asset.year || "-"}`
                    : asset.type === "property"
                      ? `NOP PBB: ${asset.nopPbb || "-"} | Alamat: ${asset.address || "-"}`
                      : `Merk: ${asset.brandModel || "-"} | SN: ${asset.serialNumber || "-"}`}
                </div>
                {asset.type === "electronics" && (
                  <div className="text-xs text-muted-foreground tabular-nums">
                    Beli: {asset.purchaseDate || "-"} | Garansi s.d.: {asset.warrantyExpiryDate || "-"}
                    {asset.nextMaintenanceDate ? ` | Perawatan: ${asset.nextMaintenanceDate}` : ""}
                  </div>
                )}
                {asset.notes && <p className="text-xs text-muted-foreground">{asset.notes}</p>}

                <div className="pt-1 flex flex-wrap gap-2">
                  <label className="min-h-[44px] inline-flex items-center px-3.5 rounded-lg bg-primary text-primary-foreground text-xs font-semibold hover:bg-primary/90 cursor-pointer">
                    <span>{photoBusy ? "Mengunggah..." : asset.photoUrl ? "Ganti Foto (Kamera)" : "Foto Kamera HP"}</span>
                    <input
                      type="file"
                      accept="image/*"
                      capture="environment"
                      disabled={photoBusy}
                      className="sr-only"
                      onChange={(e) => handleUploadPhoto(e.target.files)}
                    />
                  </label>
                  <label className="min-h-[44px] inline-flex items-center px-3.5 rounded-lg border border-border bg-background text-xs font-semibold text-foreground cursor-pointer">
                    <span>Pilih Galeri</span>
                    <input
                      type="file"
                      accept="image/*"
                      disabled={photoBusy}
                      className="sr-only"
                      onChange={(e) => handleUploadPhoto(e.target.files)}
                    />
                  </label>
                  {asset.photoUrl && (
                    <button
                      type="button"
                      disabled={photoBusy}
                      onClick={handleDeletePhoto}
                      className="min-h-[44px] px-3.5 rounded-lg border border-destructive/30 text-xs font-semibold text-destructive"
                    >
                      Hapus Foto
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>

          {asset.type === "vehicle" ? (
            <VehicleLogbookTabs asset={asset} documents={documents} me={me} />
          ) : (
            <div className="p-5 bg-card rounded-xl border border-border space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-foreground">Dokumen Terkait Aset Ini</h3>
                <Link
                  href={`/dokumen?assetId=${asset.id}&new=1`}
                  className="min-h-[44px] inline-flex items-center px-3.5 rounded-lg bg-primary text-primary-foreground text-xs font-semibold"
                >
                  + Tambah Dokumen Aset
                </Link>
              </div>
              {documents.length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  Belum ada dokumen yang ditautkan ke aset ini.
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
        </div>
      ) : null}
    </AppShell>
  );
}
