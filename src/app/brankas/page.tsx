"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { AppShell } from "@/components/AppShell";
import { PageHeader } from "@/components/PageHeader";
import { PageSkeleton } from "@/components/PageSkeleton";
import { PasswordInput } from "@/components/PasswordInput";
import type { DocumentRecord } from "@/lib/types";

export default function BrankasPage() {
  const [configured, setConfigured] = useState<boolean | null>(null);
  const [unlocked, setUnlocked] = useState(false);
  const [expiresAt, setExpiresAt] = useState<number | null>(null);
  const [vaultDocs, setVaultDocs] = useState<DocumentRecord[]>([]);
  const [pin, setPin] = useState("");
  const [currentPin, setCurrentPin] = useState("");
  const [newPin, setNewPin] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [forbidden, setForbidden] = useState(false);

  const loadVaultState = useCallback(async () => {
    setError("");
    const res = await fetch("/api/vault/lock", { cache: "no-store" });
    if (res.status === 403) {
      setForbidden(true);
      setConfigured(false);
      return;
    }
    const data = await res.json();
    setConfigured(Boolean(data.vaultConfigured));
    setUnlocked(Boolean(data.vaultUnlocked));
    setExpiresAt(data.vaultExpiresAt || null);

    if (data.vaultUnlocked) {
      const docsRes = await fetch("/api/documents?vaultOnly=1", { cache: "no-store" });
      if (docsRes.ok) {
        const docsData = await docsRes.json();
        setVaultDocs(docsData.documents || []);
      }
    } else {
      setVaultDocs([]);
    }
  }, []);

  useEffect(() => {
    loadVaultState();
  }, [loadVaultState]);

  async function handleSetupPin(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setNotice("");
    const res = await fetch("/api/vault/setup", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        pin: newPin,
        ...(configured ? { currentPin } : {}),
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Gagal menyimpan PIN Brankas.");
      return;
    }
    setNewPin("");
    setCurrentPin("");
    setNotice("PIN Brankas berhasil disimpan. Silakan buka kunci Brankas.");
    await loadVaultState();
  }

  async function handleUnlock(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setNotice("");
    const res = await fetch("/api/vault/unlock", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ pin }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Gagal membuka Brankas.");
      return;
    }
    setPin("");
    await loadVaultState();
  }

  async function handleLock() {
    await fetch("/api/vault/lock", { method: "POST" });
    await loadVaultState();
  }

  return (
    <AppShell title="Brankas PIN Dokumen Sensitif">
      <div className="space-y-5">
        <PageHeader
          title="Brankas PIN"
          description="Kunci dokumen paling krusial keluarga dengan PIN 6 angka."
        />
        {configured === null ? (
          <PageSkeleton variant="form" />
        ) : forbidden ? (
        <div role="alert" className="p-5 bg-card rounded-xl border border-destructive/30 text-sm text-destructive">
          Akses Brankas PIN hanya tersedia untuk Admin Keluarga.
        </div>
      ) : (
        <div className="space-y-6 max-w-3xl">
          {error && (
            <div role="alert" className="p-3 rounded-lg bg-destructive/10 border border-destructive/30 text-xs text-destructive">
              {error}
            </div>
          )}
          {notice && (
            <div className="p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 text-xs text-emerald-900 dark:text-emerald-300">
              {notice}
            </div>
          )}

          {!configured ? (
            <form onSubmit={handleSetupPin} className="p-5 bg-card rounded-xl border border-border space-y-4">
              <h2 className="text-base font-bold text-foreground">Atur PIN Brankas (6 Angka)</h2>
              <p className="text-xs text-muted-foreground">
                Gunakan PIN 6 angka untuk mengunci dokumen paling krusial seperti SHM, BPKB, Akta Jual Beli, dan Polis Asuransi Jiwa.
              </p>
              <div>
                <label htmlFor="setup-pin" className="block text-xs font-semibold mb-1">
                  PIN Baru (6 angka)
                </label>
                <PasswordInput
                  id="setup-pin"
                  inputMode="numeric"
                  autoComplete="new-password"
                  pattern="\d{6}"
                  maxLength={6}
                  required
                  value={newPin}
                  onChange={(e) => setNewPin(e.target.value)}
                  className="max-w-xs tabular-nums tracking-widest"
                  showToggleLabel={{ show: "Tampilkan PIN", hide: "Sembunyikan PIN" }}
                />
              </div>
              <button
                type="submit"
                className="min-h-[44px] px-5 rounded-lg bg-primary text-primary-foreground text-xs font-semibold"
              >
                Aktifkan PIN Brankas
              </button>
            </form>
          ) : !unlocked ? (
            <form onSubmit={handleUnlock} className="p-5 bg-card rounded-xl border border-border space-y-4">
              <h2 className="text-base font-bold text-foreground">Brankas Sedang Terkunci</h2>
              <p className="text-xs text-muted-foreground">
                Masukkan PIN Brankas 6 angka untuk membuka akses sementara selama 10 menit.
              </p>
              <div>
                <label htmlFor="unlock-pin" className="block text-xs font-semibold mb-1">
                  PIN Brankas
                </label>
                <PasswordInput
                  id="unlock-pin"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  required
                  value={pin}
                  onChange={(e) => setPin(e.target.value)}
                  className="max-w-xs tabular-nums tracking-widest"
                  showToggleLabel={{ show: "Tampilkan PIN", hide: "Sembunyikan PIN" }}
                />
              </div>
              <button
                type="submit"
                className="min-h-[44px] px-5 rounded-lg bg-primary text-primary-foreground text-xs font-semibold"
              >
                Buka Brankas
              </button>
            </form>
          ) : (
            <div className="space-y-4">
              <div className="p-4 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900 rounded-xl flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="text-sm font-bold text-amber-700 dark:text-amber-400">Brankas Terbuka Sementara</div>
                  <div className="text-xs text-amber-700 dark:text-amber-400">
                    Otomatis terkunci pada{" "}
                    <span className="tabular-nums">
                      {expiresAt ? new Date(expiresAt).toLocaleTimeString("id-ID") : "-"}
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleLock}
                  className="min-h-[44px] px-4 rounded-lg bg-primary text-primary-foreground text-xs font-semibold"
                >
                  Kunci Brankas Sekarang
                </button>
              </div>

              <div className="p-5 bg-card rounded-xl border border-border space-y-3">
                <h2 className="text-sm font-bold text-foreground">
                  Daftar Dokumen Brankas ({vaultDocs.length})
                </h2>
                {vaultDocs.length === 0 ? (
                  <p className="text-xs text-muted-foreground">
                    Belum ada dokumen yang ditandai sebagai Brankas. Centang opsi Brankas saat menambah dokumen.
                  </p>
                ) : (
                  <ul className="divide-y divide-border">
                    {vaultDocs.map((doc) => (
                      <li key={doc.id} className="py-3 flex items-center justify-between gap-3">
                        <div>
                          <div className="text-sm font-semibold text-foreground">{doc.title}</div>
                          <div className="text-xs text-muted-foreground tabular-nums">
                            {doc.documentNumber || "Tanpa nomor"} • {doc.physicalLocation || "-"}
                          </div>
                        </div>
                        <Link
                          href={`/dokumen?selected=${doc.id}`}
                          className="min-h-[44px] inline-flex items-center px-3.5 rounded-lg border border-border text-xs font-semibold text-primary"
                        >
                          Buka Berkas
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          )}

          {configured && (
            <form onSubmit={handleSetupPin} className="p-5 bg-card rounded-xl border border-border space-y-3">
              <h3 className="text-sm font-bold text-foreground">Ganti PIN Brankas</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="old-pin" className="block text-xs font-semibold mb-1">
                    PIN Lama
                  </label>
                  <PasswordInput
                    id="old-pin"
                    inputMode="numeric"
                    autoComplete="current-password"
                    maxLength={6}
                    required
                    value={currentPin}
                    onChange={(e) => setCurrentPin(e.target.value)}
                    className="tabular-nums tracking-widest"
                    showToggleLabel={{ show: "Tampilkan PIN lama", hide: "Sembunyikan PIN lama" }}
                  />
                </div>
                <div>
                  <label htmlFor="new-pin-change" className="block text-xs font-semibold mb-1">
                    PIN Baru (6 angka)
                  </label>
                  <PasswordInput
                    id="new-pin-change"
                    inputMode="numeric"
                    autoComplete="new-password"
                    pattern="\d{6}"
                    maxLength={6}
                    required
                    value={newPin}
                    onChange={(e) => setNewPin(e.target.value)}
                    className="tabular-nums tracking-widest"
                    showToggleLabel={{ show: "Tampilkan PIN baru", hide: "Sembunyikan PIN baru" }}
                  />
                </div>
              </div>
              <button
                type="submit"
                className="min-h-[44px] px-4 rounded-lg border border-primary text-primary text-xs font-semibold"
              >
                Perbarui PIN Brankas
              </button>
            </form>
          )}
        </div>
      )}
      </div>
    </AppShell>
  );
}
