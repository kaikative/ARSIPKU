"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { AppShell } from "@/components/AppShell";
import { PageHeader } from "@/components/PageHeader";
import { PageSkeleton } from "@/components/PageSkeleton";
import { ACTIVITY_ACTION_LABELS } from "@/lib/audit/activityLog";
import type { ActivityLogEntry } from "@/lib/types";

function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; i++) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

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

  // Push Notification State
  const [notifPermission, setNotifPermission] = useState<string>("default");
  const [pushSubscribed, setPushSubscribed] = useState(false);
  const [vapidPublicKey, setVapidPublicKey] = useState<string | null>(null);
  const [pushBusy, setPushBusy] = useState(false);

  // Audit Log State
  const [auditLogs, setAuditLogs] = useState<ActivityLogEntry[]>([]);
  const [auditPrefix, setAuditPrefix] = useState("");
  const [auditLoading, setAuditLoading] = useState(false);

  const loadAuditLogs = useCallback(async (prefix: string) => {
    setAuditLoading(true);
    try {
      const qs = prefix ? `?prefix=${encodeURIComponent(prefix)}&limit=50` : "?limit=50";
      const res = await fetch(`/api/audit${qs}`, { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        setAuditLogs(data.logs || []);
      }
    } finally {
      setAuditLoading(false);
    }
  }, []);

  useEffect(() => {
    if (typeof window !== "undefined" && "Notification" in window) {
      setNotifPermission(Notification.permission);
    } else {
      setNotifPermission("unsupported");
    }

    Promise.all([
      fetch("/api/settings/notifications", { cache: "no-store" }),
      fetch("/api/auth/me", { cache: "no-store" }),
      fetch("/api/notifications/push", { cache: "no-store" }),
    ])
      .then(async ([setRes, meRes, pushRes]) => {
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

        if (pushRes.ok) {
          const pushData = await pushRes.json();
          setPushSubscribed(Boolean(pushData.subscribed));
          setVapidPublicKey(pushData.vapidPublicKey || null);
        }
        await loadAuditLogs("");
      })
      .catch(() => setError("Gagal memuat pengaturan."))
      .finally(() => setLoading(false));
  }, [loadAuditLogs]);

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

  async function handleEnableDeviceNotifications() {
    setError("");
    setNotice("");
    if (typeof window === "undefined" || !("Notification" in window)) {
      setError("Browser ini belum mendukung notifikasi desktop/mobile.");
      return;
    }

    setPushBusy(true);
    try {
      const perm = await Notification.requestPermission();
      setNotifPermission(perm);
      if (perm !== "granted") {
        setError("Izin notifikasi ditolak di browser Anda.");
        return;
      }

      if (vapidPublicKey && "serviceWorker" in navigator) {
        const reg = await navigator.serviceWorker.ready;
        const appKey = urlBase64ToUint8Array(vapidPublicKey);
        const sub = await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: appKey.buffer as ArrayBuffer,
        });
        const subJson = sub.toJSON();
        if (subJson.endpoint && subJson.keys?.p256dh && subJson.keys?.auth) {
          const res = await fetch("/api/notifications/push", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              endpoint: subJson.endpoint,
              keys: { p256dh: subJson.keys.p256dh, auth: subJson.keys.auth },
            }),
          });
          if (res.ok) {
            setPushSubscribed(true);
          }
        }
      }

      setNotice("Izin notifikasi perangkat aktif. Silakan coba tombol Kirim Tes Notifikasi.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal mengaktifkan notifikasi.");
    } finally {
      setPushBusy(false);
    }
  }

  async function handleTestDeviceNotification() {
    setError("");
    setNotice("");
    if (typeof window === "undefined" || !("Notification" in window)) {
      setError("Browser tidak mendukung API Notifikasi.");
      return;
    }
    if (Notification.permission !== "granted") {
      setError("Aktifkan izin notifikasi perangkat terlebih dahulu.");
      return;
    }
    try {
      if ("serviceWorker" in navigator) {
        const reg = await navigator.serviceWorker.ready;
        await reg.showNotification("Tes Pengingat ARSIPKU", {
          body: "Notifikasi jatuh tempo STNK, dokumen, & garansi sudah aktif di perangkat ini.",
          tag: "arsipku-test",
          data: { url: "/kalender" },
        });
      } else {
        new Notification("Tes Pengingat ARSIPKU", {
          body: "Notifikasi pengingat ARSIPKU aktif.",
        });
      }
      setNotice("Notifikasi tes dikirim ke perangkat ini.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal menampilkan notifikasi tes.");
    }
  }

  async function handleUnsubscribePush() {
    setPushBusy(true);
    try {
      await fetch("/api/notifications/push", { method: "DELETE" });
      setPushSubscribed(false);
      setNotice("Langganan push server pada perangkat ini telah dihapus.");
    } finally {
      setPushBusy(false);
    }
  }

  return (
    <AppShell title="Pengaturan & Backup Keluarga">
      <div className="space-y-5">
        <PageHeader
          title="Pengaturan Sistem"
          description="Kelola pengingat otomatis, notifikasi perangkat, log aktivitas, dan backup data."
        />
        {loading ? (
          <PageSkeleton variant="form" />
        ) : forbidden ? (
        <div role="alert" className="p-4 bg-card rounded-xl border border-destructive/30 text-sm text-destructive">
          Hanya Admin Keluarga yang dapat mengakses pengaturan notifikasi, audit log, dan backup penuh.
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

          <form onSubmit={handleSave} className="p-5 bg-card rounded-xl border border-border space-y-4">
            <h2 className="text-sm font-bold text-foreground">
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
                className="w-full min-h-[44px] px-3 rounded-lg border border-border text-base md:text-sm"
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
                className="w-full min-h-[44px] px-3 rounded-lg border border-border text-base md:text-sm tabular-nums"
              />
            </div>

            <button
              type="submit"
              className="min-h-[44px] px-5 rounded-lg bg-primary text-primary-foreground text-xs font-semibold hover:bg-primary/90"
            >
              Simpan Pengaturan Pengingat
            </button>
          </form>

          {/* PWA & Notifikasi Push Perangkat */}
          <section className="p-5 bg-card rounded-xl border border-border space-y-3">
            <div>
              <h2 className="text-sm font-bold text-foreground">
                Aplikasi HP (PWA) & Notifikasi Push Perangkat
              </h2>
              <p className="text-xs text-muted-foreground mt-1">
                Aktifkan notifikasi browser/HP agar pengingat dokumen tampil langsung sebagai notifikasi.
              </p>
            </div>
            <div className="text-xs tabular-nums text-muted-foreground">
              Status izin perangkat:{" "}
              <span className="font-bold text-foreground">{notifPermission}</span> | Langganan Push Server:{" "}
              <span className="font-bold text-foreground">{pushSubscribed ? "Terdaftar" : "Belum terdaftar"}</span>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={pushBusy}
                onClick={handleEnableDeviceNotifications}
                className="min-h-[44px] px-4 rounded-lg bg-primary text-primary-foreground text-xs font-semibold hover:bg-primary/90 disabled:opacity-50"
              >
                Aktifkan Notifikasi Perangkat
              </button>
              <button
                type="button"
                onClick={handleTestDeviceNotification}
                className="min-h-[44px] px-4 rounded-lg border border-border bg-background text-xs font-semibold text-foreground hover:bg-muted"
              >
                Kirim Tes Notifikasi
              </button>
              {pushSubscribed && (
                <button
                  type="button"
                  disabled={pushBusy}
                  onClick={handleUnsubscribePush}
                  className="min-h-[44px] px-4 rounded-lg border border-destructive/30 text-xs font-semibold text-destructive"
                >
                  Putuskan Push
                </button>
              )}
            </div>
          </section>

          {/* Riwayat Aktivitas & Audit Keamanan Keluarga */}
          <section className="p-5 bg-card rounded-xl border border-border space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-bold text-foreground">
                  Riwayat Aktivitas & Audit Keamanan Keluarga
                </h2>
                <p className="text-xs text-muted-foreground">
                  Catatan aksi penting anggota keluarga tanpa menyimpan PIN atau kata sandi.
                </p>
              </div>
              <button
                type="button"
                onClick={() => loadAuditLogs(auditPrefix)}
                className="min-h-[44px] px-3.5 rounded-lg border border-border text-xs font-semibold text-primary hover:bg-background"
              >
                Muat Ulang
              </button>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {[
                { id: "", label: "Semua" },
                { id: "document", label: "Dokumen" },
                { id: "vault", label: "Brankas" },
                { id: "bundle", label: "Berbagi" },
                { id: "asset", label: "Aset" },
                { id: "backup", label: "Backup" },
              ].map((opt) => (
                <button
                  key={opt.id || "all"}
                  type="button"
                  onClick={() => {
                    setAuditPrefix(opt.id);
                    loadAuditLogs(opt.id);
                  }}
                  className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold border ${
                    auditPrefix === opt.id
                      ? "bg-primary text-primary-foreground border-primary"
                      : "bg-background text-foreground border-border"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            {auditLoading ? (
              <p className="text-xs text-muted-foreground">Memuat riwayat aktivitas...</p>
            ) : auditLogs.length === 0 ? (
              <p className="text-xs text-muted-foreground">Belum ada catatan aktivitas pada filter ini.</p>
            ) : (
              <ul className="divide-y divide-border max-h-96 overflow-y-auto">
                {auditLogs.map((log) => (
                  <li key={log.id} className="py-3 flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-foreground">
                        {ACTIVITY_ACTION_LABELS[log.action] || log.action}:{" "}
                        <span className="text-primary">{log.targetLabel}</span>
                      </div>
                      <div className="text-[11px] text-muted-foreground">
                        Oleh <span className="font-semibold">{log.actorName}</span>
                        {log.detail ? ` | ${log.detail}` : ""}
                      </div>
                    </div>
                    <time className="text-[11px] tabular-nums text-muted-foreground shrink-0">
                      {new Date(log.createdAt).toLocaleString("id-ID")}
                    </time>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* Export Backup Penuh ZIP */}
          <section className="p-5 bg-card rounded-xl border border-border space-y-4">
            <div>
              <h2 className="text-sm font-bold text-foreground">Export Backup Penuh Keluarga (ZIP)</h2>
              <p className="text-xs text-muted-foreground mt-1">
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
              <div className="p-3 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900 text-xs text-amber-700 dark:text-amber-400">
                Sesi Brankas saat ini terkunci.{" "}
                <Link href="/brankas" className="font-bold underline">
                  Buka PIN Brankas terlebih dahulu
                </Link>{" "}
                sebelum mengunduh backup lengkap.
              </div>
            )}

            <a
              href={`/api/backup/export?includeVault=${includeVaultBackup ? "true" : "false"}`}
              className="min-h-[44px] inline-flex items-center px-5 rounded-lg bg-primary text-primary-foreground text-xs font-semibold hover:bg-primary/90"
            >
              Unduh Arsip Backup (ZIP)
            </a>
          </section>
        </div>
      )}
      </div>
    </AppShell>
  );
}
