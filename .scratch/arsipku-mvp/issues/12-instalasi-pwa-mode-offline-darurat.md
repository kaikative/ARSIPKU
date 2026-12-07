# 12: Instalasi PWA & Mode Offline Dokumen Darurat

**What to build:** ARSIPKU mendukung instalasi sebagai PWA di layar utama HP dan Desktop. Pengguna dapat menandai dokumen krusial sehari-hari (seperti KTP, KK, SIM, dan STNK) sebagai Dokumen Darurat agar tersimpan aman di cache lokal perangkat dan tetap dapat dibuka dari pintasan Mobile bahkan saat tidak ada koneksi internet. Ketika pengguna melakukan logout, seluruh salinan cache offline di perangkat tersebut otomatis dibersihkan.

**Blocked by:** 04: Arsip Dokumen Inti, Multi-Lampiran & Kompresi Kamera HP

**Status:** resolved

- [x] Aplikasi memiliki manifest PWA dan Service Worker valid sehingga dapat di-install di Mobile maupun Desktop.
- [x] Pengguna dapat menandai dan membatalkan tanda Dokumen Darurat sehingga lampiran dokumen tersebut disinkronkan ke cache lokal perangkat.
- [x] Ketika jaringan perangkat dimatikan (*offline*), halaman Dokumen Darurat tetap terbuka dan lampirannya dapat dilihat dengan jelas dari IndexedDB.
- [x] Saat pengguna melakukan logout, seluruh data dokumen darurat di cache lokal (IndexedDB/Cache Storage) otomatis terhapus bersih.
- [x] Penandaan Dokumen Darurat, isolasi dokumen Brankas, dan penyaringan `emergencyOnly` terverifikasi lewat tes batas aplikasi.
