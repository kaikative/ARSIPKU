# 02: Profil Anggota Keluarga & 8 Kategori Bantex Indonesia

**What to build:** Ruang keluarga langsung memiliki 8 kategori dokumen bawaan khas rumah tangga Indonesia (Identitas & Kependudukan, Kendaraan, Properti & Hunian, Pendidikan, Pekerjaan & Usaha, Keuangan & Asuransi, Kesehatan, dan Rumah Tangga Lainnya). Admin Keluarga dapat menambah, mengubah nama, atau mengatur urutan kategori kustom, serta membuat dan mengelola profil seluruh anggota keluarga—termasuk anggota keluarga tanpa akun login seperti anak kecil atau orang tua lanjut usia—agar setiap dokumen dapat ditautkan ke pemilik yang tepat.

**Blocked by:** 01: Fondasi Proyek, Auth Invite-Only & Peran Keluarga

**Status:** ready-for-agent

- [ ] 8 kategori bawaan rumah tangga Indonesia tersedia otomatis sejak ruang keluarga dibuat dan tidak terduplikasi saat seed dijalankan ulang.
- [ ] Admin Keluarga dapat menambah kategori kustom baru, mengubah nama, serta mengatur urutan tampil kategori.
- [ ] Admin Keluarga dapat membuat dan memperbarui profil anggota keluarga dengan atau tanpa tautan akun login (misalnya profil anak atau lansia).
- [ ] Anggota Keluarga dapat melihat daftar kategori dan profil keluarga, namun ditolak oleh RLS ketika mencoba menghapus kategori atau mengubah peran anggota lain.
- [ ] Seluruh alur CRUD kategori, profil anggota, dan batasan RLS terverifikasi lewat tes batas aplikasi terhadap Supabase lokal.
