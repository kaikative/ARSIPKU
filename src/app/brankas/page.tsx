"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { AppShell } from "@/components/AppShell";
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
      {configured === null ? (
        <p className="text-sm text-[#4B5563]">Memeriksa status Brankas...</p>
      ) : forbidden ? (
        <div role="alert" className="p-5 bg-white rounded-xl border border-red-200 text-sm text-[#B91C1C]">
          Akses Brankas PIN hanya tersedia untuk Admin Keluarga.
        </div>
      ) : (
        <div className="space-y-6 max-w-3xl">
          {error && (
            <div role="alert" className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-[#B91C1C]">
              {error}
            </div>
          )}
          {notice && (
            <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-900">
              {notice}
            </div>
          )}

          {!configured ? (
            <form onSubmit={handleSetupPin} className="p-5 bg-white rounded-xl border border-[#E5E0D8] space-y-4">
              <h2 className="text-base font-bold text-[#1F2937]">Atur PIN Brankas (6 Angka)</h2>
              <p className="text-xs text-[#4B5563]">
                Gunakan PIN 6 angka untuk mengunci dokumen paling krusial seperti SHM, BPKB, Akta Jual Beli, dan Polis Asuransi Jiwa.
              </p>
              <div>
                <label htmlFor="setup-pin" className="block text-xs font-semibold mb-1">
                  PIN Baru (6 angka)
                </label>
                <input
                  id="setup-pin"
                  type="password"
                  inputMode="numeric"
                  pattern="\d{6}"
                  maxLength={6}
                  required
                  value={newPin}
                  onChange={(e) => setNewPin(e.target.value)}
                  className="w-full max-w-xs min-h-[44px] px-3 rounded-lg border border-[#E5E0D8] font-mono-code text-base tracking-widest"
                />
              </div>
              <button
                type="submit"
                className="min-h-[44px] px-5 rounded-lg bg-[#1E3A5F] text-white text-xs font-semibold"
              >
                Aktifkan PIN Brankas
              </button>
            </form>
          ) : !unlocked ? (
            <form onSubmit={handleUnlock} className="p-5 bg-white rounded-xl border border-[#E5E0D8] space-y-4">
              <h2 className="text-base font-bold text-[#1F2937]">Brankas Sedang Terkunci</h2>
              <p className="text-xs text-[#4B5563]">
                Masukkan PIN Brankas 6 angka untuk membuka akses sementara selama 10 menit.
              </p>
              <div>
                <label htmlFor="unlock-pin" className="block text-xs font-semibold mb-1">
                  PIN Brankas
                </label>
                <input
                  id="unlock-pin"
                  type="password"
                  inputMode="numeric"
                  maxLength={6}
                  required
                  value={pin}
                  onChange={(e) => setPin(e.target.value)}
                  className="w-full max-w-xs min-h-[44px] px-3 rounded-lg border border-[#E5E0D8] font-mono-code text-base tracking-widest"
                />
              </div>
              <button
                type="submit"
                className="min-h-[44px] px-5 rounded-lg bg-[#1E3A5F] text-white text-xs font-semibold"
              >
                Buka Brankas
              </button>
            </form>
          ) : (
            <div className="space-y-4">
              <div className="p-4 bg-amber-50 border border-amber-200 rounded-xl flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="text-sm font-bold text-[#92400E]">Brankas Terbuka Sementara</div>
                  <div className="text-xs text-[#92400E]">
                    Otomatis terkunci pada{" "}
                    <span className="font-mono-code">
                      {expiresAt ? new Date(expiresAt).toLocaleTimeString("id-ID") : "-"}
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleLock}
                  className="min-h-[44px] px-4 rounded-lg bg-[#1E3A5F] text-white text-xs font-semibold"
                >
                  Kunci Brankas Sekarang
                </button>
              </div>

              <div className="p-5 bg-white rounded-xl border border-[#E5E0D8] space-y-3">
                <h2 className="text-sm font-bold text-[#1F2937]">
                  Daftar Dokumen Brankas ({vaultDocs.length})
                </h2>
                {vaultDocs.length === 0 ? (
                  <p className="text-xs text-[#4B5563]">
                    Belum ada dokumen yang ditandai sebagai Brankas. Centang opsi Brankas saat menambah dokumen.
                  </p>
                ) : (
                  <ul className="divide-y divide-[#E5E0D8]">
                    {vaultDocs.map((doc) => (
                      <li key={doc.id} className="py-3 flex items-center justify-between gap-3">
                        <div>
                          <div className="text-sm font-semibold text-[#1F2937]">{doc.title}</div>
                          <div className="text-xs text-[#4B5563] font-mono-code">
                            {doc.documentNumber || "Tanpa nomor"} • {doc.physicalLocation || "-"}
                          </div>
                        </div>
                        <Link
                          href={`/dokumen?selected=${doc.id}`}
                          className="min-h-[44px] inline-flex items-center px-3.5 rounded-lg border border-[#E5E0D8] text-xs font-semibold text-[#1E3A5F]"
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
            <form onSubmit={handleSetupPin} className="p-5 bg-white rounded-xl border border-[#E5E0D8] space-y-3">
              <h3 className="text-sm font-bold text-[#1F2937]">Ganti PIN Brankas</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="old-pin" className="block text-xs font-semibold mb-1">
                    PIN Lama
                  </label>
                  <input
                    id="old-pin"
                    type="password"
                    inputMode="numeric"
                    maxLength={6}
                    required
                    value={currentPin}
                    onChange={(e) => setCurrentPin(e.target.value)}
                    className="w-full min-h-[44px] px-3 rounded-lg border border-[#E5E0D8] font-mono-code"
                  />
                </div>
                <div>
                  <label htmlFor="new-pin-change" className="block text-xs font-semibold mb-1">
                    PIN Baru (6 angka)
                  </label>
                  <input
                    id="new-pin-change"
                    type="password"
                    inputMode="numeric"
                    pattern="\d{6}"
                    maxLength={6}
                    required
                    value={newPin}
                    onChange={(e) => setNewPin(e.target.value)}
                    className="w-full min-h-[44px] px-3 rounded-lg border border-[#E5E0D8] font-mono-code"
                  />
                </div>
              </div>
              <button
                type="submit"
                className="min-h-[44px] px-4 rounded-lg border border-[#1E3A5F] text-[#1E3A5F] text-xs font-semibold"
              >
                Perbarui PIN Brankas
              </button>
            </form>
          )}
        </div>
      )}
    </AppShell>
  );
}
