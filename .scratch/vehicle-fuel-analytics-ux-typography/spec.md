# Spec: Tipografi Standar shadcn/ui, Analitik Pengeluaran BBM per Kendaraan & UX Input 2-Tap

Status: resolved

## Problem Statement

Saat ini ARSIPKU masih menggunakan font monospace lama (`IBM Plex Mono`) di lebih dari 100 elemen UI across 21 file (termasuk baris ringkasan seperti *"Konsumsi rata-rata: - | 0 servis | 2 isi BBM"*, angka rupiah, tanggal, dan odometer), sehingga terlihat kaku dan tidak konsisten dengan estetika modern shadcn/ui. Selain itu, pengguna ingin melihat rincian analitik pengeluaran biaya bensin untuk kendaraan yang sedang dipilih (total biaya bulan ini, tahun ini, sepanjang waktu, tren bulanan, dan porsi per jenis BBM), serta menginginkan form pengisian BBM yang jauh lebih UI/UX friendly agar input di SPBU bisa dilakukan dalam 2 ketukan tanpa gangguan daftar kolom panjang atau panel harga yang memenuhi layar.

## Solution

1. **Tipografi Standar shadcn/ui (`Geist Variable` + `tabular-nums`)**: menghapus pemuatan font `IBM Plex Mono` dan kelas kustom monospace di UI, menggantinya dengan `tabular-nums` berbasis `Geist Variable` di seluruh aplikasi (dan hanya menyisakan `font-mono` standar untuk kode teknis murni seperti shortcut `Ctrl K` dan input token undangan).
2. **Analitik Pengeluaran Biaya Bensin per Kendaraan**: menambahkan perhitungan analitik BBM khusus untuk kendaraan yang dipilih (KPI bulan ini, tahun ini, sepanjang waktu, total liter, rata-rata per isi, estimasi biaya/km, tren 6 bulan terakhir via Recharts, dan rincian proporsi per jenis BBM) di tab BBM halaman detail kendaraan, ditambah ringkasan biaya BBM bulan ini & total di kartu ringkasan QR HP.
3. **UX Input BBM 2-Tap Bergaya shadcn**: merapikan formulir pengisian BBM menjadi 2 langkah utama (1. Chip BBM + modal Dialog rapi untuk `Atur Harga`, 2. Chip nominal cepat + input total bayar besar dengan lencana estimasi liter otomatis), tombol simpan utama langsung terlihat, serta menempatkan kolom tambahan (Odometer, SPBU, Liter manual + `Hitung ulang`, Tanggal, Full Tank, Foto Struk & Scan AI) ke dalam lipatan `Detail Opsional` yang bersih.

## User Stories

1. As a user, I want all summary lines, currency amounts, dates, and odometer numbers to use the clean shadcn/ui Geist Variable font with `tabular-nums`, so that text like "Konsumsi rata-rata: - | 0 servis | 2 isi BBM" reads naturally and numbers stay aligned without looking like raw monospace code.
2. As a user, I want `IBM Plex Mono` completely removed from page loading while retaining `font-mono` only for pure technical tokens (keyboard shortcuts and invite tokens), so that fonts stay fast and consistent across desktop and mobile.
3. As a vehicle owner, I want to see how much money this selected vehicle spent on fuel **This Month**, **This Year**, and **All Time** directly at the top of the BBM tab, so that I immediately know its fuel expenses.
4. As a vehicle owner, I want to see total liters consumed, total refill count, average rupiah spent per fill, and estimated fuel cost per kilometer (when odometer span is available) for the selected vehicle, so that I can evaluate vehicle running costs accurately.
5. As a vehicle owner, I want a 6-month visual Recharts bar chart of monthly fuel expenses and liters on the selected vehicle's BBM tab, so that spending spikes are easy to spot.
6. As a vehicle owner, I want a per-fuel-type breakdown (e.g. Pertalite vs Pertamax vs Pertamax Turbo) showing total spent, total liters, and percentage bar for the selected vehicle, so that I know which fuel dominates my budget.
7. As a mobile user scanning a vehicle QR sticker, I want a compact summary of that vehicle's fuel spending (This Month and All Time) visible on the QR vehicle card, so that I can check fuel expenses on the spot without opening desktop detail views.
8. As a driver at a gas station, I want the fuel entry form pared down to two primary steps—pick fuel chip and pick/enter rupiah amount—above a collapsible "Detail Opsional" section, so that recording a refill takes 2 taps plus Save without scrolling past rarely needed fields.
9. As a driver or family member, I want tapping "Atur Harga" in the fuel form to open a clean shadcn modal `Dialog` rather than expanding an inline form table, so that managing fuel prices feels tidy and never pushes the Save button off screen.
10. As a driver who wants to inspect or adjust optional details (odometer KM, station name, manual liter override, date, Full Tank toggle, or receipt photo + AI scan), I want a single clear "Detail Opsional" toggle button showing active count or summary, so that advanced controls remain one tap away while keeping the default layout clean.
11. As a family user, I want live auto-calculated liter feedback (`≈ X L @ Rp Y/L`) prominently displayed inside a badge next to the rupiah total, so that I can confirm the calculated volume before tapping Save.

## Implementation Decisions

- **Typography Cleanup**: Remove `IBM_Plex_Mono` font import and `.font-mono-code` styling from root styling; replace UI occurrences across all pages and components with `tabular-nums` (Geist Variable sans-serif), retaining `font-mono` only on pure technical code controls (keyboard shortcut badge and invite token input).
- **Per-Vehicle Fuel Analytics Computation**: Add a pure analytics helper in the vehicle logbook module that aggregates a single vehicle's fuel logs into:
  - `monthFuelCost`, `yearFuelCost`, `allTimeFuelCost`, `totalFills`, `totalLiters`, `averageCostPerFill`, `averagePricePerLiter` (weighted where `totalLiters > 0`), and `costPerKm` (calculated when at least two fuel logs record ascending odometer readings spanning > 0 km, or service+fuel odometer span is unavailable/isolated to fuel span: use fuel logs with `odometerKm` min-to-max span when >= 2 odometer points exist).
  - `monthlyFuelSpend`: last 6 chronological calendar months (`monthKey`, `label`, `cost`, `liters`, `fills`).
  - `byFuelType`: grouped fuel type breakdown sorted by `totalCost` descending (`fuelType`, `fills`, `totalCost`, `totalLiters`, `sharePercent`).
- **API Integration**: Return `fuelAnalytics` from the vehicle fuel log GET/POST endpoints and ensure the QR resolution payload includes `summary` (already carrying `monthFuelCost` and `allTimeFuelCost`) alongside full fuel logs.
- **Per-Vehicle Fuel Analytics UI**: Create a dedicated Recharts + shadcn `Card` analytics view placed inside the vehicle detail BBM tab showing the 4 fuel KPI cards, 6-month Recharts fuel cost bar chart (Light/Dark theme-aware), and fuel-type share bars, plus add a compact fuel expense line (`BBM bulan ini` & `Total BBM`) in the mobile QR vehicle card.
- **2-Tap shadcn Fuel Form UX**: Refactor the quick fuel form inside the shared quick vehicle log component using shadcn `Card`, `Badge`, `Button`, `Input`, `Label`, and `Dialog` primitives:
  - Primary view shows: (1) Fuel chip bar + `"Atur Harga"` button opening a modal `Dialog` for preset add/edit/delete, (2) Quick rupiah chips + prominent rupiah input with live auto-liter `Badge`, and (3) primary Save `Button`.
  - Secondary `"Detail Opsional"` collapsible toggle houses Odometer KM, optional SPBU name (default `"SPBU"`), manual Liter input + `"Hitung ulang"`, Date, Full Tank checkbox, and Foto Struk / Scan Struk AI controls. Auto-expand optional details automatically when AI receipt scan populates values or when the user toggles it open.

## Testing Decisions

- **Behavior-First Principle**: Tests assert exact financial calculations, permission gates, and zero regressions without coupling to CSS utility classes.
- **Testing Seams**:
  1. **Per-Vehicle Fuel Analytics Calculation & API Seam**: test both `computeVehicleFuelAnalytics` and `GET /api/assets/[id]/fuel` (`fuelAnalytics` field) against empty logs, multi-month fuel refills, multiple fuel types (Pertalite + Pertamax), weighted `totalLiters` / `averageCostPerFill`, `sharePercent` summing to ~100%, and `costPerKm` calculation when odometer span >= 2 readings.
  2. **Regression & Hygiene Gate**: verify `tsc --noEmit`, complete Vitest suite (all existing 35+ tests + new fuel analytics tests), `next build`, and zero remaining `font-mono-code` / `IBM_Plex_Mono` references across `src/`.
- **Prior Art**: Follows the existing Vitest vehicle logbook and fuel preset integration test suites.

## Out of Scope

- Cross-vehicle fuel comparison tables or CSV/Excel export of fuel analytics.
- Changing underlying fuel log storage structure or Neon PostgreSQL schema.

## Further Notes

- Maintain >= 44px touch targets on the Dialog trigger, fuel chips, quick rupiah chips, optional toggle button, and primary Submit button for easy smartphone use.
