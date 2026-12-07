"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import type { PublicFamilyMember } from "@/lib/types";
import { clearOfflineEmergencyCache } from "@/lib/client/offlineCache";
import {
  getDesktopNavItems,
  getMobileMoreSheetItems,
  type NavTone,
} from "@/lib/navigation";
import {
  ArrowLeftIcon,
  AssetIcon,
  BinderIcon,
  DashboardIcon,
  GridMenuIcon,
  PlusIcon,
  renderNavIcon,
} from "@/components/Icons";

interface SessionState {
  initialized: boolean;
  authenticated: boolean;
  member: PublicFamilyMember | null;
  vaultConfigured: boolean;
  vaultUnlocked: boolean;
}

interface AppShellProps {
  children: React.ReactNode;
  title?: string;
  hideMobileHeader?: boolean;
}

const SHEET_TONE_CLASSES: Record<NavTone, string> = {
  navy: "bg-[#1E3A5F]/10 text-[#1E3A5F]",
  amber: "bg-[#FEF3C7] text-[#92400E]",
  red: "bg-red-100 text-[#B91C1C]",
  slate: "bg-[#F2EFE9] text-[#1F2937]",
};

export function AppShell({ children, title, hideMobileHeader = false }: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [session, setSession] = useState<SessionState | null>(null);
  const [loggingOut, setLoggingOut] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);

  useEffect(() => {
    let active = true;
    fetch("/api/auth/me", { cache: "no-store" })
      .then((res) => res.json())
      .then((data: SessionState) => {
        if (!active) return;
        setSession(data);
        if (!data.authenticated) {
          router.replace("/login");
        }
      })
      .catch(() => {
        if (!active) return;
      });
    return () => {
      active = false;
    };
  }, [pathname, router]);

  useEffect(() => {
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }
  }, []);

  useEffect(() => {
    setMoreOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!moreOpen) return;
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setMoreOpen(false);
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [moreOpen]);

  async function handleLogout() {
    setLoggingOut(true);
    try {
      await clearOfflineEmergencyCache();
      await fetch("/api/auth/logout", { method: "POST" });
      router.replace("/login");
    } finally {
      setLoggingOut(false);
    }
  }

  if (!session) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#FAF8F5] p-6">
        <div className="text-sm font-medium text-[#4B5563]">Memuat ruang keluarga ARSIPKU...</div>
      </div>
    );
  }

  if (!session.authenticated || !session.member) {
    return null;
  }

  const role = session.member.role;
  const isAdmin = role === "admin";
  const desktopNavItems = getDesktopNavItems(role);
  const moreSheetItems = getMobileMoreSheetItems(role);
  const morePathSet = new Set(moreSheetItems.map((item) => item.href));
  const isMoreActive = Array.from(morePathSet).some(
    (href) => pathname === href || pathname.startsWith(`${href}/`)
  );

  function isPathActive(href: string) {
    return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
  }

  return (
    <div className="min-h-screen flex flex-col md:flex-row bg-[#FAF8F5] text-[#1F2937] overflow-x-hidden">
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex md:w-64 md:flex-col md:fixed md:inset-y-0 bg-[#F2EFE9] border-r border-[#E5E0D8]">
        <div className="p-5 border-b border-[#E5E0D8]">
          <Link href="/" className="flex items-center gap-2.5 text-[#1E3A5F] font-bold text-lg tracking-tight">
            <span className="w-9 h-9 rounded-lg bg-[#1E3A5F] text-white flex items-center justify-center">
              <BinderIcon className="w-5 h-5" />
            </span>
            <span>ARSIPKU</span>
          </Link>
          <p className="mt-1.5 text-xs text-[#4B5563]">Bantex Digital Keluarga</p>
        </div>

        <nav className="flex-1 overflow-y-auto p-3 space-y-1" aria-label="Navigasi utama">
          {desktopNavItems.map((item) => {
            const active = isPathActive(item.href);
            return (
              <Link
                key={item.id}
                href={item.href}
                className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors min-h-[44px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A5F] ${
                  active
                    ? "bg-[#1E3A5F] text-white"
                    : "text-[#1F2937] hover:bg-[#E5E0D8]/60"
                }`}
              >
                {renderNavIcon(item.icon, "w-4 h-4 shrink-0")}
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="p-4 border-t border-[#E5E0D8] space-y-3">
          <div className="text-xs">
            <div className="font-semibold text-[#1F2937] truncate">{session.member.fullName}</div>
            <div className="text-[#4B5563]">
              {isAdmin ? "Admin Keluarga" : "Anggota Keluarga"}
            </div>
          </div>
          {isAdmin && (
            <Link
              href="/brankas"
              className={`block text-center text-xs font-semibold px-2.5 py-2 rounded-md border min-h-[36px] ${
                session.vaultUnlocked
                  ? "bg-amber-100 text-[#92400E] border-amber-300"
                  : "bg-white text-[#4B5563] border-[#E5E0D8]"
              }`}
            >
              {session.vaultUnlocked ? "Brankas Terbuka" : "Brankas Terkunci"}
            </Link>
          )}
          <button
            type="button"
            onClick={handleLogout}
            disabled={loggingOut}
            className="w-full min-h-[44px] px-3 py-2 rounded-lg border border-[#E5E0D8] bg-white text-xs font-semibold text-[#1F2937] hover:bg-[#FAF8F5]"
          >
            {loggingOut ? "Keluar..." : "Keluar"}
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 md:pl-64 flex flex-col min-w-0 pb-24 md:pb-8">
        <header
          className={`${
            hideMobileHeader ? "hidden md:flex" : "flex"
          } sticky top-0 z-20 bg-[#FAF8F5]/95 backdrop-blur border-b border-[#E5E0D8] px-3 py-2.5 md:px-8 md:py-3 items-center justify-between gap-3`}
        >
          {/* Mobile Sub-page Top App Bar */}
          {!hideMobileHeader && (
            <div className="flex md:hidden items-center gap-2 min-w-0 w-full">
              <Link
                href="/"
                aria-label="Kembali ke Beranda"
                className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl border border-[#E5E0D8] bg-white text-[#1E3A5F] hover:bg-[#F2EFE9] shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A5F]"
              >
                <ArrowLeftIcon className="w-5 h-5" />
              </Link>
              <h1 className="text-base font-bold text-[#1F2937] truncate">
                {title || "ARSIPKU"}
              </h1>
            </div>
          )}

          {/* Desktop Header */}
          <div className="hidden md:flex items-center justify-between gap-3 w-full">
            <div className="min-w-0">
              {title && (
                <h1 className="text-xl font-bold text-[#1F2937] truncate">{title}</h1>
              )}
            </div>
            <Link
              href="/dokumen?new=1"
              className="min-h-[44px] inline-flex items-center px-3.5 py-2 rounded-lg bg-[#1E3A5F] text-white text-sm font-semibold hover:bg-[#162C48] shrink-0"
            >
              + Tambah Dokumen
            </Link>
          </div>
        </header>

        <main
          className={
            hideMobileHeader
              ? "flex-1 px-0 pt-0 pb-6 md:px-8 md:py-6 max-w-6xl w-full mx-auto"
              : "flex-1 px-4 py-5 md:px-8 md:py-6 max-w-6xl w-full mx-auto"
          }
        >
          {children}
        </main>
      </div>

      {/* Mobile "Lainnya" Bottom Sheet */}
      {moreOpen && (
        <div
          id="mobile-more-sheet"
          role="dialog"
          aria-modal="true"
          aria-label="Menu lainnya"
          className="md:hidden fixed inset-0 z-40 flex flex-col justify-end"
        >
          <button
            type="button"
            aria-label="Tutup menu lainnya"
            onClick={() => setMoreOpen(false)}
            className="absolute inset-0 bg-[#1F2937]/45 backdrop-blur-[1px]"
          />
          <div className="relative bg-white rounded-t-3xl border-t border-[#E5E0D8] px-4 pt-3 pb-6 shadow-2xl max-h-[82vh] overflow-y-auto">
            <div className="w-10 h-1 rounded-full bg-[#E5E0D8] mx-auto mb-3" />

            <div className="flex items-center justify-between gap-3 pb-3 mb-4 border-b border-[#E5E0D8]">
              <div className="min-w-0">
                <p className="text-sm font-bold text-[#1F2937] truncate">
                  {session.member.fullName}
                </p>
                <p className="text-xs text-[#4B5563]">
                  {isAdmin ? "Admin Keluarga" : "Anggota Keluarga"}
                </p>
              </div>
              {isAdmin && (
                <Link
                  href="/brankas"
                  onClick={() => setMoreOpen(false)}
                  className={`min-h-[36px] inline-flex items-center px-3 py-1.5 rounded-full text-xs font-semibold border shrink-0 ${
                    session.vaultUnlocked
                      ? "bg-[#FEF3C7] text-[#92400E] border-amber-300"
                      : "bg-[#F2EFE9] text-[#4B5563] border-[#E5E0D8]"
                  }`}
                >
                  {session.vaultUnlocked ? "Brankas Terbuka" : "Brankas Terkunci"}
                </Link>
              )}
            </div>

            <div className="grid grid-cols-3 gap-2.5 mb-5">
              {moreSheetItems.map((item) => {
                const active = isPathActive(item.href);
                return (
                  <Link
                    key={item.id}
                    href={item.href}
                    onClick={() => setMoreOpen(false)}
                    className={`flex flex-col items-center justify-center gap-1.5 rounded-2xl p-3 min-h-[84px] border text-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A5F] ${
                      active
                        ? "border-[#1E3A5F] bg-[#1E3A5F]/5"
                        : "border-[#E5E0D8] bg-[#FAF8F5] hover:bg-[#F2EFE9]"
                    }`}
                  >
                    <span
                      className={`w-10 h-10 rounded-xl flex items-center justify-center ${
                        SHEET_TONE_CLASSES[item.tone]
                      }`}
                    >
                      {renderNavIcon(item.icon, "w-5 h-5")}
                    </span>
                    <span className="text-xs font-semibold text-[#1F2937] leading-tight">
                      {item.shortLabel}
                    </span>
                  </Link>
                );
              })}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleLogout}
                disabled={loggingOut}
                className="flex-1 min-h-[44px] px-4 py-2.5 rounded-xl border border-red-200 bg-red-50 text-sm font-semibold text-[#B91C1C] hover:bg-red-100"
              >
                {loggingOut ? "Keluar..." : "Keluar dari Akun"}
              </button>
              <button
                type="button"
                onClick={() => setMoreOpen(false)}
                className="min-h-[44px] px-4 py-2.5 rounded-xl border border-[#E5E0D8] bg-white text-sm font-semibold text-[#4B5563] hover:bg-[#F2EFE9]"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Mobile Bottom Navigation Bar */}
      <nav
        aria-label="Navigasi bawah mobile"
        className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-white border-t border-[#E5E0D8] grid grid-cols-5 items-end pb-[env(safe-area-inset-bottom)] shadow-[0_-4px_16px_rgba(30,58,95,0.06)]"
      >
        <Link
          href="/"
          className={`flex flex-col items-center justify-center py-2 min-h-[58px] text-[11px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A5F] ${
            isPathActive("/") ? "text-[#1E3A5F] font-bold" : "text-[#4B5563] font-medium"
          }`}
        >
          <DashboardIcon className="w-5 h-5 mb-0.5" />
          <span>Beranda</span>
        </Link>

        <Link
          href="/dokumen"
          className={`flex flex-col items-center justify-center py-2 min-h-[58px] text-[11px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A5F] ${
            isPathActive("/dokumen") ? "text-[#1E3A5F] font-bold" : "text-[#4B5563] font-medium"
          }`}
        >
          <BinderIcon className="w-5 h-5 mb-0.5" />
          <span>Dokumen</span>
        </Link>

        <Link
          href="/dokumen?new=1"
          aria-label="Tambah Dokumen Baru"
          className="flex flex-col items-center justify-end pb-1.5 min-h-[58px] text-[11px] font-bold text-[#1E3A5F] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A5F]"
        >
          <span className="-mt-4 mb-0.5 w-12 h-12 rounded-full bg-[#1E3A5F] text-white border-4 border-[#FAF8F5] shadow-md flex items-center justify-center hover:bg-[#162C48]">
            <PlusIcon className="w-5 h-5" />
          </span>
          <span>Tambah</span>
        </Link>

        <Link
          href="/aset"
          className={`flex flex-col items-center justify-center py-2 min-h-[58px] text-[11px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A5F] ${
            isPathActive("/aset") ? "text-[#1E3A5F] font-bold" : "text-[#4B5563] font-medium"
          }`}
        >
          <AssetIcon className="w-5 h-5 mb-0.5" />
          <span>Aset</span>
        </Link>

        <button
          type="button"
          onClick={() => setMoreOpen((prev) => !prev)}
          aria-expanded={moreOpen}
          aria-controls="mobile-more-sheet"
          className={`flex flex-col items-center justify-center py-2 min-h-[58px] text-[11px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A5F] ${
            moreOpen || isMoreActive ? "text-[#1E3A5F] font-bold" : "text-[#4B5563] font-medium"
          }`}
        >
          <GridMenuIcon className="w-5 h-5 mb-0.5" />
          <span>Lainnya</span>
        </button>
      </nav>
    </div>
  );
}
