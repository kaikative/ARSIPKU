# QR Code Stiker Kendaraan & Catat Cepat — Spesifikasi

Status: resolved

## Problem Statement

Meskipun riwayat servis, pergantian sparepart, ganti oli, dan isi bensin sudah tersedia di halaman detail kendaraan ARSIPKU, pencatatan di lapangan (saat di SPBU, tukang ganti oli, atau bengkel) masih terasa kurang praktis jika harus:
- Membuka aplikasi, memilih menu aset, memilih kendaraan yang tepat, lalu berpindah tab sebelum bisa mencatat.
- Mengisi formulir servis multi-item yang terlalu rinci ketika pengguna hanya ingin mencatat cepat *"Ganti Oli Rp 450.000 di KM 45.000"*.
- Menghitung manual angka target KM dan tanggal servis berikutnya setiap kali selesai ganti oli.

Selain itu, pemilik kendaraan ingin menempelkan stiker QR Code fisik di kendaraan (misal di *sun visor* mobil, laci dashboard, atau bawah jok motor) agar anggota keluarga cukup mengarahkan kamera HP untuk langsung melacak dan mencatat riwayat kendaraan tersebut—tetapi tetap aman bila stiker tersebut dilihat atau di-scan oleh orang luar.

## Solution

Menyediakan **Kartu Stiker QR Kendaraan** yang unik untuk setiap aset Kendaraan, terhubung ke halaman **Catat Cepat** khusus yang dirancang untuk penggunaan satu tangan di handphone:

1. **Scan QR Aman Berbasis Login Keluarga**: Setiap aset kendaraan otomatis memiliki `qrToken` acak yang terpisah dari ID internal. Saat anggota keluarga yang sudah login men-scan stiker QR di HP, halaman Catat Cepat kendaraan tersebut langsung terbuka dalam 1 detik. Jika perangkat belum login (termasuk orang luar/mekanik), sistem langsung mengarahkan ke halaman login tanpa membocorkan informasi kendaraan, dan setelah login otomatis kembali ke kendaraan yang di-scan.
2. **Halaman Catat Cepat dengan 4 Preset 1-Klik**: Menampilkan identitas kendaraan, odometer terakhir, jadwal servis terdekat, dan 4 tombol preset (*Ganti Oli*, *Isi Bensin*, *Perbaikan / Sparepart*, *Servis Berkala*) di atas form ringkas.
3. **Form Mode Cepat + Chip Pintar Jadwal Berikutnya**: Formulir servis dibuat super ringkas sebagai bawaan (Total Biaya, Odometer KM, Tempat/Bengkel, Catatan singkat, dan opsional Foto Nota), sedangkan rincian baris multi-item disembunyikan di balik tombol opsional. Tersedia 3 chip 1-klik untuk menghitung otomatis jadwal berikutnya (*+2.000 km / 2 bln*, *+5.000 km / 6 bln*, *+10.000 km / 6 bln*) dari KM dan tanggal saat ini.
4. **Kartu Stiker Siap Cetak & Reset QR (Admin)**: Di halaman detail kendaraan tersedia Kartu Stiker berisi QR Code, nama kendaraan, dan plat nomor yang bisa diunduh sebagai gambar PNG atau langsung dicetak, serta tombol **Reset QR Code** khusus Admin jika stiker hilang atau kendaraan dijual.

## User Stories

1. Sebagai Pengguna, saya ingin setiap aset bertipe Kendaraan otomatis memiliki kode QR unik begitu didaftarkan (termasuk kendaraan yang sudah ada sebelumnya), sehingga saya tidak perlu membuat tautan manual.
2. Sebagai Pengguna, saya ingin aset bertipe Properti tidak dibuatkan stiker QR kendaraan maupun tombol Catat Cepat kendaraan, sehingga antarmuka properti tetap ringkas dan relevan.
3. Sebagai Anggota Keluarga yang sudah login di HP/PWA, saya ingin saat men-scan stiker QR kendaraan langsung masuk ke halaman Catat Cepat untuk kendaraan tersebut dalam satu langkah, sehingga pencatatan bisa langsung dilakukan di lokasi.
4. Sebagai Pengguna yang belum login (atau orang luar yang mencoba scan QR), saya ingin diarahkan ke halaman login tanpa melihat nama kendaraan, plat nomor, maupun riwayat servis, sehingga privasi keluarga tetap terlindungi sepenuhnya.
5. Sebagai Anggota Keluarga yang baru login setelah men-scan stiker QR, saya ingin otomatis diarahkan kembali ke halaman Catat Cepat kendaraan yang tadi di-scan, sehingga tidak perlu mengulang scan QR.
6. Sebagai Pengguna di halaman Catat Cepat, saya ingin melihat ringkasan cepat nama kendaraan, nomor polisi, odometer terakhir, dan status jadwal oli/servis terdekat sebelum mengisi catatan baru, sehingga saya langsung tahu kondisi terakhir kendaraan.
7. Sebagai Pengguna di halaman Catat Cepat, saya ingin memilih salah satu dari 4 preset 1-klik (*Ganti Oli*, *Isi Bensin*, *Perbaikan / Sparepart*, *Servis Berkala*), sehingga jenis form dan kategori otomatis terpasang tanpa banyak memilih dropdown.
8. Sebagai Pengguna yang mencatat ganti oli atau perbaikan, saya ingin menggunakan Mode Cepat (hanya mengisi Total Biaya, Odometer KM, Bengkel, Catatan singkat, dan opsional Foto Nota), sehingga pencatatan selesai dalam hitungan detik.
9. Sebagai Pengguna yang sewaktu-waktu butuh rincian nota lengkap, saya ingin bisa membuka opsi *"+ Tambah rincian per item"* yang tersembunyi secara default, sehingga form tetap sederhana tetapi tetap mendukung banyak item sparepart bila dibutuhkan.
10. Sebagai Pengguna yang juga mencatat dari halaman detail lengkap Kendaraan, saya ingin formulir servis di halaman detail juga memakai Mode Cepat dan tombol rincian opsional yang konsisten, sehingga pengalaman mencatat seragam di mana saja.
11. Sebagai Pengguna yang mencatat Ganti Oli atau Servis Berkala, saya ingin menekan 1-klik chip pintar jadwal berikutnya (*+2.000 km / 2 bln*, *+5.000 km / 6 bln*, atau *+10.000 km / 6 bln*), sehingga Target KM dan Tanggal Servis Berikutnya terisi otomatis dari KM dan tanggal input saat ini.
12. Sebagai Pengguna, saya ingin angka Target KM dan Tanggal Servis Berikutnya yang diisi oleh chip pintar tetap dapat diedit secara manual sebelum disimpan, sehingga tetap fleksibel mengikuti anjuran mekanik.
13. Sebagai Pengguna di halaman Catat Cepat, saya ingin dapat menyimpan catatan secara langsung dan mendapat konfirmasi sukses lengkap dengan pembaruan odometer terbaru serta tombol pintasan ke halaman detail lengkap kendaraan, sehingga alur pencatatan terasa tuntas.
14. Sebagai Pengguna di halaman Catat Cepat, saya ingin tetap memiliki tombol opsional "Scan Nota / Struk AI" untuk mengisi draf form dari foto struk, dengan fallback manual jika AI gagal.
15. Sebagai Anggota Keluarga, saya ingin membuka Kartu Stiker QR di halaman detail Kendaraan yang menampilkan QR Code, nama kendaraan, dan plat nomor, serta mengunduhnya sebagai file gambar PNG atau langsung mencetaknya lewat browser, sehingga stiker siap ditempel di kendaraan.
16. Sebagai Admin Keluarga, saya ingin memiliki tombol "Reset QR Code" pada Kartu Stiker QR kendaraan untuk mengganti token QR lama dengan yang baru, sehingga stiker lama otomatis tidak berlaku lagi bila hilang atau kendaraan dijual.
17. Sebagai Anggota Keluarga biasa (`member`), saya ingin diblokir ketika mencoba me-reset QR Code kendaraan, sehingga hanya Admin Keluarga yang memegang kendali keamanan stiker fisik.

## Implementation Decisions

- **Perluasan Model Data & Migrasi SQL**:
  - Menambahkan atribut unik opsional `qr_token` pada entitas aset (`assets`): otomatis terisi string acak unik untuk setiap aset bertipe `vehicle` (termasuk pengisian mundur/*backfill* untuk kendaraan yang sudah ada), dan bernilai kosong (`null`) untuk aset bertipe `property`.
  - Migrasi SQL Supabase menambahkan kolom `qr_token` berindeks unik pada tabel `assets` serta aturan agar hanya `admin` yang dapat merotasi/me-reset `qr_token`.
- **Otentikasi Scan QR & Pengalihan Aman**:
  - Endpoint resolusi QR menerima token QR dan wajib memeriksa sesi keluarga yang valid; permintaan tanpa sesi mengembalikan status `401` tanpa menyertakan nama kendaraan, plat nomor, ataupun riwayat.
  - Halaman Catat Cepat pada sisi klien memeriksa status autentikasi; jika belum login, mengarahkan ke halaman login dengan parameter tujuan relatif tervalidasi (hanya menerima path internal yang diawali satu garis miring agar aman dari *open redirect*). Halaman login setelah berhasil masuk mengarahkan pengguna kembali ke path tersebut.
  - Endpoint Reset QR khusus `admin` menghasilkan token acak baru sehingga token lama langsung mengembalikan `404`.
- **Penyederhanaan Form Servis & Chip Pintar Jadwal Berikutnya**:
  - Menyediakan fungsi utilitas kalkulasi jadwal berikutnya yang menerima tanggal dasar, odometer saat ini (opsional), dan preset interval (`2000km_2m`, `5000km_6m`, `10000km_6m`), mengembalikan pasangan `nextServiceDate` dan `nextServiceKm` yang akurat secara kalender.
  - Baik di halaman Catat Cepat maupun di tab Servis halaman detail Kendaraan, form servis tampil dalam **Mode Cepat** (Tanggal, Total Biaya, Odometer KM, Bengkel, Catatan ringkas, opsional Foto Nota, dan 3 chip pintar jadwal berikutnya), sementara tabel baris rincian multi-item (`items`) disembunyikan di balik tombol toggle opsional. Jika pengguna tidak mengisi rincian baris item, catatan tetap sah tersimpan dengan ringkasan catatan dan `totalCost`.
- **Generator Kartu Stiker QR Siap Cetak**:
  - Menggunakan pustaka pembangkit QR Code standar (`qrcode`) untuk merender QR Code berkontras tinggi secara lokal tanpa mengirim data ke layanan QR eksternal.
  - Komponen Kartu Stiker menampilkan QR Code (mengarah ke URL lengkap `/q/<qrToken>`), nama kendaraan, nomor polisi, dan label panduan singkat, dilengkapi tombol **Unduh PNG** (menggabungkan kartu stiker pada canvas agar nama & plat ikut tercetak di gambar unduhan), **Cetak Stiker** (`window.print()` dengan area cetak terfokus), serta tombol **Reset QR Code** khusus Admin.

## Testing Decisions

- **Prinsip Pengujian**: Memverifikasi perilaku eksternal yang dapat diamati melalui **Primary Seam — Batas Aplikasi (HTTP Route Handlers & Datastore/RLS)** dengan Vitest dan direktori data terisolasi per tes, tanpa menguji detail internal komponen React.
- **Skenario yang Diuji**:
  1. Pembuatan aset Kendaraan otomatis menghasilkan `qrToken` unik, sedangkan aset Properti tidak memiliki `qrToken`, dan kendaraan lama tanpa `qrToken` otomatis mendapatkannya saat migrasi/baca datastore.
  2. Endpoint resolusi QR menolak permintaan anonim (`401` tanpa membocorkan data kendaraan), mengembalikan `404` untuk token tidak dikenal, dan mengembalikan data kendaraan + odometer terakhir + alert aktif (`200`) untuk anggota keluarga terautentikasi.
  3. Fungsi kalkulasi chip pintar jadwal berikutnya menghitung tepat `nextServiceDate` dan `nextServiceKm` untuk 3 preset (`+2.000 km / 2 bln`, `+5.000 km / 6 bln`, `+10.000 km / 6 bln`) termasuk saat odometer belum diisi.
  4. Pencatatan servis Mode Cepat (tanpa baris multi-item, cukup biaya + catatan + bengkel) serta pencatatan BBM cepat berhasil disimpan melalui endpoint API kendaraan.
  5. Endpoint Reset QR menolak peran `member` (`403`), mengizinkan `admin` (`200`), mengganti `qrToken` dengan nilai baru, dan memastikan token lama langsung gagal (`404`).

## Out of Scope

- Halaman kartu kontak pemilik yang dapat dibuka secara publik tanpa login saat QR di-scan.
- Mode bypass login menggunakan PIN khusus stiker QR untuk sopir atau mekanik luar.
- Penulisan tag NFC atau integrasi SDK printer label termal Bluetooth pihak ketiga.

## Further Notes

- Fitur ini melengkapi logbook kendaraan pada branch `feat/arsipku-mvp` dan siap langsung diimplementasikan dengan `/implement-spec` atau dipecah tiketnya dengan `/to-tickets`.
