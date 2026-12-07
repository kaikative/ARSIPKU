# 01: Fondasi Proyek, Auth Invite-Only & Peran Keluarga

**What to build:** Aplikasi ARSIPKU berjalan sebagai fondasi web app responsif untuk satu ruang keluarga yang bersifat *invite-only* (tanpa pendaftaran publik). Pengguna awal dapat menyiapkan Admin Keluarga pertama, mengundang pasangan atau anggota keluarga lain melalui email, lalu masuk dengan peran masing-masing (`Admin Keluarga` atau `Anggota`). Aturan akses antar peran ditegakkan langsung di tingkat database melalui Row Level Security pada instance Supabase lokal, lengkap dengan kerangka antarmuka responsif (sidebar di Desktop dan *bottom navigation* di Mobile) serta harness pengujian otomatis awal.

**Blocked by:** None (can start immediately)

**Status:** resolved

- [x] Aplikasi Web App responsif (Desktop sidebar & Mobile bottom navigation) berjalan dan terhubung ke Supabase lokal / adapter lokal persisten + migrasi SQL RLS siap deploy.
- [x] Pendaftaran mandiri publik dinonaktifkan sepenuhnya; hanya pengguna yang diundang (*invite-only*) atau Admin awal yang dapat masuk.
- [x] Admin Keluarga pertama dapat diinisialisasi dan mengundang anggota keluarga baru via email privat.
- [x] Setiap akun memiliki peran (`Admin Keluarga` atau `Anggota`) yang ditegakkan oleh PostgreSQL Row Level Security (RLS), bukan sekadar penyembunyian di UI.
- [x] Pengguna yang belum login diarahkan ke halaman login dan tidak bisa mengakses data keluarga.
- [x] Harness pengujian otomatis awal berhasil dijalankan dan memverifikasi alur auth serta batasan peran.
