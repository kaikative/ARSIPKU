# 03: Entitas Aset Keluarga (Kendaraan & Properti)

**What to build:** Pengguna dapat mendaftarkan, memperbarui, dan melihat daftar aset penting keluarga yang terbagi menjadi Aset Kendaraan (nama alias kendaraan, nomor polisi, tahun) dan Aset Properti (nama hunian, alamat, NOP PBB). Halaman detail setiap aset menampilkan ringkasan identitas aset dengan rapi baik di tampilan Desktop maupun Mobile, sementara penghapusan aset hanya diperbolehkan bagi Admin Keluarga.

**Blocked by:** 01: Fondasi Proyek, Auth Invite-Only & Peran Keluarga

**Status:** ready-for-agent

- [ ] Pengguna dapat membuat, mengubah, dan melihat daftar Aset Kendaraan (nama kendaraan, nomor polisi, tahun) serta Aset Properti (nama hunian, alamat, NOP PBB).
- [ ] Halaman daftar dan detail aset dapat diakses dengan nyaman di viewport Desktop dan Mobile.
- [ ] Penghapusan aset hanya dapat dilakukan oleh peran Admin Keluarga dan ditolak oleh RLS untuk peran Anggota.
- [ ] Seluruh alur CRUD aset dan aturan akses RLS terverifikasi lewat tes batas aplikasi terhadap Supabase lokal.
