# Perbaikan Bantex Dokumen: Edit Metadata, Hapus Lampiran & PDF Viewer Interaktif — Spesifikasi

Status: resolved

## Problem Statement

Pada halaman **Bantex Dokumen**, pengguna saat ini menemui tiga kendala operasional utama saat mengelola arsip keluarga:
- **Dokumen tidak bisa diedit dari UI**: Jika ada salah ketik judul, nomor dokumen, lokasi fisik Bantex, atau ingin memperbarui tanggal jatuh tempo/tag, pengguna tidak memiliki tombol maupun formulir edit pada panel detail dokumen.
- **Lampiran tidak bisa dihapus dari UI**: Ketika pengguna salah mengunggah halaman PDF atau foto buram ke dalam sebuah dokumen multi-lampiran, belum ada tombol hapus per lampiran pada kartu halaman.
- **Pratinjau PDF tidak tampil mulus (khususnya di HP)**: Pratinjau PDF masih memakai elemen `<iframe>` standar browser yang sering gagal merender PDF di browser mobile atau langsung memicu unduhan tanpa menampilkan isi halaman.

## Solution

Memperbarui halaman **Bantex Dokumen** dengan tiga peningkatan terfokus:

1. **Modal Edit Dokumen Lengkap**: Tombol **Edit Dokumen** pada panel detail membuka formulir edit terisi penuh seluruh metadata dokumen (judul, nomor dokumen, kategori Bantex, pemilik, aset terkait, lokasi fisik, tanggal terbit, tanggal jatuh tempo, siklus perpanjangan, tag, catatan, tingkat visibilitas, Brankas PIN, dan Darurat Offline).
2. **Hapus Lampiran per Halaman dengan Konfirmasi**: Setiap kartu halaman lampiran memiliki tombol **Hapus** disertai dialog konfirmasi sebelum menghapus. Baik **Admin Keluarga** maupun **pemilik dokumen** (untuk dokumen non-Brankas miliknya) diizinkan menghapus lampiran, sementara penghapusan permanen seluruh entri dokumen tetap khusus Admin.
3. **PDF Viewer Interaktif Bawaan (PDF.js Canvas)**: Menggantikan `<iframe>` biasa dengan komponen PDF Viewer berbasis canvas PDF.js yang merender halaman PDF secara langsung di Desktop maupun Handphone—lengkap dengan navigasi halaman (*Sebelumnya / Berikutnya* dan nomor halaman), kontrol *Zoom*, mode *Layar Penuh*, serta tombol cadangan *Buka di Tab Baru*. Komponen ini juga dipakai ulang untuk pratinjau hasil **Watermark Dinamis**.

## User Stories

1. Sebagai Admin Keluarga atau Pemilik Dokumen, saya ingin melihat tombol "Edit Dokumen" di panel detail dokumen agar dapat mengubah seluruh metadata dokumen yang sudah tersimpan.
2. Sebagai Pengguna yang membuka Modal Edit Dokumen, saya ingin seluruh kolom formulir sudah terisi otomatis dengan nilai terbaru dari dokumen yang dipilih, sehingga saya cukup mengubah bagian yang perlu diperbaiki.
3. Sebagai Pengguna, saya ingin perubahan pada Modal Edit Dokumen langsung memperbarui daftar dokumen di sisi kiri maupun detail di sisi kanan begitu disimpan.
4. Sebagai Anggota Keluarga biasa (`member`), saya ingin hanya bisa mengedit dokumen milik saya sendiri (non-Brankas) dan tidak melihat tombol Edit pada dokumen milik anggota lain.
5. Sebagai Admin Keluarga atau Pemilik Dokumen (untuk dokumen non-Brankas miliknya), saya ingin dapat menekan tombol "Hapus" pada salah satu kartu halaman lampiran agar bisa membuang foto buram atau halaman yang salah unggah.
6. Sebagai Pengguna, saya ingin muncul konfirmasi sebelum lampiran benar-benar dihapus agar tidak kehilangan file karena salah tekan.
7. Sebagai Anggota Keluarga biasa, saya ingin diblokir apabila mencoba menghapus lampiran pada dokumen milik anggota lain atau dokumen Brankas, dan penghapusan seluruh entri dokumen tetap dibatasi hanya untuk Admin Keluarga.
8. Sebagai Pengguna, saya ingin saat lampiran dihapus maka file fisiknya di private storage juga ikut terhapus bersih, sehingga tidak menyisakan file yatim yang memboroskan ruang penyimpanan.
9. Sebagai Pengguna Mobile maupun Desktop, saya ingin lampiran PDF langsung ter-render jelas di halaman detail dokumen tanpa harus mengunduh file atau bergantung pada plugin PDF bawaan browser.
10. Sebagai Pengguna yang melihat PDF multi-halaman, saya ingin berpindah halaman menggunakan tombol "Sebelumnya" dan "Berikutnya" dengan indikator nomor halaman (misal `1 / 5`), sehingga semua halaman kontrak atau KK terbaca rapi.
11. Sebagai Pengguna, saya ingin memperbesar atau memperkecil tampilan halaman PDF (Zoom) serta membukanya dalam mode **Layar Penuh** agar tulisan kecil seperti NIK atau pasal akta terbaca jelas di layar HP.
12. Sebagai Pengguna, saya ingin tetap memiliki tombol "Buka di Tab Baru" serta pesan ramah apabila berkas PDF gagal dimuat, sehingga selalu ada jalan cadangan saat melihat dokumen.
13. Sebagai Pengguna yang membuat **Watermark Dinamis** untuk file PDF maupun gambar, saya ingin modal pratinjau Watermark juga menggunakan PDF Viewer interaktif bawaan sehingga hasil watermark langsung terlihat jelas di HP dan Desktop sebelum diunduh.

## Implementation Decisions

- **PDF Viewer Interaktif Bawaan (`pdfjs-dist`)**:
  - Membangun komponen klien PDF Viewer yang merender halaman PDF ke elemen `<canvas>` menggunakan `pdfjs-dist` dengan berkas worker lokal yang di-bundle langsung di aplikasi (tanpa CDN eksternal) sehingga aman untuk *signed URL* privat dan konsisten di Desktop maupun Mobile.
  - Menyediakan kontrol navigasi halaman (`Prev` / `Next` + indikator `halaman / total`), kontrol skala Zoom (`75%`, `100%`, `125%`, `150%`, `200%`), mode Layar Penuh (*modal lightbox* dengan `Escape` untuk menutup), tombol `Buka di Tab Baru`, serta state loading dan error yang jelas.
  - Komponen ini digunakan ulang baik untuk daftar lampiran di halaman Bantex Dokumen maupun untuk pratinjau hasil di Modal Watermark Dinamis.
- **Modal Edit Dokumen Lengkap**:
  - Menggunakan tata letak dan validasi form yang konsisten dengan form Tambah Dokumen, terisi awal dari data dokumen terpilih, dan mengirimkan perubahan ke endpoint pembaruan dokumen (`PATCH`).
  - Memastikan peran `member` tidak dapat mengaktifkan flag Brankas (`isVault` / `vault_only`) dan tombol Edit hanya muncul jika pengguna berwenang mengubah dokumen tersebut (`admin` atau pemilik dokumen non-Brankas).
- **Otorisasi & Alur Hapus Lampiran**:
  - Memperbarui endpoint `DELETE` lampiran agar menggunakan kebijakan pembaruan dokumen (`canUpdateDocument`): Admin Keluarga boleh menghapus lampiran dokumen apa saja, dan Pemilik Dokumen boleh menghapus lampiran pada dokumen non-Brankas miliknya, sementara anggota lain ditolak (`403`).
  - Memperbarui kebijakan RLS pada migrasi SQL Supabase yang relevan agar selaras dengan aturan penghapusan lampiran oleh pemilik dokumen non-Brankas.
  - Di antarmuka, tombol **Hapus** pada setiap kartu lampiran meminta konfirmasi pengguna terlebih dahulu, lalu menghapus catatan lampiran beserta file fisiknya dari private storage dan memperbarui daftar lampiran serta jumlah lampiran di daftar kiri.

## Testing Decisions

- **Prinsip Pengujian**: Memverifikasi perilaku eksternal yang dapat diamati melalui **Primary Seam — Batas Aplikasi (HTTP Route Handlers & Datastore/RLS)** dengan Vitest dan direktori data terisolasi per tes.
- **Skenario yang Diuji**:
  1. Pembaruan penuh metadata dokumen (`PATCH`) oleh Admin dan oleh pemilik dokumen non-Brankas berhasil (`200`), sedangkan anggota lain ditolak (`403`), dan `member` ditolak mengubah dokumen menjadi Brankas (`403`).
  2. Penghapusan lampiran (`DELETE`) berhasil dilakukan oleh pemilik dokumen non-Brankas (`200`) maupun oleh Admin (`200`), file fisik di private storage ikut terhapus, dan anggota lain yang bukan pemilik ditolak (`403`).
  3. Endpoint *signed URL* privat mengembalikan payload PDF yang valid dengan `Content-Type: application/pdf` dan header `Cache-Control: private, no-store` untuk dirender oleh PDF Viewer.

## Out of Scope

- Anotasi, penandatanganan digital, atau pengeditan teks langsung di dalam halaman PDF.
- Editor pemotongan (*crop*) atau rotasi gambar manual setelah lampiran diunggah.

## Further Notes

- Spesifikasi ini siap langsung diimplementasikan pada branch `feat/arsipku-mvp` melalui `/implement-spec`.
