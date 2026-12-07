"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import type { PublicFamilyMember } from "@/lib/types";
import { clearOfflineEmergencyCache } from "@/lib/client/offlineCache";
import {
  AssetIcon,
  BinderIcon,
  DashboardIcon,
  FamilyIcon,
  SettingsIcon,
  ShareIcon,
  ShieldAlertIcon,
  VaultIcon,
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
}

export function AppShell({ children, title }: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [session, setSession] = useState<SessionState | null>(null);
  const [loggingOut, setLoggingOut] = useState(false);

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

  const isAdmin = session?.member?.role === "admin";

  const navItems = [
    { href: "/", label: "Ringkasan", icon: DashboardIcon },
    { href: "/dokumen", label: "Bantex Dokumen", icon: BinderIcon },
    { href: "/darurat", label: "Dokumen Darurat", icon: ShieldAlertIcon },
    { href: "/aset", label: "Kendaraan & Properti", icon: AssetIcon },
    { href: "/keluarga", label: "Anggota Keluarga", icon: FamilyIcon },
    { href: "/kategori", label: "Kategori Bantex", icon: BinderIcon },
    { href: "/berbagi", label: "Paket Berkas", icon: ShareIcon },
    ...(isAdmin
      ? [
          { href: "/brankas", label: "Brankas PIN", icon: VaultIcon },
          { href: "/pengaturan", label: "Pengaturan & Backup", icon: SettingsIcon },
        ]
      : []),
  ];

  const mobileNavItems = [
    { href: "/", label: "Beranda", icon: DashboardIcon },
    { href: "/dokumen", label: "Dokumen", icon: BinderIcon },
    { href: "/darurat", label: "Darurat", icon: ShieldAlertIcon },
    { href: "/aset", label: "Aset", icon: AssetIcon },
    { href: isAdmin ? "/brankas" : "/keluarga", label: isAdmin ? "Brankas" : "Keluarga", icon: isAdmin ? VaultIcon : FamilyIcon },
  ];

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

  return (
    <div className="min-h-screen flex flex-col md:flex-row bg-[#FAF8F5] text-[#1F2937]">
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
          {navItems.map((item) => {
            const Icon = item.icon;
            const active =
              item.href === "/"
                ? pathname === "/"
                : pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors min-h-[44px] ${
                  active
                    ? "bg-[#1E3A5F] text-white"
                    : "text-[#1F2937] hover:bg-[#E5E0D8]/60"
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="p-4 border-t border-[#E5E0D8] space-y-3">
          <div className="text-xs">
            <div className="font-semibold text-[#1F2937] truncate">{session.member.fullName}</div>
            <div className="text-[#4B5563]">
              {session.member.role === "admin" ? "Admin Keluarga" : "Anggota Keluarga"}
            </div>
          </div>
          {isAdmin && (
            <Link
              href="/brankas"
              className={`block text-center text-xs font-semibold px-2.5 py-2 rounded-md border ${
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
      <div className="flex-1 md:pl-64 flex flex-col min-w-0 pb-20 md:pb-8">
        <header className="sticky top-0 z-20 bg-[#FAF8F5]/95 border-b border-[#E5E0D8] px-4 py-3 md:px-8 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <Link href="/" className="md:hidden text-[#1E3A5F] font-bold text-base shrink-0">
              ARSIPKU
            </Link>
            {title && (
              <h1 className="text-base md:text-xl font-bold text-[#1F2937] truncate">{title}</h1>
            )}
          </div>
          <div className="flex items-center gap-2">
            <Link
              href="/dokumen?new=1"
              className="min-h-[44px] inline-flex items-center px-3.5 py-2 rounded-lg bg-[#1E3A5F] text-white text-xs md:text-sm font-semibold hover:bg-[#162C48]"
            >
              + Tambah Dokumen
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              disabled={loggingOut}
              className="md:hidden min-h-[44px] px-3 py-2 rounded-lg border border-[#E5E0D8] bg-white text-xs font-semibold text-[#1F2937]"
            >
              Keluar
            </button>
          </div>
        </header>

        <main className="flex-1 px-4 py-5 md:px-8 md:py-6 max-w-6xl w-full mx-auto">
          {children}
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Navigasi bawah mobile"
        className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-white border-t border-[#E5E0D8] grid grid-cols-5"
      >
        {mobileNavItems.map((item) => {
          const Icon = item.icon;
          const active =
            item.href === "/"
              ? pathname === "/"
              : pathname === item.href || pathname.startsWith(`${item.href}/`);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex flex-col items-center justify-center py-2 min-h-[56px] text-[11px] font-medium ${
                active ? "text-[#1E3A5F] font-semibold" : "text-[#4B5563]"
              }`}
            >
              <Icon className="w-5 h-5 mb-0.5" />
              <span className="truncate max-w-full px-1">{item.label}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
