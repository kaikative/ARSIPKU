# 06: Brankas PIN untuk Dokumen Sangat Sensitif

**What to build:** Admin Keluarga dapat mengatur PIN khusus Brankas dan menandai dokumen paling krusial (seperti SHM, BPKB, Akta Jual Beli, dan Polis Jiwa) sebagai dokumen Brankas. Untuk melihat pratinjau atau mengunduh berkas Brankas, Admin harus memasukkan PIN Brankas yang diverifikasi di sisi server guna membuka sesi akses berbatas waktu (otomatis terkunci kembali setelah batas waktu habis atau lewat tombol kunci manual). Anggota biasa sepenuhnya dilarang melihat, mencari, maupun membuka dokumen Brankas.

**Blocked by:** 04: Arsip Dokumen Inti, Multi-Lampiran & Kompresi Kamera HP

**Status:** ready-for-agent

- [ ] Admin Keluarga dapat mengatur atau mengganti PIN Brankas (tersimpan sebagai hash aman di server, tidak pernah dalam bentuk teks biasa).
- [ ] Admin Keluarga dapat menandai dokumen sebagai Brankas (`is_vault` / `vault_only`), dan permintaan *signed URL* untuk dokumen tersebut ditolak oleh server bila sesi Brankas belum terbuka.
- [ ] Membuka Brankas memverifikasi PIN di server dan mengaktifkan sesi buka-kunci berbatas waktu yang otomatis terkunci kembali saat kedaluwarsa atau ketika tombol "Kunci Brankas" ditekan.
- [ ] Akun dengan peran Anggota ditolak mengakses, mencari, atau membuka dokumen Brankas baik melalui RLS database maupun endpoint server.
- [ ] Seluruh skenario otorisasi Brankas, penolakan peran Anggota, dan kedaluwarsa sesi PIN terverifikasi lewat tes keamanan & batas aplikasi.
