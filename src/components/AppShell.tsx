"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import type { PublicFamilyMember } from "@/lib/types";
import { clearOfflineEmergencyCache } from "@/lib/client/offlineCache";
import {
  buildDocumentSearchUrl,
  getDesktopNavGroups,
  getMobileMoreSheetItems,
  type NavTone,
} from "@/lib/navigation";
import {
  ArrowLeftIcon,
  AssetIcon,
  BellIcon,
  BinderIcon,
  ChevronRightIcon,
  DashboardIcon,
  GridMenuIcon,
  HelpCircleIcon,
  PlusIcon,
  SearchIcon,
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
  const desktopSearchRef = useRef<HTMLInputElement | null>(null);
  const profileBoxRef = useRef<HTMLDivElement | null>(null);

  const [session, setSession] = useState<SessionState | null>(null);
  const [loggingOut, setLoggingOut] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [desktopSearch, setDesktopSearch] = useState("");
  const [urgentAlertCount, setUrgentAlertCount] = useState(0);

  useEffect(() => {
    let active = true;
    fetch("/api/auth/me", { cache: "no-store" })
      .then((res) => res.json())
      .then((data: SessionState) => {
        if (!active) return;
        setSession(data);
        if (!data.authenticated) {
          router.replace("/login");
          return;
        }
        fetch("/api/dashboard/summary", { cache: "no-store" })
          .then((r) => (r.ok ? r.json() : null))
          .then((summary) => {
            if (active && summary && typeof summary.urgentAlertCount === "number") {
              setUrgentAlertCount(summary.urgentAlertCount);
            }
          })
          .catch(() => {});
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
    setProfileMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    function handleGlobalKeyDown(event: KeyboardEvent) {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        desktopSearchRef.current?.focus();
      } else if (event.key === "Escape") {
        setMoreOpen(false);
        setProfileMenuOpen(false);
      }
    }
    window.addEventListener("keydown", handleGlobalKeyDown);
    return () => window.removeEventListener("keydown", handleGlobalKeyDown);
  }, []);

  useEffect(() => {
    if (!profileMenuOpen) return;
    function handlePointerDown(event: MouseEvent) {
      if (profileBoxRef.current && !profileBoxRef.current.contains(event.target as Node)) {
        setProfileMenuOpen(false);
      }
    }
    document.addEventListener("mousedown", handlePointerDown);
    return () => document.removeEventListener("mousedown", handlePointerDown);
  }, [profileMenuOpen]);

  function handleDesktopSearchSubmit(e: React.FormEvent) {
    e.preventDefault();
    router.push(buildDocumentSearchUrl(desktopSearch));
  }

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
  const desktopNavGroups = getDesktopNavGroups(role);
  const moreSheetItems = getMobileMoreSheetItems(role);
  const morePathSet = new Set(moreSheetItems.map((item) => item.href));
  const isMoreActive = Array.from(morePathSet).some(
    (href) => pathname === href || pathname.startsWith(`${href}/`)
  );
  const memberInitial = (session.member.fullName || "K").trim().slice(0, 1).toUpperCase();

  function isPathActive(href: string) {
    return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
  }

  return (
    <div className="min-h-screen flex flex-col md:flex-row bg-[#FAF8F5] md:bg-[#F8FAFC] text-[#1F2937] overflow-x-hidden">
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex md:w-64 md:flex-col md:fixed md:inset-y-0 bg-white border-r border-[#E2E8F0]">
        <div className="px-5 py-4 border-b border-[#E2E8F0]">
          <Link href="/" className="flex items-center gap-2.5 text-[#1E3A5F] font-bold text-lg tracking-tight">
            <span className="w-9 h-9 rounded-xl bg-[#1E3A5F] text-white flex items-center justify-center shadow-sm">
              <BinderIcon className="w-5 h-5" />
            </span>
            <div>
              <div className="leading-none">ARSIPKU</div>
              <p className="mt-1 text-[11px] font-medium text-[#64748B]">Bantex Digital Keluarga</p>
            </div>
          </Link>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-3 space-y-4" aria-label="Navigasi utama">
          {desktopNavGroups.map((group) => (
            <div key={group.id} className="space-y-1">
              <div className="px-3 pb-1 text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
                {group.title}
              </div>
              {group.items.map((item) => {
                const active = isPathActive(item.href);
                return (
                  <Link
                    key={item.id}
                    href={item.href}
                    className={`flex items-center gap-3 px-3 py-2 rounded-xl text-sm font-medium transition-colors min-h-[42px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A5F] ${
                      active
                        ? "bg-[#1E3A5F] text-white shadow-sm"
                        : "text-[#334155] hover:bg-[#F1F5F9]"
                    }`}
                  >
                    {renderNavIcon(item.icon, "w-4 h-4 shrink-0")}
                    <span className="truncate">{item.label}</span>
                  </Link>
                );
              })}
            </div>
          ))}
        </nav>

        <div ref={profileBoxRef} className="relative p-3 border-t border-[#E2E8F0]">
          {profileMenuOpen && (
            <div
              role="menu"
              aria-label="Menu akun keluarga"
              className="mb-2 p-2.5 rounded-xl border border-[#E2E8F0] bg-white shadow-lg space-y-2"
            >
              {isAdmin && (
                <Link
                  href="/brankas"
                  onClick={() => setProfileMenuOpen(false)}
                  className={`block text-center text-xs font-semibold px-3 py-2 rounded-lg border min-h-[38px] ${
                    session.vaultUnlocked
                      ? "bg-[#FEF3C7] text-[#92400E] border-amber-300"
                      : "bg-[#F8FAFC] text-[#475569] border-[#E2E8F0]"
                  }`}
                >
                  {session.vaultUnlocked ? "Brankas Terbuka" : "Brankas Terkunci"}
                </Link>
              )}
              <button
                type="button"
                onClick={handleLogout}
                disabled={loggingOut}
                className="w-full min-h-[44px] px-3 py-2 rounded-lg border border-red-200 bg-red-50 text-xs font-semibold text-[#B91C1C] hover:bg-red-100"
              >
                {loggingOut ? "Keluar..." : "Keluar dari Akun"}
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={() => setProfileMenuOpen((v) => !v)}
            aria-expanded={profileMenuOpen}
            className="w-full flex items-center justify-between gap-2.5 p-2 rounded-xl hover:bg-[#F1F5F9] transition-colors text-left min-h-[48px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A5F]"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="w-9 h-9 rounded-full bg-[#1E3A5F] text-white text-xs font-bold flex items-center justify-center shrink-0">
                {memberInitial}
              </span>
              <div className="min-w-0">
                <div className="text-xs font-bold text-[#0F172A] truncate">
                  {session.member.fullName}
                </div>
                <div className="text-[11px] text-[#64748B] truncate">
                  {isAdmin ? "Admin Keluarga" : "Anggota Keluarga"}
                </div>
              </div>
            </div>
            <ChevronRightIcon className="w-4 h-4 text-[#64748B] shrink-0" />
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 md:pl-64 flex flex-col min-w-0 pb-24 md:pb-8">
        <header
          className={`${
            hideMobileHeader ? "hidden md:flex" : "flex"
          } sticky top-0 z-20 bg-[#FAF8F5]/95 md:bg-white/95 backdrop-blur border-b border-[#E5E0D8] md:border-[#E2E8F0] px-3 py-2.5 md:px-8 md:py-3.5 items-center justify-between gap-3`}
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
          <div className="hidden md:flex items-center justify-between gap-4 w-full max-w-[1600px] mx-auto">
            <div className="flex items-center gap-4 min-w-0 flex-1">
              {title && pathname !== "/" && (
                <h1 className="text-lg font-bold text-[#0F172A] truncate shrink-0">
                  {title}
                </h1>
              )}
              <form
                onSubmit={handleDesktopSearchSubmit}
                className="flex items-center gap-2.5 flex-1 max-w-xl bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl px-3.5 min-h-[44px] focus-within:border-[#1E3A5F] focus-within:bg-white transition-colors"
              >
                <SearchIcon className="w-4 h-4 text-[#64748B] shrink-0" />
                <input
                  ref={desktopSearchRef}
                  type="search"
                  value={desktopSearch}
                  onChange={(e) => setDesktopSearch(e.target.value)}
                  aria-label="Cari dokumen, kategori, atau nomor dokumen"
                  placeholder="Cari dokumen, kategori, atau nomor dokumen..."
                  className="w-full bg-transparent text-sm text-[#0F172A] placeholder:text-[#64748B] focus:outline-none min-h-[42px]"
                />
                <kbd className="px-2 py-0.5 text-[11px] font-mono-code font-semibold text-[#64748B] bg-white border border-[#E2E8F0] rounded-md shrink-0">
                  Ctrl K
                </kbd>
              </form>
            </div>

            <div className="flex items-center gap-2.5 shrink-0">
              <Link
                href="/kalender"
                aria-label="Kalender & Pengingat Jatuh Tempo"
                className="relative w-11 h-11 min-h-[44px] min-w-[44px] rounded-xl border border-[#E2E8F0] bg-white text-[#475569] hover:bg-[#F8FAFC] hover:text-[#1E3A5F] flex items-center justify-center transition-colors"
              >
                <BellIcon className="w-5 h-5" />
                {urgentAlertCount > 0 && (
                  <span
                    aria-label={`${urgentAlertCount} pengingat aktif`}
                    className="absolute top-2.5 right-2.5 w-2.5 h-2.5 rounded-full bg-[#B91C1C]"
                  />
                )}
              </Link>
              <Link
                href="/ceklis"
                aria-label="Ceklis Administrasi"
                className="w-11 h-11 min-h-[44px] min-w-[44px] rounded-xl border border-[#E2E8F0] bg-white text-[#475569] hover:bg-[#F8FAFC] hover:text-[#1E3A5F] flex items-center justify-center transition-colors"
              >
                <HelpCircleIcon className="w-5 h-5" />
              </Link>
              <Link
                href="/dokumen?new=1"
                className="min-h-[44px] inline-flex items-center px-4 py-2 rounded-xl bg-[#1E3A5F] text-white text-sm font-semibold hover:bg-[#162C48] shadow-sm shrink-0"
              >
                + Tambah Dokumen
              </Link>
            </div>
          </div>
        </header>

        <main
          className={
            hideMobileHeader
              ? "flex-1 px-0 pt-0 pb-6 md:px-8 md:py-6 max-w-[1600px] w-full mx-auto"
              : "flex-1 px-4 py-5 md:px-8 md:py-6 max-w-[1600px] w-full mx-auto"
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
