# 04: Arsip Dokumen Inti, Multi-Lampiran & Kompresi Kamera HP

**What to build:** Pengguna dapat mencatat, melihat, dan memperbarui dokumen rumah tangga lengkap dengan metadata (judul, nomor dokumen, kategori Bantex, pemilik, aset opsional, lokasi fisik seperti "Bantex Biru - Sekat 2", tanggal terbit, tag bebas, catatan, dan visibilitas `family_shared` atau `owner_only`). Satu entri dokumen dapat menampung banyak halaman atau lampiran (campuran PDF dan foto dari kamera HP dengan kompresi gambar otomatis sisi klien serta pengurutan ulang halaman). Pratinjau dan unduhan menggunakan *signed URL* berumur pendek dari private storage dengan tata letak *split-view* di Desktop dan tampilan ringkas di Mobile, serta penghapusan permanen khusus Admin Keluarga.

**Blocked by:** 02: Profil Anggota Keluarga & 8 Kategori Bantex Indonesia, 03: Entitas Aset Keluarga (Kendaraan & Properti)

**Status:** ready-for-agent

- [ ] Pengguna dapat membuat dan mengedit dokumen beserta seluruh metadata (judul, nomor dokumen, kategori, pemilik, aset opsional, lokasi fisik, tanggal terbit, tag, catatan, dan tingkat visibilitas).
- [ ] Pengguna dapat mengunggah banyak file (PDF dan foto) ke dalam satu dokumen, mengambil foto langsung dari kamera HP dengan kompresi otomatis sebelum upload, dan mengatur urutan halaman lampiran.
- [ ] Lampiran disimpan di bucket privat dan hanya dapat dipratinjau/diunduh melalui *signed URL* sementara (tidak ada URL publik permanen).
- [ ] Antarmuka menampilkan pratinjau dokumen dengan panel *split-view* di Desktop dan tampilan responsif nyaman di Mobile.
- [ ] Anggota hanya bisa melihat dokumen `family_shared` dan dokumen `owner_only` miliknya sendiri, serta ditolak saat mencoba menghapus dokumen secara permanen (teruji via RLS & Supabase Storage lokal).
