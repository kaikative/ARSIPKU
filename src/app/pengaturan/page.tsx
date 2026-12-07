"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { AppShell } from "@/components/AppShell";

export default function PengaturanPage() {
  const [emailEnabled, setEmailEnabled] = useState(true);
  const [emailRecipientsText, setEmailRecipientsText] = useState("");
  const [telegramEnabled, setTelegramEnabled] = useState(false);
  const [telegramChatId, setTelegramChatId] = useState("");
  const [includeVaultBackup, setIncludeVaultBackup] = useState(false);
  const [vaultUnlocked, setVaultUnlocked] = useState(false);
  const [loading, setLoading] = useState(true);
  const [forbidden, setForbidden] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    Promise.all([
      fetch("/api/settings/notifications", { cache: "no-store" }),
      fetch("/api/auth/me", { cache: "no-store" }),
    ])
      .then(async ([setRes, meRes]) => {
        if (setRes.status === 403) {
          setForbidden(true);
          return;
        }
        const setData = await setRes.json();
        const meData = await meRes.json();
        if (setData.settings) {
          setEmailEnabled(Boolean(setData.settings.emailEnabled));
          setEmailRecipientsText((setData.settings.emailRecipients || []).join(", "));
          setTelegramEnabled(Boolean(setData.settings.telegramEnabled));
          setTelegramChatId(setData.settings.telegramChatId || "");
        }
        setVaultUnlocked(Boolean(meData.vaultUnlocked));
      })
      .catch(() => setError("Gagal memuat pengaturan."))
      .finally(() => setLoading(false));
  }, []);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setNotice("");
    const recipients = emailRecipientsText
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

    const res = await fetch("/api/settings/notifications", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        emailEnabled,
        emailRecipients: recipients,
        telegramEnabled,
        telegramChatId,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Gagal menyimpan pengaturan notifikasi.");
      return;
    }
    setNotice("Pengaturan pengingat H-30, H-7, dan H-1 berhasil disimpan.");
  }

  return (
    <AppShell title="Pengaturan & Backup Keluarga">
      {loading ? (
        <p className="text-sm text-[#4B5563]">Memuat pengaturan...</p>
      ) : forbidden ? (
        <div role="alert" className="p-4 bg-white rounded-xl border border-red-200 text-sm text-[#B91C1C]">
          Hanya Admin Keluarga yang dapat mengakses pengaturan notifikasi dan backup penuh.
        </div>
      ) : (
        <div className="space-y-6 max-w-2xl">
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

          <form onSubmit={handleSave} className="p-5 bg-white rounded-xl border border-[#E5E0D8] space-y-4">
            <h2 className="text-sm font-bold text-[#1F2937]">
              Pengingat Jatuh Tempo Otomatis (H-30, H-7, H-1)
            </h2>

            <label className="flex items-center gap-2 text-xs font-semibold min-h-[44px]">
              <input
                type="checkbox"
                checked={emailEnabled}
                onChange={(e) => setEmailEnabled(e.target.checked)}
                className="w-4 h-4"
              />
              <span>Aktifkan Pengingat Email</span>
            </label>

            <div>
              <label htmlFor="email-rec" className="block text-xs font-semibold mb-1">
                Daftar Email Penerima (pisahkan dengan koma)
              </label>
              <input
                id="email-rec"
                value={emailRecipientsText}
                onChange={(e) => setEmailRecipientsText(e.target.value)}
                placeholder="ayah@keluarga.id, ibu@keluarga.id"
                className="w-full min-h-[44px] px-3 rounded-lg border border-[#E5E0D8] text-sm"
              />
            </div>

            <label className="flex items-center gap-2 text-xs font-semibold min-h-[44px]">
              <input
                type="checkbox"
                checked={telegramEnabled}
                onChange={(e) => setTelegramEnabled(e.target.checked)}
                className="w-4 h-4"
              />
              <span>Aktifkan Pengingat Telegram Bot</span>
            </label>

            <div>
              <label htmlFor="tg-chat" className="block text-xs font-semibold mb-1">
                Telegram Chat ID Keluarga
              </label>
              <input
                id="tg-chat"
                value={telegramChatId}
                onChange={(e) => setTelegramChatId(e.target.value)}
                placeholder="Contoh: -1001234567890"
                className="w-full min-h-[44px] px-3 rounded-lg border border-[#E5E0D8] text-sm font-mono-code"
              />
            </div>

            <button
              type="submit"
              className="min-h-[44px] px-5 rounded-lg bg-[#1E3A5F] text-white text-xs font-semibold hover:bg-[#162C48]"
            >
              Simpan Pengaturan Pengingat
            </button>
          </form>

          {/* Export Backup Penuh ZIP */}
          <section className="p-5 bg-white rounded-xl border border-[#E5E0D8] space-y-4">
            <div>
              <h2 className="text-sm font-bold text-[#1F2937]">Export Backup Penuh Keluarga (ZIP)</h2>
              <p className="text-xs text-[#4B5563] mt-1">
                Unduh seluruh lampiran dokumen tersusun per kategori Bantex beserta file metadata JSON dan CSV untuk cadangan offline mandiri.
              </p>
            </div>

            <label className="flex items-center gap-2 text-xs font-semibold min-h-[44px]">
              <input
                type="checkbox"
                checked={includeVaultBackup}
                onChange={(e) => setIncludeVaultBackup(e.target.checked)}
                className="w-4 h-4"
              />
              <span>Sertakan Dokumen Brankas PIN</span>
            </label>

            {includeVaultBackup && !vaultUnlocked && (
              <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-xs text-[#92400E]">
                Sesi Brankas saat ini terkunci.{" "}
                <Link href="/brankas" className="font-bold underline">
                  Buka PIN Brankas terlebih dahulu
                </Link>{" "}
                sebelum mengunduh backup lengkap.
              </div>
            )}

            <a
              href={`/api/backup/export?includeVault=${includeVaultBackup ? "true" : "false"}`}
              className="min-h-[44px] inline-flex items-center px-5 rounded-lg bg-[#1E3A5F] text-white text-xs font-semibold hover:bg-[#162C48]"
            >
              Unduh Arsip Backup (ZIP)
            </a>
          </section>
        </div>
      )}
    </AppShell>
  );
}
