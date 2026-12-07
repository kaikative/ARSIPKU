# DESIGN.md — ARSIPKU ("Bantex Digital Keluarga")

## Identity & Character
ARSIPKU adalah arsip dokumen rumah tangga Indonesia yang terasa seperti **map Bantex rapi dan terpercaya di ruang kerja keluarga**: hangat, teratur, cepat dibaca saat genting di bank/kelurahan/bengkel, dan tegas memisahkan dokumen umum vs dokumen Brankas.

## Dials
- **ENERGY**: 2 (Balanced — tenang, hangat, informatif, tidak berisik)
- **RHYTHM**: 2 (Moderate — campuran daftar ringkas, tabel/split-view di desktop, dan kartu cepat di mobile)
- **MOTION**: 1 (Subtle — hanya transisi fokus, buka/tutup modal, dan umpan balik interaksi singkat; non-esensial berhenti saat `prefers-reduced-motion: reduce`)

## Color Palette (WCAG AA Checked >= 4.5:1)
- **Canvas / Background**: `#FAF8F5` (Warm Archival Parchment — nuansa kertas dokumen hangat, tidak menyilaukan; R-31)
- **Surface / Card**: `#FFFFFF` (Crisp White — kontras jelas di atas parchment; R-31)
- **Surface Muted / Sidebar**: `#F2EFE9` (Linen Folder — membedakan navigasi dari area kerja dokumen; R-31)
- **Primary Brand**: `#1E3A5F` (Bantex Navy — berwibawa dan profesional untuk tombol utama dan status aktif; rasio terhadap `#FFFFFF` > 11:1; R-31)
- **Accent**: `#B45309` (Amber Brass — penanda label jatuh tempo mendekat dan indikator Brankas; teks putih di atas `#B45309` > 5:1, atau teks `#92400E` di atas `#FEF3C7`; R-31)
- **Danger / Overdue**: `#B91C1C` (Archival Stamp Red — dokumen lewat jatuh tempo dan aksi hapus Admin; R-31)
- **Text Primary**: `#1F2937` (Deep Ink — rasio > 13:1 di atas `#FAF8F5` dan `#FFFFFF`; R-31)
- **Text Secondary**: `#4B5563` (Slate Ink — rasio > 6.8:1 di atas `#FAF8F5` dan `#FFFFFF`; R-31)
- **Border**: `#E5E0D8` (Warm Divider — batas halus antar berkas tanpa garis kasar; R-31)

## Typography
- **UI & Headings**: `Plus Jakarta Sans` (karakter ramah, modern, mudah dibaca di layar HP kecil maupun tabel desktop; R-31)
- **Document Codes / NIK / NOP / Plat**: `IBM Plex Mono` (dipakai khusus untuk nomor dokumen, tanggal jatuh tempo, dan lokasi fisik agar angka KTP/SHM/STNK mudah diverifikasi mata tanpa salah baca; R-31)

## Border Radius & Elevation
- **Radius**: `8px` untuk tombol dan input, `12px` untuk kartu dan panel pratinjau, `6px` untuk tag/status (menyerupai tab pembatas Bantex, tidak pill-shaped di semua elemen; R-11/R-31).
- **Shadow**: Tanpa bayangan berlebihan; hanya batas tipis `#E5E0D8` dan bayangan halus `0 1px 2px rgba(31,41,55,0.06)` untuk elevasi modal/split-view (R-12/R-31).

## Iconography & Copywriting Rules
- Ikon SVG custom bergaris tegas bertema arsip fisik (map Bantex, kunci Brankas, kalender jatuh tempo, kamera scan, perisai darurat) — tanpa ikon sparkle/robot AI (R-04/R-31).
- **Bahasa**: Bahasa Indonesia yang lugas, hangat, dan bebas karakter em dash (`—`) di seluruh UI copy (R-02).
