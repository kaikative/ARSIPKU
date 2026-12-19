"use client";

import React, { useCallback, useEffect, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { PageHeader } from "@/components/PageHeader";
import { PageSkeleton } from "@/components/PageSkeleton";
import type { DocumentRecord } from "@/lib/types";

interface BundleItemSummary {
  id: string;
  token: string;
  title: string;
  watermarkText: string;
  passwordProtected: boolean;
  expiresAt: string;
  revokedAt: string | null;
  documentIds: string[];
  sharePath: string;
}

export default function BerbagiPage() {
  const [docs, setDocs] = useState<DocumentRecord[]>([]);
  const [bundles, setBundles] = useState<BundleItemSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [title, setTitle] = useState("");
  const [selectedDocIds, setSelectedDocIds] = useState<string[]>([]);
  const [watermarkText, setWatermarkText] = useState("");
  const [password, setPassword] = useState("");
  const [expiresInHours, setExpiresInHours] = useState(72);

  useEffect(() => {
    const today = new Date().toLocaleDateString("id-ID");
    setWatermarkText(`KHUSUS UNTUK PENDAFTARAN SEKOLAH / KPR - ${today}`);
  }, []);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [docRes, bundleRes] = await Promise.all([
        fetch("/api/documents", { cache: "no-store" }),
        fetch("/api/bundles", { cache: "no-store" }),
      ]);
      if (!bundleRes.ok) throw new Error("Gagal memuat paket berkas.");
      const [docData, bundleData] = await Promise.all([
        docRes.json(),
        bundleRes.json(),
      ]);
      setDocs(docData.documents || []);
      setBundles(bundleData.bundles || []);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Terjadi kesalahan.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  function toggleDoc(id: string) {
    setSelectedDocIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  }

  async function handleCreateBundle(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    const res = await fetch("/api/bundles", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title,
        documentIds: selectedDocIds,
        watermarkText,
        password: password || undefined,
        expiresInHours,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Gagal membuat Share Link.");
      return;
    }
    setTitle("");
    setSelectedDocIds([]);
    setPassword("");
    await loadData();
  }

  async function handleRevoke(id: string) {
    await fetch(`/api/bundles/${id}/revoke`, { method: "POST" });
    await loadData();
  }

  return (
    <AppShell title="Paket Berkas & Share Link Sementara">
      <div className="space-y-5">
        <PageHeader
          title="Berbagi Tautan"
          description="Buat tautan baca sementara dengan watermark keamanan untuk pihak luar."
        />
        {loading ? (
          <PageSkeleton variant="split" />
        ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form onSubmit={handleCreateBundle} className="lg:col-span-5 p-5 bg-card rounded-xl border border-border space-y-4 h-fit">
            <h2 className="text-sm font-bold text-foreground">Buat Paket Berkas Baru</h2>
            {error && (
              <div role="alert" className="p-3 rounded-lg bg-destructive/10 border border-destructive/30 text-xs text-destructive">
                {error}
              </div>
            )}
            <div>
              <label htmlFor="bundle-title" className="block text-xs font-semibold mb-1">
                Nama Paket Berkas
              </label>
              <input
                id="bundle-title"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Contoh: Paket Pengajuan KPR Bank"
                className="w-full min-h-[44px] px-3 rounded-lg border border-border text-base md:text-sm"
              />
            </div>

            <div>
              <span className="block text-xs font-semibold mb-1">
                Pilih Dokumen ({selectedDocIds.length} dipilih)
              </span>
              <div className="max-h-48 overflow-y-auto border border-border rounded-lg divide-y divide-border">
                {docs.length === 0 ? (
                  <p className="p-3 text-xs text-muted-foreground">Belum ada dokumen tersedia.</p>
                ) : (
                  docs.map((doc) => (
                    <label
                      key={doc.id}
                      className="flex items-center gap-2.5 p-2.5 text-xs hover:bg-background min-h-[44px]"
                    >
                      <input
                        type="checkbox"
                        checked={selectedDocIds.includes(doc.id)}
                        onChange={() => toggleDoc(doc.id)}
                        className="w-4 h-4"
                      />
                      <span className="font-medium text-foreground">{doc.title}</span>
                    </label>
                  ))
                )}
              </div>
            </div>

            <div>
              <label htmlFor="bundle-wm" className="block text-xs font-semibold mb-1">
                Teks Watermark Wajib
              </label>
              <input
                id="bundle-wm"
                required
                value={watermarkText}
                onChange={(e) => setWatermarkText(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-lg border border-border text-base tabular-nums md:text-sm"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label htmlFor="bundle-pass" className="block text-xs font-semibold mb-1">
                  Password (opsional)
                </label>
                <input
                  id="bundle-pass"
                  type="text"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Kosongkan jika bebas"
                  className="w-full min-h-[44px] px-3 rounded-lg border border-border text-base md:text-sm"
                />
              </div>
              <div>
                <label htmlFor="bundle-exp" className="block text-xs font-semibold mb-1">
                  Masa Berlaku
                </label>
                <select
                  id="bundle-exp"
                  value={expiresInHours}
                  onChange={(e) => setExpiresInHours(Number(e.target.value))}
                  className="w-full min-h-[44px] px-2.5 rounded-lg border border-border text-base bg-card md:text-sm"
                >
                  <option value={24}>24 Jam</option>
                  <option value={72}>3 Hari (72 Jam)</option>
                  <option value={168}>7 Hari</option>
                </select>
              </div>
            </div>

            <button
              type="submit"
              className="w-full min-h-[44px] rounded-lg bg-primary text-primary-foreground text-xs font-semibold hover:bg-primary/90"
            >
              Terbitkan Share Link Sementara
            </button>
          </form>

          <div className="lg:col-span-7 space-y-3">
            <h2 className="text-sm font-bold text-foreground">Daftar Tautan Berbagi ({bundles.length})</h2>
            {bundles.length === 0 ? (
              <div className="p-6 bg-card rounded-xl border border-border text-sm text-muted-foreground">
                Belum ada Paket Berkas yang dibuat.
              </div>
            ) : (
              bundles.map((b) => {
                const isExpired = new Date(b.expiresAt).getTime() < Date.now();
                const active = !b.revokedAt && !isExpired;
                const fullUrl =
                  typeof window !== "undefined"
                    ? `${window.location.origin}${b.sharePath}`
                    : b.sharePath;
                return (
                  <div key={b.id} className="p-4 bg-card rounded-xl border border-border space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="font-bold text-sm text-foreground">{b.title}</div>
                        <div className="text-xs text-muted-foreground">
                          {b.documentIds.length} dokumen • {b.passwordProtected ? "Dilindungi Password" : "Tanpa Password"}
                        </div>
                      </div>
                      <span
                        className={`text-[11px] font-semibold px-2.5 py-1 rounded ${
                          b.revokedAt
                            ? "bg-destructive/15 text-destructive"
                            : isExpired
                              ? "bg-muted text-muted-foreground"
                              : "bg-emerald-100 dark:bg-emerald-950/60 text-emerald-900 dark:text-emerald-300"
                        }`}
                      >
                        {b.revokedAt ? "Dicabut" : isExpired ? "Kedaluwarsa" : "Aktif"}
                      </span>
                    </div>
                    <div className="text-xs tabular-nums bg-background p-2 rounded border border-border break-all">
                      {fullUrl}
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
                      <span>Berlaku s.d. {new Date(b.expiresAt).toLocaleString("id-ID")}</span>
                      {active && (
                        <button
                          type="button"
                          onClick={() => handleRevoke(b.id)}
                          className="min-h-[44px] px-3 rounded-lg border border-destructive/30 text-destructive font-semibold"
                        >
                          Cabut Akses Sekarang
                        </button>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}
      </div>
    </AppShell>
  );
}
