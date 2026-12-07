# 05: Pencarian Cepat & Filter Multi-Dimensi

**What to build:** Pengguna dapat menemukan dokumen apa pun dalam hitungan detik melalui kotak pencarian cepat (berdasarkan judul, nomor dokumen, tag, atau lokasi fisik) yang dikombinasikan dengan filter Kategori Bantex, Pemilik (Anggota Keluarga), Aset (Kendaraan/Properti), dan Status Jatuh Tempo. Halaman detail Profil Anggota dan halaman detail Aset juga menampilkan seluruh dokumen yang terhubung ke entitas tersebut sesuai hak akses masing-masing pengguna.

**Blocked by:** 04: Arsip Dokumen Inti, Multi-Lampiran & Kompresi Kamera HP

**Status:** ready-for-agent

- [ ] Pencarian cepat mengembalikan dokumen yang cocok berdasarkan judul, nomor dokumen, tag, maupun lokasi fisik berkas.
- [ ] Filter Kategori, Pemilik, Aset, dan Status Jatuh Tempo dapat dipakai sendiri maupun dikombinasikan secara bersamaan.
- [ ] Halaman detail Profil Anggota menampilkan daftar dokumen milik anggota tersebut dan halaman detail Aset menampilkan semua berkas terkait aset tersebut.
- [ ] Hasil pencarian, filter, dan daftar dokumen terhubung tetap mematuhi batasan RLS (`owner_only` dan peran pengguna).
- [ ] Seluruh skenario pencarian dan kombinasi filter terverifikasi lewat tes batas aplikasi.
