# 08: Pengingat Otomatis H-30, H-7, H-1 via Email & Telegram Bot

**What to build:** Admin Keluarga dapat mengonfigurasi alamat Email tujuan dan pengaturan Telegram Bot keluarga langsung dari halaman pengaturan. Sebuah tugas terjadwal harian (Cron yang dilindungi secret) memeriksa dokumen yang memasuki jendela jatuh tempo H-30, H-7, dan H-1 lalu mengirimkan notifikasi melalui Email dan Telegram Bot tanpa pernah mengirim pesan duplikat untuk dokumen dan jendela hari yang sama.

**Blocked by:** 07: Dashboard Jatuh Tempo & Siklus Perpanjangan Dokumen

**Status:** ready-for-agent

- [ ] Admin Keluarga dapat menyimpan konfigurasi penerima Email dan kredensial/Chat ID Telegram Bot dari pengaturan aplikasi (dan Anggota biasa tidak dapat mengubahnya).
- [ ] Endpoint Cron harian menolak pemanggilan tanpa secret yang valid dan memilih dokumen yang tepat berada pada jendela H-30, H-7, dan H-1.
- [ ] Pengiriman notifikasi melalui adapter Email dan Telegram Bot berjalan dan mencatat log pengiriman agar pemanggilan ulang di hari yang sama tidak mengirim duplikat.
- [ ] Seluruh logika seleksi H-30/H-7/H-1, deduplikasi log, dan isi pesan pengingat terverifikasi lewat tes *Notification Dispatcher Seam* tanpa mengirim email/pesan sungguhan.
