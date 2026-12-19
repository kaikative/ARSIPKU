"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  ArchiveIcon,
  ArrowLeftIcon,
  BellIcon,
  CalendarDaysIcon,
  CarFrontIcon,
  CheckSquareIcon,
  ChevronsUpDownIcon,
  FilePlus2Icon,
  FileTextIcon,
  FolderKanbanIcon,
  LayoutDashboardIcon,
  LayoutGridIcon,
  LockKeyholeIcon,
  LogOutIcon,
  PlusIcon,
  SearchIcon,
  SettingsIcon,
  Share2Icon,
  ShieldAlertIcon,
  ShieldCheckIcon,
  UnlockKeyholeIcon,
  UsersIcon,
  type LucideIcon,
} from "lucide-react";
import type { PublicFamilyMember } from "@/lib/types";
import { clearOfflineEmergencyCache } from "@/lib/client/offlineCache";
import {
  clearSessionCache,
  getCachedAlertCount,
  getCachedSession,
  isAlertCountFresh,
  setCachedAlertCount,
  setCachedSession,
  type SessionState,
} from "@/lib/client/sessionCache";
import {
  buildDocumentSearchUrl,
  getDesktopNavGroups,
  getMobileMoreSheetItems,
  type NavIconKey,
  type NavTone,
} from "@/lib/navigation";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  Command,
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
} from "@/components/ui/command";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Sheet,
  SheetContent,
  SheetTitle,
} from "@/components/ui/sheet";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarRail,
  SidebarTrigger,
  useSidebar,
} from "@/components/ui/sidebar";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { cn } from "@/lib/utils";

interface AppShellProps {
  children: React.ReactNode;
  title?: string;
  hideMobileHeader?: boolean;
  backHref?: string;
}

export const LUCIDE_NAV_ICONS: Record<NavIconKey, LucideIcon> = {
  dashboard: LayoutDashboardIcon,
  documents: FileTextIcon,
  scan: FilePlus2Icon,
  emergency: ShieldAlertIcon,
  assets: CarFrontIcon,
  calendar: CalendarDaysIcon,
  checklist: CheckSquareIcon,
  family: UsersIcon,
  categories: FolderKanbanIcon,
  share: Share2Icon,
  vault: LockKeyholeIcon,
  settings: SettingsIcon,
};

const SHEET_TONE_CLASSES: Record<NavTone, string> = {
  navy: "bg-primary/10 text-primary dark:bg-primary/20 dark:text-primary",
  amber:
    "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300",
  red: "bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300",
  slate: "bg-muted text-foreground",
};

const MENU_BUTTON_COLLAPSED_CLASSES =
  "group-data-[collapsible=icon]:size-8! group-data-[collapsible=icon]:p-0! group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:gap-0";

const NAV_ITEM_CLASSES = [
  "border border-transparent",
  "bg-transparent shadow-none",
  "text-muted-foreground",
  "transition-all duration-150",
  "hover:!bg-card dark:hover:!bg-muted",
  "hover:!border-border",
  "hover:!shadow-sm",
  "hover:!text-foreground",
  "hover:[&_svg]:!text-foreground",
  "data-[active=true]:!bg-card dark:data-[active=true]:!bg-muted",
  "data-[active=true]:!border-border",
  "data-[active=true]:!shadow-sm",
  "data-[active=true]:!text-foreground",
  "data-[active=true]:!font-medium",
  "data-[active=true]:[&_svg]:!text-foreground",
].join(" ");

function SidebarFooterUser({
  member,
  isAdmin,
  vaultUnlocked,
  loggingOut,
  onLogout,
}: {
  member: PublicFamilyMember;
  isAdmin: boolean;
  vaultUnlocked: boolean;
  loggingOut: boolean;
  onLogout: () => void;
}) {
  const { isMobile } = useSidebar();
  const initial = (member.fullName || "K").trim().slice(0, 1).toUpperCase();

  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <SidebarMenuButton
                size="lg"
                className="border border-border bg-background hover:bg-muted group-data-[collapsible=icon]:border-0 group-data-[collapsible=icon]:bg-transparent group-data-[collapsible=icon]:!p-0 group-data-[collapsible=icon]:justify-center"
              />
            }
          >
            <Avatar className="size-8 rounded-lg">
              <AvatarFallback className="rounded-lg bg-primary text-primary-foreground text-xs font-semibold">
                {initial}
              </AvatarFallback>
            </Avatar>
            <div className="grid flex-1 text-left text-sm leading-tight group-data-[collapsible=icon]:hidden">
              <span className="truncate font-medium">{member.fullName}</span>
              <span className="truncate text-xs text-muted-foreground">
                {isAdmin ? "Admin Keluarga" : "Anggota Keluarga"}
              </span>
            </div>
            <ChevronsUpDownIcon className="ml-auto size-4 text-muted-foreground group-data-[collapsible=icon]:hidden" />
          </DropdownMenuTrigger>

          <DropdownMenuContent
            className="w-56 p-2"
            side={isMobile ? "bottom" : "right"}
            align="end"
            sideOffset={4}
          >
            <DropdownMenuGroup>
              <DropdownMenuLabel className="p-0 font-normal">
                <div className="flex items-center gap-2 px-1 py-1.5 text-left text-sm">
                  <Avatar className="size-8 rounded-lg">
                    <AvatarFallback className="rounded-lg bg-primary text-primary-foreground text-xs font-semibold">
                      {initial}
                    </AvatarFallback>
                  </Avatar>
                  <div className="grid flex-1 text-left text-sm leading-tight">
                    <span className="truncate font-medium">{member.fullName}</span>
                    <span className="truncate text-xs text-muted-foreground">
                      {member.email || (isAdmin ? "Admin Keluarga" : "Anggota")}
                    </span>
                  </div>
                </div>
              </DropdownMenuLabel>
            </DropdownMenuGroup>

            <DropdownMenuSeparator />

            <ThemeToggle />

            {isAdmin && (
              <>
                <DropdownMenuSeparator />
                <DropdownMenuGroup>
                  <DropdownMenuItem render={<Link href="/brankas" />}>
                    {vaultUnlocked ? (
                      <UnlockKeyholeIcon className="size-4 text-amber-600 dark:text-amber-400" />
                    ) : (
                      <LockKeyholeIcon className="size-4" />
                    )}
                    <span>{vaultUnlocked ? "Brankas Terbuka" : "Brankas PIN"}</span>
                  </DropdownMenuItem>
                  <DropdownMenuItem render={<Link href="/pengaturan" />}>
                    <SettingsIcon className="size-4" />
                    <span>Pengaturan Sistem</span>
                  </DropdownMenuItem>
                </DropdownMenuGroup>
              </>
            )}

            <DropdownMenuSeparator />

            <DropdownMenuItem
              onClick={onLogout}
              disabled={loggingOut}
              className="text-destructive focus:text-destructive"
            >
              <LogOutIcon className="size-4" />
              <span>{loggingOut ? "Keluar..." : "Keluar dari Akun"}</span>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </SidebarMenuItem>
    </SidebarMenu>
  );
}

export function AppShell({
  children,
  title,
  hideMobileHeader = false,
  backHref = "/",
}: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();

  const [session, setSession] = useState<SessionState | null>(() => getCachedSession());
  const [loggingOut, setLoggingOut] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [cmdOpen, setCmdOpen] = useState(false);
  const [cmdQuery, setCmdQuery] = useState("");
  const [urgentAlertCount, setUrgentAlertCount] = useState(() => getCachedAlertCount() ?? 0);

  useEffect(() => {
    let active = true;
    fetch("/api/auth/me", { cache: "no-store" })
      .then((res) => res.json())
      .then((data: SessionState) => {
        if (!active) return;
        setCachedSession(data);
        setSession(data);
        if (!data.authenticated) {
          clearSessionCache();
          router.replace("/login");
          return;
        }
        if (!isAlertCountFresh()) {
          fetch("/api/dashboard/summary", { cache: "no-store" })
            .then((r) => (r.ok ? r.json() : null))
            .then((summary) => {
              if (active && summary && typeof summary.urgentAlertCount === "number") {
                setCachedAlertCount(summary.urgentAlertCount);
                setUrgentAlertCount(summary.urgentAlertCount);
              }
            })
            .catch(() => {});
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
    setCmdOpen(false);
  }, [pathname]);

  useEffect(() => {
    function handleGlobalKeyDown(event: KeyboardEvent) {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setCmdOpen((prev) => !prev);
      }
    }
    window.addEventListener("keydown", handleGlobalKeyDown);
    return () => window.removeEventListener("keydown", handleGlobalKeyDown);
  }, []);

  async function handleLogout() {
    setLoggingOut(true);
    try {
      await clearOfflineEmergencyCache();
      clearSessionCache();
      await fetch("/api/auth/logout", { method: "POST" });
      router.replace("/login");
    } finally {
      setLoggingOut(false);
    }
  }

  if (!session) {
    return (
      <div className="min-h-dvh flex items-center justify-center bg-background p-6">
        <div className="flex items-center gap-2.5 text-sm font-medium text-muted-foreground">
          <span className="size-4 animate-spin rounded-full border-2 border-muted-foreground/30 border-t-foreground" />
          Memuat ruang keluarga ARSIPKU...
        </div>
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

  function isPathActive(href: string) {
    return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
  }

  function navigateCommand(href: string) {
    setCmdOpen(false);
    setCmdQuery("");
    router.push(href);
  }

  return (
    <SidebarProvider className="min-h-dvh md:h-dvh md:overflow-hidden">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-primary focus:px-4 focus:py-2.5 focus:text-sm focus:font-medium focus:text-primary-foreground focus:shadow-lg"
      >
        Lewati ke konten utama
      </a>
      {/* Desktop Collapsible Inset Sidebar (Nexora) */}
      <Sidebar variant="inset" collapsible="icon" className="hidden md:flex">
        <SidebarHeader>
          <SidebarMenu>
            <SidebarMenuItem>
              <SidebarMenuButton
                size="lg"
                render={<Link href="/" aria-label="ARSIPKU Dasbor" />}
                className="hover:bg-accent group-data-[collapsible=icon]:justify-center"
              >
                <div className="flex aspect-square size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground shadow-xs">
                  <ArchiveIcon className="size-4" aria-hidden="true" />
                </div>
                <div className="grid flex-1 text-left text-sm leading-tight group-data-[collapsible=icon]:hidden">
                  <span className="truncate font-semibold">ARSIPKU</span>
                  <span className="truncate text-xs text-muted-foreground">
                    Bantex Digital Keluarga
                  </span>
                </div>
              </SidebarMenuButton>
            </SidebarMenuItem>
          </SidebarMenu>
        </SidebarHeader>

        <SidebarContent>
          <ScrollArea className="h-full">
            {desktopNavGroups.map((group) => (
              <SidebarGroup key={group.id}>
                <SidebarGroupLabel className="text-muted-foreground">
                  {group.title}
                </SidebarGroupLabel>
                <SidebarMenu className="group-data-[collapsible=icon]:items-center">
                  {group.items.map((item) => {
                    const Icon = LUCIDE_NAV_ICONS[item.icon];
                    const active = isPathActive(item.href);
                    return (
                      <SidebarMenuItem key={item.id}>
                        <SidebarMenuButton
                          render={
                            <Link
                              href={item.href}
                              aria-label={item.label}
                              aria-current={active ? "page" : undefined}
                            />
                          }
                          isActive={active}
                          tooltip={item.label}
                          className={cn(NAV_ITEM_CLASSES, MENU_BUTTON_COLLAPSED_CLASSES)}
                        >
                          <Icon className="size-4 shrink-0" aria-hidden="true" />
                          <span className="truncate group-data-[collapsible=icon]:hidden">
                            {item.label}
                          </span>
                        </SidebarMenuButton>
                      </SidebarMenuItem>
                    );
                  })}
                </SidebarMenu>
              </SidebarGroup>
            ))}
          </ScrollArea>
        </SidebarContent>

        <SidebarFooter>
          <SidebarFooterUser
            member={session.member}
            isAdmin={isAdmin}
            vaultUnlocked={session.vaultUnlocked}
            loggingOut={loggingOut}
            onLogout={handleLogout}
          />
        </SidebarFooter>

        <SidebarRail className="hover:bg-transparent hover:after:bg-transparent" />
      </Sidebar>

      <SidebarInset className="min-w-0 md:overflow-hidden">
        {/* Desktop Nexora Header + Mobile Sub-page Header */}
        <header
          className={cn(
            "sticky top-0 z-20 flex h-14 shrink-0 items-center border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/80",
            hideMobileHeader && "hidden md:flex"
          )}
        >
          {/* Mobile Sub-page Top App Bar */}
          {!hideMobileHeader && (
            <div className="flex w-full items-center justify-between gap-2 px-3 md:hidden">
              <div className="flex min-w-0 items-center gap-2">
                <Link
                  href={backHref}
                  aria-label="Kembali"
                  className="inline-flex size-11 min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl border bg-card text-foreground hover:bg-muted"
                >
                  <ArrowLeftIcon className="size-4" aria-hidden="true" />
                </Link>
                <span className="truncate text-sm font-semibold text-foreground">
                  {title || "ARSIPKU"}
                </span>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => setCmdOpen(true)}
                  aria-label="Cari cepat"
                  className="flex size-11 min-h-[44px] min-w-[44px] items-center justify-center rounded-full border bg-card hover:bg-muted"
                >
                  <SearchIcon className="size-4" aria-hidden="true" />
                </button>
                <ThemeToggle compact />
              </div>
            </div>
          )}

          {/* Desktop Nexora Header */}
          <div className="hidden w-full items-center gap-3 px-4 md:flex">
            <SidebarTrigger className="size-8 shrink-0" />
            <div className="h-5 w-px bg-border" />
            <div className="flex min-w-0 items-center gap-2">
              <span className="truncate text-sm font-medium text-foreground">
                {title || "Dasbor"}
              </span>
              {isAdmin && session.vaultUnlocked && (
                <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-800 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-300">
                  <ShieldCheckIcon className="size-3" />
                  Brankas Terbuka
                </span>
              )}
            </div>

            <div className="ml-auto flex items-center gap-2">
              {/* Command Search Trigger */}
              <button
                type="button"
                onClick={() => setCmdOpen(true)}
                className="relative hidden w-64 lg:w-72 md:block rounded-lg outline-none focus-visible:ring-1 focus-visible:ring-ring"
              >
                <SearchIcon className="absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                <div className="flex h-8 w-full items-center rounded-lg border border-border/70 bg-muted/30 pl-8 pr-12 text-left text-sm text-muted-foreground transition-colors hover:bg-muted/50">
                  Cari dokumen...
                </div>
                <kbd className="pointer-events-none absolute right-2 top-1/2 flex h-5 -translate-y-1/2 items-center rounded border bg-background px-1.5 text-[10px] font-mono font-medium text-muted-foreground">
                  Ctrl K
                </kbd>
              </button>

              <Link
                href="/kalender"
                aria-label="Kalender & Pengingat Jatuh Tempo"
                title="Kalender & Pengingat Jatuh Tempo"
                className="relative inline-flex size-8 items-center justify-center rounded-lg border bg-background text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
              >
                <BellIcon className="size-4" />
                {urgentAlertCount > 0 && (
                  <span
                    aria-label={`${urgentAlertCount} pengingat aktif`}
                    className="absolute right-1.5 top-1.5 size-2 rounded-full bg-destructive"
                  />
                )}
              </Link>

              <Link
                href="/ceklis"
                aria-label="Ceklis Administrasi"
                title="Ceklis Administrasi"
                className="inline-flex size-8 items-center justify-center rounded-lg border bg-background text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
              >
                <CheckSquareIcon className="size-4" aria-hidden="true" />
              </Link>

              <ThemeToggle compact />

              <DropdownMenu>
                <DropdownMenuTrigger
                  render={
                    <Button size="sm" className="h-8 gap-1.5 px-3">
                      <PlusIcon className="size-3.5" />
                      <span>Tambah</span>
                    </Button>
                  }
                />
                <DropdownMenuContent align="end" className="w-48 p-1">
                  <DropdownMenuItem render={<Link href="/dokumen?new=1" />}>
                    <FilePlus2Icon className="size-4" />
                    <span>Tambah Dokumen</span>
                  </DropdownMenuItem>
                  <DropdownMenuItem render={<Link href="/aset" />}>
                    <CarFrontIcon className="size-4" />
                    <span>Aset & Kendaraan</span>
                  </DropdownMenuItem>
                  <DropdownMenuItem render={<Link href="/berbagi" />}>
                    <Share2Icon className="size-4" />
                    <span>Bagikan Berkas</span>
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </div>
        </header>

        {/* Main Content */}
        <main
          id="main-content"
          tabIndex={-1}
          className={cn(
            "min-h-0 flex-1 overflow-y-auto pb-24 outline-none md:p-6 md:pb-8",
            hideMobileHeader ? "px-0 pt-0" : "p-4"
          )}
        >
          <h1 className="sr-only">{title || "Dasbor"}</h1>
          <div className="mx-auto w-full max-w-[1600px]">{children}</div>
        </main>
      </SidebarInset>

      {/* Command Search Palette (Ctrl+K) */}
      <CommandDialog
        open={cmdOpen}
        onOpenChange={setCmdOpen}
        title="Pencarian Cepat ARSIPKU"
        description="Cari dokumen atau buka menu arsip keluarga."
      >
        <Command>
          <CommandInput
            placeholder="Ketik judul dokumen, nomor, atau nama menu..."
            value={cmdQuery}
            onValueChange={setCmdQuery}
          />
          <CommandList>
            <CommandEmpty>Tidak ada menu yang cocok.</CommandEmpty>
            {cmdQuery.trim() && (
              <>
                <CommandGroup heading="Cari di Semua Dokumen">
                  <CommandItem
                    onSelect={() => navigateCommand(buildDocumentSearchUrl(cmdQuery))}
                  >
                    <SearchIcon className="size-4" />
                    <span>Cari &ldquo;{cmdQuery.trim()}&rdquo; di Semua Dokumen</span>
                  </CommandItem>
                </CommandGroup>
                <CommandSeparator />
              </>
            )}
            {desktopNavGroups.map((group) => (
              <CommandGroup key={group.id} heading={group.title}>
                {group.items.map((item) => {
                  const Icon = LUCIDE_NAV_ICONS[item.icon];
                  return (
                    <CommandItem
                      key={item.id}
                      onSelect={() => navigateCommand(item.href)}
                    >
                      <Icon className="size-4" />
                      <span>{item.label}</span>
                    </CommandItem>
                  );
                })}
              </CommandGroup>
            ))}
          </CommandList>
        </Command>
      </CommandDialog>

      {/* Mobile "Lainnya" Bottom Sheet (Base UI Sheet with focus trap & return focus) */}
      <Sheet open={moreOpen} onOpenChange={setMoreOpen}>
        <SheetContent
          id="mobile-more-sheet"
          side="bottom"
          showCloseButton={false}
          className="max-h-[85dvh] overflow-y-auto rounded-t-3xl border-t bg-card px-4 pt-3 pb-[calc(1.5rem+env(safe-area-inset-bottom))] text-card-foreground shadow-2xl md:hidden"
        >
          <SheetTitle className="sr-only">Menu lainnya</SheetTitle>
          <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-border" />

          <div className="mb-4 flex items-center justify-between gap-3 border-b pb-3">
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-foreground">
                {session.member.fullName}
              </p>
              <p className="text-xs text-muted-foreground">
                {isAdmin ? "Admin Keluarga" : "Anggota Keluarga"}
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {isAdmin && (
                <Link
                  href="/brankas"
                  onClick={() => setMoreOpen(false)}
                  className={cn(
                    "inline-flex min-h-[44px] items-center rounded-full border px-3.5 py-2 text-xs font-medium",
                    session.vaultUnlocked
                      ? "border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-300"
                      : "bg-muted text-muted-foreground"
                  )}
                >
                  {session.vaultUnlocked ? "Brankas Terbuka" : "Brankas Terkunci"}
                </Link>
              )}
            </div>
          </div>

          <div className="mb-4 rounded-xl border bg-muted/40 p-1">
            <ThemeToggle />
          </div>

          <div className="mb-5 grid grid-cols-3 gap-2.5">
            {moreSheetItems.map((item) => {
              const Icon = LUCIDE_NAV_ICONS[item.icon];
              const active = isPathActive(item.href);
              return (
                <Link
                  key={item.id}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  onClick={() => setMoreOpen(false)}
                  className={cn(
                    "flex min-h-[84px] flex-col items-center justify-center gap-1.5 rounded-2xl border p-3 text-center transition-colors",
                    active
                      ? "border-primary bg-accent"
                      : "border-border bg-muted/30 hover:bg-muted"
                  )}
                >
                  <span
                    className={cn(
                      "flex size-10 items-center justify-center rounded-xl",
                      SHEET_TONE_CLASSES[item.tone]
                    )}
                  >
                    <Icon className="size-5" aria-hidden="true" />
                  </span>
                  <span className="text-xs font-medium leading-tight text-foreground">
                    {item.shortLabel}
                  </span>
                </Link>
              );
            })}
          </div>

          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="destructive"
              onClick={handleLogout}
              disabled={loggingOut}
              className="min-h-[44px] flex-1 rounded-xl"
            >
              <LogOutIcon className="size-4" aria-hidden="true" />
              {loggingOut ? "Keluar..." : "Keluar dari Akun"}
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => setMoreOpen(false)}
              className="min-h-[44px] rounded-xl px-4"
            >
              Tutup
            </Button>
          </div>
        </SheetContent>
      </Sheet>

      {/* Mobile Bottom Navigation Bar (Native ergonomics + Nexora tokens) */}
      <nav
        aria-label="Navigasi bawah mobile"
        className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 items-end border-t bg-card/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden"
      >
        <Link
          href="/"
          aria-current={isPathActive("/") ? "page" : undefined}
          className={cn(
            "flex min-h-[58px] flex-col items-center justify-center py-2 text-[11px]",
            isPathActive("/")
              ? "font-semibold text-foreground"
              : "font-medium text-muted-foreground"
          )}
        >
          <LayoutDashboardIcon className="mb-0.5 size-5" aria-hidden="true" />
          <span>Beranda</span>
        </Link>

        <Link
          href="/dokumen"
          aria-current={isPathActive("/dokumen") ? "page" : undefined}
          className={cn(
            "flex min-h-[58px] flex-col items-center justify-center py-2 text-[11px]",
            isPathActive("/dokumen")
              ? "font-semibold text-foreground"
              : "font-medium text-muted-foreground"
          )}
        >
          <FileTextIcon className="mb-0.5 size-5" aria-hidden="true" />
          <span>Dokumen</span>
        </Link>

        <Link
          href="/dokumen?new=1"
          aria-label="Tambah Dokumen Baru"
          className="flex min-h-[58px] flex-col items-center justify-end pb-1.5 text-[11px] font-semibold text-foreground"
        >
          <span className="-mt-4 mb-0.5 flex size-12 items-center justify-center rounded-full border-4 border-background bg-primary text-primary-foreground shadow-md">
            <PlusIcon className="size-5" aria-hidden="true" />
          </span>
          <span>Tambah</span>
        </Link>

        <Link
          href="/aset"
          aria-current={isPathActive("/aset") ? "page" : undefined}
          className={cn(
            "flex min-h-[58px] flex-col items-center justify-center py-2 text-[11px]",
            isPathActive("/aset")
              ? "font-semibold text-foreground"
              : "font-medium text-muted-foreground"
          )}
        >
          <CarFrontIcon className="mb-0.5 size-5" aria-hidden="true" />
          <span>Aset</span>
        </Link>

        <button
          type="button"
          onClick={() => setMoreOpen((prev) => !prev)}
          aria-expanded={moreOpen}
          aria-controls="mobile-more-sheet"
          className={cn(
            "flex min-h-[58px] flex-col items-center justify-center py-2 text-[11px]",
            moreOpen || isMoreActive
              ? "font-semibold text-foreground"
              : "font-medium text-muted-foreground"
          )}
        >
          <LayoutGridIcon className="mb-0.5 size-5" />
          <span>Lainnya</span>
        </button>
      </nav>
    </SidebarProvider>
  );
}
