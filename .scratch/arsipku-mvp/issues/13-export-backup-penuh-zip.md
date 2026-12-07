# 13: Export Backup Penuh Keluarga (ZIP + Metadata)

**What to build:** Admin Keluarga dapat mengunduh seluruh arsip dokumen keluarga beserta seluruh file lampirannya dalam satu paket ZIP yang tersusun rapi per kategori dan dilengkapi file ringkasan metadata (JSON dan CSV) sebagai cadangan offline mandiri. Jika arsip menyertakan dokumen Brankas, proses ekspor wajib memastikan sesi Brankas PIN sedang terbuka, sementara peran Anggota biasa dilarang melakukan ekspor penuh.

**Blocked by:** 04: Arsip Dokumen Inti, Multi-Lampiran & Kompresi Kamera HP, 06: Brankas PIN untuk Dokumen Sangat Sensitif

**Status:** ready-for-agent

- [ ] Admin Keluarga dapat memicu unduhan Backup Penuh yang menghasilkan file ZIP berisi folder per kategori Bantex, seluruh lampiran dari private storage, serta file metadata JSON/CSV.
- [ ] Dokumen berstatus Brankas hanya ikut diekspor apabila sesi Brankas PIN Admin sedang terbuka (atau dilewati/ditolak sesuai opsi keamanan bila Brankas terkunci).
- [ ] Pengguna dengan peran Anggota ditolak oleh server ketika mencoba memicu ekspor backup penuh keluarga.
- [ ] Isi arsip ZIP (struktur folder, kelengkapan lampiran, dan metadata) serta pembatasan peran terverifikasi lewat tes batas aplikasi.
