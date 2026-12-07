# Fase 2: Aset Elektronik & Buku Garansi, Audit Keamanan Admin & PWA Push

Status: resolved

## Problem Statement

Setelah memiliki arsip dokumen, kalender jatuh tempo, dan ceklis administrasi, keluarga masih membutuhkan:
1. Tempat mencatat barang elektronik rumah tangga (AC, kulkas, laptop, mesin cuci) beserta masa garansi, nomor seri, dan jadwal perawatan rutin tanpa tercampur aturan kendaraan.
2. Catatan riwayat aktivitas keamanan agar Admin Keluarga mengetahui siapa yang membuat, mengubah, menghapus dokumen, membuka Brankas PIN, atau membagikan tautan berkas.
3. Pengalaman PWA yang mudah dipasang ke layar utama HP beserta pengelolaan izin & langganan Web Push Notification.

## Solution

1. **Perluasan Aset Elektronik & Buku Garansi**:
   - Menambahkan tipe aset `electronics` dengan field merk/model, nomor seri, tanggal beli, tanggal habis garansi, dan jadwal perawatan rutin, lengkap dengan filter tab di halaman Aset, lencana status garansi, tautan langsung ke struk dokumen, serta sinkronisasi otomatis ke Kalender & `.ics`.
2. **Riwayat Aktivitas & Audit Keamanan Admin**:
   - Pencatatan audit log terpusat pada setiap operasi penting (dokumen, gabung PDF, Brankas PIN, tautan berbagi, aset, dan backup ZIP) tanpa menyimpan PIN atau kata sandi.
   - Endpoint khusus Admin dan panel riwayat aktivitas dengan filter kategori di halaman Pengaturan.
3. **PWA Installable & Web Push Notification**:
   - Banner pemasangan layar utama HP (`beforeinstallprompt` dan panduan iOS Safari) di Beranda.
   - Pembaruan Service Worker untuk cache rute baru + event `push` & `notificationclick`, endpoint API langganan push per anggota keluarga, serta tombol aktifkan & tes notifikasi perangkat di Pengaturan.
