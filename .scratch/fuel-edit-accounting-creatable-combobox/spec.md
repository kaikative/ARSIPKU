# Spec: Edit Riwayat BBM, Format Akunting Rp. & Odometer, Nominal Motor/Mobil & Creatable Combobox (TomSelect-Style)

Status: resolved

## Problem Statement

Pengguna saat ini belum dapat mengedit catatan riwayat pengisian BBM yang sudah tersimpan jika terjadi kesalahan input atau keterlambatan pencatatan. Selain itu, tampilan serta input harga dan odometer belum memakai format akunting Indonesia (`Rp.` dan pemisah titik `.` seperti `Rp. 100.000` dan `45.400`), tanggal isi bensin masih tersembunyi di lipatan opsional meski sering diisi terlambat, default pilihan BBM masih Pertamax alih-alih Pertalite, tombol nominal cepat kendaraan motor masih melebihi kapasitas tangki motor (di atas Rp. 50.000), nama SPBU harus selalu diketik ulang karena belum disimpan riwayatnya, dan pilihan dropdown di aplikasi belum mendukung pencarian serta tambah data baru secara langsung bergaya TomSelect lengkap dengan detail masing-masing menu aslinya.

## Solution

1. **Edit Riwayat Pengisian BBM**: menambahkan tombol **Edit** + modal `Dialog` di kartu riwayat BBM (baik di tab BBM halaman detail kendaraan maupun tab Riwayat di halaman QR HP) untuk semua anggota keluarga login, didukung endpoint pembaruan BBM yang juga memperbarui `pricePerLiter` dan mengembalikan analitik BBM terbaru.
2. **Format Akunting `Rp.` & Pemisah `.` (Hanya Tampilan & Input)**: memusatkan formatter (`Rp. 100.000`, `45.400`) serta komponen input khusus uang (`CurrencyInput` ber-prefix `Rp.`) dan angka kilometer (`FormattedNumberInput`) yang otomatis memformat titik saat mengetik, sementara payload API dan database tetap menyimpan angka murni tanpa pemformatan.
3. **Default `Pertalite` & Tanggal di Utama**: mengubah default pilihan BBM menjadi **`Pertalite`** dan memindahkan kolom **Tanggal** ke tampilan utama form Isi Bensin.
4. **Deteksi Motor vs Mobil (Nominal Cepat Motor Maks Rp. 50.000)**: menambahkan jenis kendaraan `Motor / Mobil` pada aset kendaraan (beserta deteksi otomatis nama motor umum untuk data lama) sehingga motor menampilkan tombol nominal `10rb` s/d `50rb`, sementara mobil `50rb` s/d `300rb`.
5. **Riwayat SPBU Tersimpan + `CreatableCombobox` Bergaya TomSelect (Native shadcn)**: menyimpan daftar riwayat SPBU keluarga secara otomatis dari pengisian baru maupun data lama, lalu menerapkan komponen `CreatableCombobox` (cari, pilih, atau `+ Tambah "<teks>"` beserta form detail asli bila belum ada) untuk pilihan **SPBU**, **Jenis BBM**, serta **Kategori Bantex**, **Pemilik Anggota**, dan **Aset Terkait** di form Dokumen.

## User Stories

1. As a family vehicle user, I want an **Edit** button on every fuel refill history card in both the vehicle detail BBM tab and the QR mobile history tab, so that I can fix mistakes in price, fuel type, liters, odometer, station name, date, or notes anytime.
2. As any authenticated family member, I want to edit fuel refill logs cleanly inside a modal dialog that previews live auto-recalculated liters when fuel or total cost changes, so that corrections stay consistent.
3. As a user, I want all currency displays throughout ARSIPKU (fuel KPI cards, service & fuel history cards, dashboard & vehicle charts, QR mobile cards) formatted as `Rp. 100.000` with a dot thousand separator, so that financial numbers are effortless to scan.
4. As a user, I want currency inputs (BBM total payment, BBM price per liter, edit fuel dialog, service cost, service breakdown items) to automatically show a `Rp.` prefix and dot thousand separators while typing, while still sending plain integer numbers to the API and database.
5. As a user, I want odometer KM and target KM inputs to automatically format dot thousand separators while typing (e.g. `45.400`), while saving plain integer numbers to the database.
6. As a user who often logs fuel purchases after the trip, I want the refueling Date field visible directly on the main fuel entry form rather than tucked inside optional details, so that I never forget to adjust the date.
7. As a user whose family primarily uses Pertalite, I want `Pertalite` selected by default whenever the fuel entry form loads, so that common refills take even fewer taps.
8. As a motorcycle owner, I want vehicle assets to distinguish between **Motor** and **Mobil** (with smart automatic detection for existing vehicles named Vario, Beat, NMAX, PCX, Scoopy, Supra, Mio, Vespa, etc.), so that quick-amount buttons match my vehicle type.
9. As a motorcycle owner, I want quick-amount buttons capped at Rp. 50.000 (`10rb`, `15rb`, `20rb`, `25rb`, `30rb`, `40rb`, `50rb`), whereas cars show `50rb` to `300rb`, while still allowing manual typing of any nominal.
10. As a driver revisiting the same gas stations, I want ARSIPKU to remember SPBU station names I have entered previously (plus seed from historical logs) and present them in a searchable TomSelect-style combobox, so that I never have to retype familiar stations.
11. As a driver visiting a new SPBU, I want typing an unlisted station name in the SPBU combobox to show a `+ Tambah "<nama>"` option that saves it immediately into the saved station list.
12. As a user choosing fuel types, I want a searchable TomSelect-style fuel combobox alongside the quick chips that allows creating a new fuel type with its price per liter (same full detail fields as the fuel price manager) when the typed fuel does not exist yet.
13. As a user creating or editing a document, I want **Kategori Bantex**, **Pemilik Anggota**, and **Aset Terkait** to use the same TomSelect-style searchable combobox, showing `+ Tambah baru` (respecting Admin permissions for Categories and Family Members) that opens a detail creation dialog matching each original menu's required fields (e.g. relationship for Members, asset type/vehicle category/plate or address for Assets, name for Category).
14. As a user on Light or Dark Mode using mobile or desktop, I want the searchable combobox and edit/create dialogs to adapt seamlessly with `>= 44px` touch targets and zero broken contrast.

## Implementation Decisions

- **Vehicle Category Classification**: Extend the asset model with an optional `vehicleCategory` field supporting `"motorcycle" | "car" | null` across asset creation and update APIs and asset forms. Provide a deterministic classifier helper that honors explicit `vehicleCategory` first and falls back to keyword matching on the asset name/brandModel for existing motorcycle records (`vario`, `beat`, `nmax`, `pcx`, `scoopy`, `supra`, `mio`, `vespa`, `aerox`, `lexi`, `fazzio`, `genio`, `revo`, `satria`, `klx`, `crf`, `cb150`, `cbr`, `r15`, `vixion`, `ninja`, `motor`), defaulting otherwise to `"car"`. Expose separate quick-amount preset constants (`10rb`–`50rb` for motorcycles; `50rb`–`300rb` for cars).
- **Saved SPBU Stations Persistence & API**: Add a `fuelStations: string[]` array to the family database state, backfilled idempotently during normalization from distinct non-generic (`!== "SPBU"`) station names already in vehicle fuel logs (case-insensitive deduplication). Add an authenticated REST endpoint to list and append station names, and automatically save newly used station names whenever a fuel log is created or updated. Expose `fuelStations` and `asset.vehicleCategory` cleanly to both vehicle detail and mobile QR quick-log flows.
- **Fuel Log Edit API (`PATCH`)**: Update the fuel log `PATCH` endpoint validation and handler so `stationName` is optional (defaulting to `"SPBU"` when empty), support updating `pricePerLiter` snapshot and auto-computing missing `liters` when `totalCost`/`pricePerLiter` change, update `fuelStations` if a custom station name is supplied, and return enriched `fuelLog` plus updated `fuelAnalytics`.
- **Centralized Accounting & Numeric Input Formatting**: Create pure formatting/parsing utilities (`formatRupiah` producing `"Rp. X.XXX"`, `formatNumberDots` producing `"X.XXX"`, and `parseFormattedInt` extracting digits to raw integers) alongside shadcn-styled `CurrencyInput` (`Rp.` prefix badge + live dot formatting) and `FormattedNumberInput` (live dot formatting) using `inputMode="numeric"`. Replace all money & odometer display/input strings across vehicle logbook, fuel analytics, service forms, dashboard charts/summary, QR view, and share/asset views, ensuring all JSON payloads submitted to APIs remain unformatted numeric values.
- **Fuel Form Default & Date Placement**: Default `fuelType` state to `"Pertalite"` in the quick fuel form and render the refueling Date picker directly inside the main fuel entry card right alongside the primary inputs while keeping Odometer, SPBU combobox, manual liter override, Full Tank, and receipt/AI scan neatly organized.
- **Reusable Native shadcn `CreatableCombobox` (TomSelect-Style)**: Build an accessible searchable combobox component built on shadcn `Popover`, `Command`, and `Button` primitives supporting live filtering, check-mark indicator, empty state, and a `+ Tambah "<query>"` creatable trigger whenever no exact case-insensitive match exists. Wire it to:
  - **SPBU** (instant create & save via stations API) & **Jenis BBM** (opens add-fuel-preset modal prefilled with searched name + CurrencyInput price/L) inside the quick/edit fuel forms.
  - **Kategori Bantex** (Admin creates category via categories API), **Pemilik Anggota** (Admin opens member detail dialog with fullName + relationship + optional birthDate/email), and **Aset Terkait** (opens asset detail dialog with Asset Type, Vehicle Category if vehicle, Name, Plate/Address) inside the Document create/edit modal.
- **Edit Fuel History Modal**: Add a reusable `EditFuelLogDialog` component triggered from an **Edit** button on every fuel history item in both the vehicle detail BBM tab and the mobile QR History tab, refreshing fuel logs, summary, and analytics immediately after saving.

## Testing Decisions

- **Behavior-First Testing**: Tests assert data mutations, permission guards, numeric accuracy, and saved collections through API routes and pure helpers rather than CSS classes or DOM styling details.
- **Testing Seams**:
  1. **Fuel Edit (`PATCH`), Saved Stations & Vehicle Category API Seam**: integration tests verifying authenticated `PATCH /api/assets/[id]/fuel/[logId]` updates logs, resets blank station to `"SPBU"`, recalculates liters & `fuelAnalytics`, preserves `pricePerLiter` snapshots, records newly added SPBU names in `GET/POST /api/vehicles/fuel-stations`, and persists `vehicleCategory` on asset creation/update.
  2. **Pure Formatting & Motorcycle Classification Seam**: unit tests verifying `formatRupiah(150000) === "Rp. 150.000"`, `formatNumberDots(45400) === "45.400"`, `parseFormattedInt("Rp. 150.000") === 150000`, motorcycle detection (`"Honda Vario 160"` -> motorcycle quick amounts max `50000`; `"Toyota Avanza"` -> car amounts up to `300000`), and saved station deduplication.
  3. **Full Regression & Build Gate**: verify `tsc --noEmit`, complete Vitest suite, and `next build` pass with zero errors.
- **Prior Art**: Follows existing Vitest integration test suites using isolated temporary data directories and cookie-authenticated requests.

## Out of Scope

- Installing external vanilla JS `tom-select` library and its standalone CSS overrides (implemented natively in React + shadcn `Command`/`Popover` for React 19 and OKLCH Light/Dark compatibility).
- Adding inline edit modal for vehicle service logs (separate from fuel refill history).

## Further Notes

- Check that all numeric inputs (`CurrencyInput`, `FormattedNumberInput`) preserve smooth caret/typing UX when typing or deleting digits on mobile and desktop browsers.
