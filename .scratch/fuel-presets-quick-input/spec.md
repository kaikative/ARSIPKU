# Spec: Isi Bensin Cepat & Pengaturan Harga BBM

Status: resolved

## Problem Statement

Saat mengisi bensin kendaraan di SPBU, pengguna umumnya tidak mengingat berapa liter tepat yang diisikan; mereka hanya mengingat nominal rupiah yang dibayarkan (misal Rp 20.000, Rp 50.000, atau Rp 100.000) dan jenis BBM yang dipakai. Pada formulir Isi Bensin saat ini, pengguna harus mengetik nama SPBU secara manual (wajib diisi), memilih jenis BBM dari daftar teks biasa tanpa informasi harga per liter, serta menghitung dan mengisi jumlah liter secara manual agar rasio efisiensi BBM (`km/liter`) tetap akurat.

## Solution

Menyediakan pengalaman input cepat Isi Bensin (berlaku seragam di halaman detail kendaraan maupun halaman pemindaian stiker QR di HP):
1. **Preset Jenis & Harga BBM Keluarga**: daftar jenis BBM beserta harga per liternya disimpan di database keluarga (terbawa otomatis dengan 3 pilihan awal: **Pertalite Rp 10.000/L**, **Pertamax Rp 15.800/L**, dan **Pertamax Turbo Rp 19.600/L**), sinkron antar semua kendaraan dan perangkat.
2. **Chip 1-Tap & Nominal Cepat**: memilih jenis BBM dan nominal pembayaran (`20rb`, `30rb`, `50rb`, `100rb`, `150rb`, `200rb`, `300rb`, atau ketik manual) cukup dengan ketukan jari; kolom nama SPBU menjadi opsional (otomatis terisi `"SPBU"` bila dikosongkan).
3. **Hitung Liter Otomatis & Snapshot Harga**: kolom Liter otomatis terhitung (`totalBayar / hargaPerLiter`, dibulatkan 2 desimal) namun tetap dapat diubah manual bila diperlukan (disertai tombol kecil `"Hitung ulang"`). Setiap riwayat menyimpan snapshot `pricePerLiter` agar riwayat lama tetap utuh ketika harga BBM berubah di kemudian hari.
4. **Pengaturan Harga BBM Langsung di Form**: setiap anggota keluarga yang login dapat membuka tombol **"Atur Harga BBM"** langsung di dalam form Isi Bensin untuk menambah jenis BBM baru, mengubah harga per liter, atau menghapus preset yang tidak dipakai.

## User Stories

1. As a family vehicle user, I want Pertalite (Rp 10.000/L), Pertamax (Rp 15.800/L), and Pertamax Turbo (Rp 19.600/L) pre-configured by default, so that I can record common fuel refills immediately without manual setup.
2. As a family vehicle user, I want to select fuel types via large 1-tap chips that show both the fuel name and price per liter, so that I can choose the right fuel quickly on my phone at the gas station.
3. As a family vehicle user, I want 1-tap quick rupiah amount buttons (20rb, 30rb, 50rb, 100rb, 150rb, 200rb, 300rb) alongside a manual rupiah input, so that I can enter common payment amounts in one tap.
4. As a family vehicle user, I want the liters field to automatically compute from the payment amount divided by the selected fuel's price per liter (rounded to 2 decimal places), so that I never have to remember or manually calculate liters at the pump.
5. As a family vehicle user, I want live estimation feedback near the liters field when liters are auto-computed, so that I can verify the calculated volume before saving.
6. As a family vehicle user, I want to manually edit the liters field (or let AI receipt scan populate it) without my manual value being overwritten as I review other fields, so that exact pump meter readings can still be entered when needed.
7. As a family vehicle user, I want a "Hitung ulang" control whenever I have manually overridden liters, so that I can snap back to the automatic cost-divided-by-price calculation in one tap.
8. As a family vehicle user, I want the SPBU / station name field to be optional and default to `"SPBU"` when left empty, so that recording a refill takes as few as two taps plus Save.
9. As a family vehicle user, I want to record fuel refills quickly using the exact same quick-chip and auto-liter UX from both the desktop/mobile vehicle detail page and the mobile QR sticker page (`/q/[token]`).
10. As an authenticated family member, I want an "Atur Harga BBM" button directly inside the fuel log form, so that I can adjust prices on the spot when Pertamina or private stations update fuel prices.
11. As an authenticated family member, I want to add new fuel types (e.g. Dexlite, Pertamina Dex, Shell Super, BP Ultimate) with a custom price per liter, so that every family vehicle's fuel is supported.
12. As an authenticated family member, I want to edit the name or price per liter of an existing fuel preset, so that price hikes or drops immediately reflect in future fuel logs.
13. As an authenticated family member, I want to delete fuel presets I no longer need (while keeping at least one preset available), so that the 1-tap chip bar stays clean and relevant.
14. As a family vehicle user, I want fuel presets and prices to be stored in the shared family database, so that price updates from one device apply across all family vehicles and family members.
15. As a family vehicle user, I want each saved fuel log entry to preserve a snapshot of the `pricePerLiter` used at that transaction time, so that changing fuel prices later never alters historical liters, costs, or `km/liter` calculations.
16. As a family vehicle user, I want to see the recorded `pricePerLiter` snapshot in fuel history cards on both the vehicle detail logbook and the QR mobile history view, so that I can audit past refueling prices.
17. As a family vehicle user, I want Full Tank `km/liter` fuel efficiency calculations to work seamlessly with auto-calculated liters, so that mileage tracking stays accurate without typing liters manually.
18. As an authenticated family member, I want anonymous/unauthenticated requests to the fuel preset management endpoints to be rejected with HTTP 401, so that strangers cannot alter our family's fuel list.
19. As a family vehicle user, I want invalid fuel preset inputs (empty name, non-positive price per liter, duplicate fuel name) to be rejected with clear Indonesian error messages, so that calculations never divide by zero or corrupt the list.

## Implementation Decisions

- **Data Model & Seeding**: Extend the shared family database state with a collection of fuel preset records (each having `id`, `name`, `pricePerLiter`, `sortOrder`, `createdAt`, `updatedAt`). Update state normalization so existing databases idempotently receive the three default Indonesian presets (Pertalite Rp 10.000, Pertamax Rp 15.800, Pertamax Turbo Rp 19.600) when the preset list is absent or empty.
- **Fuel Log Schema Extension**: Extend the vehicle fuel log record shape with `pricePerLiter: number | null` to store the price-per-liter snapshot at creation time. Historical fuel logs with missing `pricePerLiter` remain valid (`null`).
- **Fuel Preset Management API**: Add authenticated REST endpoints to list/create presets and update/delete a preset by ID. Any authenticated family member (`admin` or `member`) may create, update, or delete presets. Enforce Zod validation (trimmed name >= 2 characters, positive integer `pricePerLiter`), case-insensitive duplicate name rejection, sorting by `sortOrder` then `name`, and block deleting the last remaining preset so the chip picker is never left empty.
- **Fuel Log Creation & Auto-Calculation API**: Update the fuel log creation validation and handler so `stationName` is optional (defaulting to `"SPBU"` when empty), accept optional `pricePerLiter`, and resolve missing `liters` on the server by dividing `totalCost` by either the explicit `pricePerLiter` or the matching stored preset's `pricePerLiter` (rounded to 2 decimal places). Preserve explicit `liters` when provided by the user or AI receipt scan, and still snapshot `pricePerLiter` when known. Updating or deleting a preset never mutates existing fuel logs.
- **Shared Quick Fuel Form UX**: Upgrade the shared quick vehicle log component (which powers both the vehicle detail logbook and the mobile QR quick-log screen) to fetch shared fuel presets on mount and expose:
  - 1-tap fuel type chips displaying `name` and formatted `Rp X/L`, plus an active highlight state and fallback when editing/scanning an unlisted fuel name.
  - 1-tap rupiah quick-amount chips (`20rb`, `30rb`, `50rb`, `100rb`, `150rb`, `200rb`, `300rb`) that populate Total Bayar (Rp) alongside a manual numeric input.
  - Live auto-calculation of Liters (`totalCost / selectedPricePerLiter`) whenever Total Bayar or selected fuel changes, tracked with a `manualLitersOverride` flag so manual edits or AI scan fills are preserved until cleared or until the user taps `"Hitung ulang"`.
  - Optional SPBU input (placeholder noting `"SPBU"` default) with >= 44px touch targets across mobile controls.
  - An inline/modal **"Atur Harga BBM"** manager allowing add, inline price/name edit, and delete actions synced via the preset API, immediately refreshing the chip list without losing current form inputs.
- **History Display**: Display the recorded `pricePerLiter` snapshot (e.g., `@ Rp 15.800/L`) alongside liters and total cost in fuel history cards on both the vehicle logbook view and the mobile QR history tab.
- **QR Resolution Payload Parity**: Ensure the QR resolution payload continues exposing full fuel history including `pricePerLiter` (already supported via fuel log records) and optionally exposes active fuel presets or allows authenticated quick-log forms to load them seamlessly.

## Testing Decisions

- **Behavior-First Principle**: Tests exercise only external API behavior and pure calculation outcomes against isolated temporary data directories, without coupling to UI component internals or file storage internals.
- **Testing Seams**:
  1. **Fuel Presets API Seam** (authenticated GET/POST/PATCH/DELETE handlers): verifies idempotent default seeding (Pertalite 10.000, Pertamax 15.800, Pertamax Turbo 19.600), CRUD permissions for both Admin and regular Member, validation errors (duplicate name, invalid price, deleting last preset), and `401` protection for anonymous callers.
  2. **Fuel Log API & Efficiency Seam** (authenticated fuel log POST/GET/DELETE handlers + pure efficiency/conversion helpers): verifies optional `stationName` defaulting to `"SPBU"`, server-side automatic liter & `pricePerLiter` snapshot calculation from selected preset or explicit price, manual `liters` override preservation, historical snapshot immutability after preset edits/deletions, and Full Tank `km/liter` computation from auto-calculated liters.
- **Prior Art**: Follows the existing Vitest integration test suite pattern used for the vehicle logbook and QR quick-log API tests (isolated temp data dir helper, cookie-authenticated JSON/multipart `NextRequest` calls).

## Out of Scope

- Scraping or syncing live official fuel prices from Pertamina, Shell, BP, or external third-party APIs.
- Region/province-specific fuel pricing tables.
- Retroactively recalculating or mutating existing historical fuel logs when preset prices change.
- Separate user-private fuel preset lists (all presets are shared per family household).

## Further Notes

- Existing vehicle fuel logs migrated or created prior to this feature have `pricePerLiter` omitted/`null` and continue rendering normally alongside new logs that carry a `pricePerLiter` snapshot.
- Keep all interactive buttons and chips at a minimum height of 44px so 1-handed refueling entry on smartphones at a SPBU stays effortless.
