# Tampilan Mobile Native-Style (Menu Grid & Bottom Taskbar Responsif) — Spesifikasi

Status: resolved

## Problem Statement

Meskipun ARSIPKU sudah responsif secara dasar, pengalaman di layar handphone saat ini masih terasa seperti halaman desktop yang diperkecil:
- Saat pertama kali membuka aplikasi di HP, pengguna tidak langsung disambut layar beranda bergaya *app launcher* (kotak-kotak menu ikon seperti aplikasi Gojek) untuk memilih fitur secara instan.
- Taskbar bawah saat ini masih datar dan belum memiliki tombol tengah menonjol (`+ Tambah`) maupun laci **Lainnya** untuk mengakses menu sekunder dan tombol keluar.
- Header atas di halaman sub-menu pada layar sempit terasa penuh karena judul bersaing dengan tombol aksi ganda.

Sementara itu, pengguna menginginkan tampilan yang **responsif otomatis** mengikuti ukuran layar: jika jendela browser dibesarkan ke ukuran desktop, langsung menampilkan sidebar kiri dan dashboard desktop; jika dikecilkan ke ukuran mobile, langsung berubah ke tampilan mobile native-style dengan menu kotak-kotak dan taskbar bawah.

## Solution

Menyempurnakan tata letak responsif ARSIPKU pada breakpoint `768px`:
- **Mode Desktop (`>= 768px`)**: Mempertahankan sidebar kiri penuh, header desktop, dan Dashboard desktop yang lega tanpa perubahan alur kerja.
- **Mode Mobile (`< 768px`)**: Berubah otomatis menjadi pengalaman ala aplikasi mobile native:
  1. **Top App Bar Adaptif**: Di Beranda tampil header berwarna *Bantex Navy* dengan sapaan anggota keluarga dan kotak pencarian cepat dokumen; di halaman sub-menu tampil tombol **Kembali (`←`)** di kiri dan judul halaman yang bersih.
  2. **Kotak-Kotak Menu 4 Kolom di Beranda Mobile**: Menampilkan grid ikon 4 kolom dalam kotak membulat rapi untuk semua menu (`Dokumen`, `Scan Baru`, `Darurat`, `Aset`, `Keluarga`, `Kategori`, `Berbagi`, serta `Brankas` dan `Pengaturan` khusus Admin) memakai palet warna hangat ARSIPKU.
  3. **Taskbar Bawah 5 Slot dengan Tombol Tengah Menonjol**: `Beranda | Dokumen | + Tambah | Aset | Lainnya`, di mana tombol tengah `+ Tambah` langsung membuka form scan/unggah dokumen, dan tombol `Lainnya` membuka **Bottom Sheet** dari bawah layar berisi menu sekunder serta tombol **Keluar**.
  4. **Peringatan Mendesak & Carousel 8 Kategori Bantex**: Di bawah kotak-kotak menu tampil kartu dokumen jatuh tempo & jadwal servis/ganti oli kendaraan, diikuti deretan kartu 8 Kategori Bantex yang dapat digeser secara horizontal (*swipeable*).

## User Stories

1. Sebagai Pengguna Desktop maupun HP, saya ingin tampilan aplikasi otomatis beralih antara mode Desktop (sidebar kiri) dan mode Mobile (menu kotak-kotak + taskbar bawah) saat ukuran layar dibesarkan atau dikecilkan, sehingga nyaman dipakai di perangkat apa saja.
2. Sebagai Pengguna Mobile, saya ingin saat membuka Beranda langsung melihat header *Bantex Navy* dengan sapaan nama saya, ringkasan angka arsip nyata, dan kotak pencarian cepat dokumen, sehingga saya bisa langsung mengetik nama dokumen tanpa pindah halaman terlebih dahulu.
3. Sebagai Pengguna Mobile yang mengetik kata kunci di kotak pencarian cepat Beranda dan menekannya, saya ingin langsung diarahkan ke halaman Bantex Dokumen dengan daftar yang sudah terfilter sesuai kata kunci tersebut.
4. Sebagai Pengguna Mobile, saya ingin melihat kotak-kotak menu dalam grid 4 kolom di layar Beranda untuk memilih fitur (`Dokumen`, `Scan Baru`, `Darurat`, `Aset`, `Keluarga`, `Kategori`, `Berbagi`, serta `Brankas` dan `Pengaturan` bagi Admin), sehingga navigasi terasa cepat seperti aplikasi Gojek.
5. Sebagai Anggota Keluarga biasa (`member`), saya ingin kotak menu dan laci `Lainnya` hanya menampilkan menu yang sesuai hak akses saya tanpa menampilkan `Brankas` atau `Pengaturan`, sehingga antarmuka tetap jujur dan bersih.
6. Sebagai Pengguna Mobile, saya ingin taskbar bawah (Bottom Navigation Bar) selalu menempel rapi di bawah layar menggantikan sidebar kiri dengan 5 slot (`Beranda`, `Dokumen`, tombol tengah menonjol `+ Tambah`, `Aset`, dan `Lainnya`).
7. Sebagai Pengguna Mobile, saya ingin tombol tengah `+ Tambah` di taskbar bawah mudah dijangkau ibu jari dari halaman mana pun untuk langsung membuka modal tambah/scan dokumen.
8. Sebagai Pengguna Mobile, saya ingin mengetuk tombol `Lainnya` di taskbar bawah untuk membuka *Bottom Sheet* dari bawah layar yang berisi pintasan ke *Dokumen Darurat*, *Anggota Keluarga*, *Kategori Bantex*, *Paket Berkas*, *Brankas PIN* (Admin), *Pengaturan & Backup* (Admin), dan tombol *Keluar*.
9. Sebagai Pengguna Mobile, saya ingin dapat menutup *Bottom Sheet* `Lainnya` dengan mengetuk area latar gelap, menekan tombol tutup, atau menekan tombol `Escape` pada keyboard.
10. Sebagai Pengguna Mobile yang sedang membuka halaman sub-menu (seperti Bantex Dokumen, Aset, Keluarga, atau Brankas), saya ingin melihat Top App Bar yang bersih dengan tombol Kembali (`←`) dan judul halaman, tanpa tombol yang menumpuk di bagian atas.
11. Sebagai Pengguna Mobile yang menggulir layar Beranda di bawah kotak-kotak menu, saya ingin melihat kartu Peringatan Mendesak (dokumen lewat/akan jatuh tempo dan jadwal servis/ganti oli kendaraan) agar hal penting langsung terlihat.
12. Sebagai Pengguna Mobile, saya ingin melihat deretan kartu 8 Kategori Bantex yang dapat digeser ke samping (*horizontal swipe*) di Beranda Mobile agar langsung bisa masuk ke map kategori tertentu dengan sekali ketuk.
13. Sebagai Pengguna Mobile, saya ingin seluruh tombol, kotak menu, dan slot taskbar memiliki ukuran target sentuh minimal 44px dan tidak pernah menimbulkan geser layar ke samping (*horizontal overflow*).

## Implementation Decisions

- **Konfigurasi Navigasi Terpusat (`navigation config`)**:
  - Memusatkan definisi item navigasi dalam satu modul konfigurasi terparameterisasi oleh peran (`admin` atau `member`) untuk empat permukaan UI: Sidebar Desktop, Grid 4 Kolom Beranda Mobile, 5 Slot Bottom Taskbar Mobile, serta daftar menu di *Bottom Sheet* `Lainnya`.
  - Memastikan setiap item navigasi merujuk ke rute aplikasi yang benar-benar ada dan menyaring rute khusus Admin (`Brankas`, `Pengaturan`) untuk peran `member`.
  - Menyediakan fungsi pembuat URL pencarian cepat yang meneruskan parameter query `q` ke halaman Bantex Dokumen.
- **Arsitektur Shell Responsif Lintas Breakpoint**:
  - Mempertahankan Sidebar kiri dan header Desktop penuh pada `>= 768px` (`md:`), sementara pada `< 768px` sidebar disembunyikan dan digantikan oleh Top App Bar adaptif serta Bottom Navigation Bar tetap di bawah layar dengan `padding-bottom` yang aman agar konten tidak tertutup taskbar.
  - Top App Bar mobile menampilkan header khusus *Bantex Navy* saat berada di rute Beranda (`/`) dan menampilkan tombol Kembali (`←`) + judul halaman pada seluruh rute sub-halaman.
  - Komponen *Bottom Sheet* `Lainnya` merender overlay aksesibel (`role="dialog"`, `aria-modal="true"`) yang dapat ditutup via klik backdrop maupun tombol `Escape`, serta mengeksekusi proses logout (termasuk pembersihan cache offline darurat).
- **Beranda Mobile Ala Launcher vs Beranda Desktop**:
  - Halaman Beranda membaca data ringkasan nyata yang sama (dokumen, kategori, aset, dan peringatan servis kendaraan), lalu merender dua komposisi terpisah menggunakan utilitas responsif CSS sehingga perpindahan saat resize browser terjadi seketika tanpa reload halaman.
  - **Komposisi Mobile (`< 768px`)**: Header sapaan *Bantex Navy* + form pencarian cepat, strip ringkasan 3 metrik nyata, Grid 4 kolom kotak menu ikon custom bertema arsip hangat (tanpa warna hijau Gojek agar tetap setia pada identitas visual *Warm Archival Binder* di `DESIGN.md`), kartu peringatan mendesak (jatuh tempo dokumen & servis kendaraan), serta carousel horizontal 8 Kategori Bantex dengan *scroll-snap*.
  - **Komposisi Desktop (`>= 768px`)**: Tetap menampilkan kartu ringkasan luas, daftar jatuh tempo 2 kolom, jadwal servis kendaraan, dan grid kategori 4 kolom.
- **Sinkronisasi Query Pencarian di Bantex Dokumen**:
  - Memperbarui inisialisasi pencarian di halaman Bantex Dokumen agar membaca parameter URL `q` sehingga pencarian cepat dari Beranda Mobile langsung memfilter daftar dokumen begitu halaman terbuka.
- **Kepatuhan Antislop & Aksesibilitas**:
  - Seluruh teks UI bebas karakter em dash (`—`), rasio kontras memenuhi WCAG AA (>= 4.5:1), seluruh kontrol interaktif memiliki target sentuh `>= 44px` dan indikator fokus jelas, serta nol *horizontal overflow* di viewport sempit.

## Testing Decisions

- **Prinsip Pengujian**: Memverifikasi perilaku navigasi berbasis peran, pemetaan rute, dan sinkronisasi pencarian melalui unit/boundary tests serta memverifikasi build & static checks di seluruh aplikasi.
- **Testing Seams**:
  1. **Navigation Config Seam (Vitest)**: Menguji fungsi penghasil menu Desktop, Grid 4 Kolom Mobile, Bottom Taskbar, dan `Lainnya` Bottom Sheet untuk peran `admin` vs `member`, memverifikasi rute valid, serta memverifikasi pembentukan URL pencarian cepat.
  2. **Delivery Gate Verification**: Menjalankan `tsc --noEmit`, seluruh suite Vitest, pemindaian nol em dash/`console.log` di `src/`, dan `next build` bersih.

## Out of Scope

- Pembuatan aplikasi mobile native terpisah (React Native / Flutter).
- Penggantian palet warna brand ARSIPKU menjadi warna hijau Gojek.
- Gestur kustom *pull-to-refresh* atau animasi transisi halaman kompleks yang melanggar batas `MOTION 1`.

## Further Notes

- Spesifikasi ini siap langsung diimplementasikan di branch `feat/arsipku-mvp` melalui `/implement-spec`.
