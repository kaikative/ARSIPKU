# Spec: Migrasi Tema Nexora (Full App + Light/Dark Mode + Dashboard Analytics)

Status: resolved

## Problem Statement

Tampilan ARSIPKU saat ini masih memakai satu palet warna kertas hangat yang statis (`#FAF8F5` / `#1E3A5F`), belum mendukung Dark Mode, belum memiliki collapsible icon sidebar atau command palette modern, serta belum menampilkan grafik visual analitik di Dashboard. Sementara itu, pengguna sudah menyiapkan template UI Next.js modern (`nexora-nextjs`) yang sudah lengkap memakai Tailwind CSS v4, komponen Base UI + shadcn, tipografi Geist Variable, Lucide icons, dan Recharts—dan ingin seluruh antarmuka ARSIPKU langsung menggunakan desain tersebut tanpa dibuat ulang secara manual dari nol.

## Solution

Memindahkan sistem desain dan komponen UI asli dari template Nexora langsung ke dalam proyek ARSIPKU di seluruh halaman (Desktop, Mobile, Login, hingga halaman QR & Share publik), sambil mempertahankan 100% arsitektur backend ARSIPKU (Neon PostgreSQL, Neon Object Storage, autentikasi, Brankas PIN, serta navigasi mobile native Bottom Taskbar + Menu Launcher 4-kolom yang dibalut tema Nexora Light/Dark Mode). Dashboard diperkaya dengan grafik Recharts berbasis data keluarga nyata (distribusi dokumen per kategori Bantex & tren biaya kendaraan 6 bulan terakhir), sedangkan folder referensi `nexora-nextjs/` dikecualikan dari Git dan kompilasi TypeScript agar tetap tersimpan lokal secara bersih.

## User Stories

1. As a family user, I want the entire ARSIPKU application to use Nexora's OKLCH design tokens, Geist Variable typography, clean borders, and Lucide icons, so that the interface looks modern, crisp, and never feels monotonous.
2. As a family user, I want Light, Dark, and System theme modes (defaulting to System preference) with a theme toggle in the shell and auth screen, so that I can use ARSIPKU comfortably in daylight or at night without broken contrast.
3. As a desktop user, I want Nexora's collapsible inset sidebar (`icon` collapse mode) organized into ARSIPKU's three navigation groups (Utama, Manajemen, Keamanan & Sistem) with my user profile menu and logout action in the footer, so that navigation matches the Nexora layout while staying tailored to family document workflows.
4. As a desktop user, I want Nexora's top header bar with sidebar trigger, active page title, `Ctrl+K` command search palette, notification bell shortcut, theme toggle, and `+ Tambah` quick-create menu, so that common actions are one click or keystroke away.
5. As a mobile user (`< 768px`), I want the native-style 5-slot Bottom Taskbar, `Lainnya` bottom sheet, and 4-column Gojek-style Launcher menu on the home dashboard preserved and styled natively with Nexora Light/Dark tokens and UI primitives, so that one-handed mobile ergonomics stay intact.
6. As a family user, I want the Dashboard to present Nexora-styled KPI cards paired with real Recharts analytics cards (document count per Bantex category and 6-month vehicle service & fuel cost trend), alongside the Bantex category grid, upcoming due alerts, recent activities, and storage summary, so that family archive status is immediately scannable.
7. As a family user, I want the Login / Initial Admin Setup / Invite acceptance screens redesigned with Nexora's clean auth card aesthetic and theme support, so that onboarding matches the rest of the app.
8. As a family user, I want Semua Dokumen (including filter bar, list/grid cards, metadata/upload/watermark modals, and PDF viewer) migrated to Nexora tokens and components, so that document management works seamlessly in both Light and Dark Mode.
9. As a family user, I want Kategori Bantex, Aset & Kendaraan (including vehicle logbook tabs, 1-tap fuel presets & price manager, and QR sticker modal), Kalender Jatuh Tempo, and Ceklis Administrasi styled consistently with Nexora surfaces, badges, inputs, and buttons.
10. As a family admin and member, I want Anggota Keluarga, Berbagi Tautan, Brankas PIN, Akses Darurat, and Pengaturan (including audit logs, backup ZIP, and notification settings) migrated to Nexora UI tokens without losing any permission or security guard.
11. As a mobile user scanning a vehicle QR sticker (`/q/[token]`) or viewing a public shared bundle (`/share/[token]`), I want those standalone mobile/public views styled with Nexora tokens, Light/Dark awareness, and accessible `>= 44px` tap targets.
12. As a developer maintaining the repository, I want the reference `nexora-nextjs/` template folder excluded from Git commits and TypeScript/Next.js builds while remaining on disk locally, so that production builds and deployments to Vercel remain fast and clean.
13. As a family user, I want all existing backend APIs, Neon PostgreSQL persistence, Neon Object Storage signed URLs, PWA manifest, and security guarantees preserved with zero functional regressions after the visual migration.

## Implementation Decisions

- **Dependency Alignment**: Install the runtime UI packages used by Nexora (`@base-ui/react`, `@fontsource-variable/geist`, `class-variance-authority`, `clsx`, `tailwind-merge`, `lucide-react`, `cmdk`, `recharts`, `tw-animate-css`) compatible with Next.js 15, React 19, and Tailwind CSS v4.
- **Root Theme Tokens & Provider**: Port Nexora's OKLCH CSS variables (Light and `.dark` scopes), `@theme inline` declarations, Geist Variable font, and reduced-motion/cursor rules into the root stylesheet. Wrap the root application layout in Nexora's `ThemeProvider` (defaulting to `"system"`, persisted in `localStorage`) and `TooltipProvider`, with `suppressHydrationWarning` on the HTML element.
- **Direct Component Port (No Re-invention)**: Copy Nexora's `cn` utility, `useIsMobile` hook, `ThemeToggle`, `AppHeader` search/actions patterns, and UI primitives (`Sidebar`, `Card`, `Button`, `Badge`, `Input`, `Label`, `Select`, `Tabs`, `Dialog`, `Sheet`, `Command`, `DropdownMenu`, `Popover`, `ScrollArea`, `Separator`, `Progress`, `Table`, `Tooltip`, `Avatar`, `Skeleton`, `Switch`, `Textarea`, `Chart`) into ARSIPKU's shared UI layer.
- **Hybrid Desktop/Mobile Navigation Shell**: Rebuild the shared application shell so desktop (`>= 768px`) renders Nexora's `SidebarProvider` (`variant="inset"`, `collapsible="icon"`) + 3-group ARSIPKU navigation + `AppHeader` (`SidebarTrigger`, page title, `Ctrl+K` Command Dialog, notification link, `ThemeToggle`, `+ Tambah Dokumen`), while mobile (`< 768px`) retains ARSIPKU's native Bottom Taskbar + `Lainnya` drawer + mobile top bar styled with Nexora semantic tokens (`bg-background`, `bg-card`, `text-foreground`, `border-border`, `bg-primary`). Keep the 4-column Gojek-style Launcher on mobile home (`/`) updated to Nexora tokens and Lucide icons.
- **Dashboard Real Analytics & Data Contract**: Extend the dashboard summary aggregation and API response with two real datasets computed with full RLS/visibility filtering:
  - `categoryDistribution`: document counts per Bantex category visible to the current actor.
  - `monthlyVehicleSpend`: last 6 calendar months showing service cost vs fuel cost totals across registered vehicles.
  Upgrade the Dashboard page to combine Nexora KPI summary cards and Recharts analytics cards (category bar distribution + 6-month vehicle spending comparison using Nexora chart CSS variables) with ARSIPKU's Bantex grid, upcoming due reminders, recent activity log, and storage quota card.
- **Full-App Surface Migration**: Replace legacy hardcoded warm-paper hex colors (`#FAF8F5`, `#F2EFE9`, `#E5E0D8`, `#1E3A5F`, `#1F2937`, `#4B5563`) across the login page, every internal feature page, shared modals/forms, and standalone `/q/[token]` and `/share/[token]` pages with Nexora semantic Tailwind classes (`bg-background`, `bg-card`, `bg-muted`, `text-foreground`, `text-muted-foreground`, `border-border`, `bg-primary`, `text-primary-foreground`, semantic status badges with dark variants).
- **Repo & Build Hygiene**: Exclude `nexora-nextjs/` in `.gitignore` and TypeScript `exclude` configuration so local reference files do not trigger lint/type/build conflicts or bloat Git/Vercel deployments.

## Testing Decisions

- **Behavior-First Testing**: Tests assert data accuracy, role-based visibility enforcement, and build/type integrity without coupling to Tailwind class names or DOM styling internals.
- **Testing Seams**:
  1. **Dashboard Summary & Chart Aggregation API Seam**: extend the dashboard integration tests to verify that `GET /api/dashboard/summary` returns accurate `categoryDistribution` (respecting `owner_only` / `vault_only` permissions between Admin and Member) and `monthlyVehicleSpend` (6-month chronological service + fuel buckets from real vehicle logs).
  2. **Navigation & Pure Helper Seam**: keep navigation structure and pure calculation tests passing.
  3. **Full Regression & Build Verification Gate**: verify `tsc --noEmit`, the entire Vitest suite (all 35+ tests), and `next build` succeed cleanly after the full UI & theme migration with `nexora-nextjs/` excluded.
- **Prior Art**: Follows the existing Vitest integration test conventions using isolated temporary data directories and cookie-authenticated API calls.

## Out of Scope

- Upgrading ARSIPKU's core Next.js version from 15 to 16.
- Importing Nexora's CRM dummy datasets or CRM pages (leads, deals, companies, contacts, marketing landing page).
- Modifying Neon PostgreSQL storage format, authentication/session security logic, or R2/S3 file handling.

## Further Notes

- Check `html` `suppressHydrationWarning` and Lucide icon hydration consistency so switching between `system`, `light`, and `dark` produces zero React hydration errors.
- Keep touch targets at `>= 44px` across mobile launcher tiles, bottom taskbar buttons, modals, and QR vehicle fuel/service controls.
