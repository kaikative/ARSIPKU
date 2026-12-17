"use client";

import React, { useEffect, useState } from "react";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

const DISMISS_KEY = "arsipku_pwa_banner_dismissed";

export function PwaInstallBanner() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [iosHint, setIosHint] = useState(false);
  const [dismissed, setDismissed] = useState(true);

  useEffect(() => {
    try {
      if (localStorage.getItem(DISMISS_KEY) === "1") {
        setDismissed(true);
        return;
      }
      setDismissed(false);
    } catch {
      setDismissed(false);
    }

    const isStandalone =
      window.matchMedia?.("(display-mode: standalone)").matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true;
    if (isStandalone) {
      setDismissed(true);
      return;
    }

    const ua = window.navigator.userAgent || "";
    const isIos = /iPad|iPhone|iPod/.test(ua);
    if (isIos) {
      setIosHint(true);
    }

    function onBeforeInstall(e: Event) {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
      setIosHint(false);
    }

    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    return () => window.removeEventListener("beforeinstallprompt", onBeforeInstall);
  }, []);

  function dismiss() {
    setDismissed(true);
    try {
      localStorage.setItem(DISMISS_KEY, "1");
    } catch {
      // Abaikan kegagalan storage mode privat
    }
  }

  async function installApp() {
    if (!deferredPrompt) return;
    await deferredPrompt.prompt();
    await deferredPrompt.userChoice;
    setDeferredPrompt(null);
    dismiss();
  }

  if (dismissed || (!deferredPrompt && !iosHint)) {
    return null;
  }

  return (
    <div className="mx-4 mt-4 md:mx-0 md:mt-0 p-3.5 rounded-2xl bg-amber-100 dark:bg-amber-950/60 border border-amber-300 dark:border-amber-800 flex flex-wrap items-center justify-between gap-2.5">
      <div className="min-w-0 flex-1">
        <div className="text-xs font-bold text-amber-700 dark:text-amber-400">
          Pasang ARSIPKU di Layar Utama HP
        </div>
        <div className="text-[11px] text-muted-foreground">
          {deferredPrompt
            ? "Buka secepat aplikasi bawaan tanpa address bar browser."
            : "Di Safari iOS: ketuk Bagikan lalu pilih Tambah ke Layar Utama."}
        </div>
      </div>
      <div className="flex items-center gap-1.5 shrink-0">
        {deferredPrompt && (
          <button
            type="button"
            onClick={installApp}
            className="min-h-[44px] px-3.5 rounded-xl bg-primary text-primary-foreground text-xs font-semibold"
          >
            Pasang Sekarang
          </button>
        )}
        <button
          type="button"
          onClick={dismiss}
          className="min-h-[44px] px-3 rounded-xl border border-amber-300 dark:border-amber-800 bg-card text-xs font-semibold text-foreground"
        >
          Nanti
        </button>
      </div>
    </div>
  );
}
