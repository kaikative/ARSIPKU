# 10: Paket Berkas & Share Link Sementara Ber-Password

**What to build:** Admin Keluarga atau Pemilik Dokumen dapat menggabungkan beberapa dokumen ke dalam satu "Paket Berkas" (misalnya paket pendaftaran sekolah anak atau pengajuan KPR) dan membuat tautan berbagi sementara (*Share Link*) dengan opsi perlindungan password, teks watermark wajib, dan batas waktu kedaluwarsa. Pihak eksternal dapat membuka tautan tersebut tanpa akun ARSIPKU untuk melihat atau mengunduh berkas ber-watermark selama belum kedaluwarsa atau dicabut oleh Admin.

**Blocked by:** 09: Watermark Dinamis untuk Unduh & Berbagi Aman

**Status:** ready-for-agent

- [ ] Admin Keluarga atau Pemilik Dokumen dapat membuat Paket Berkas berisi banyak dokumen/lampiran dan menerbitkan Share Link dengan waktu kedaluwarsa, watermark wajib, dan password opsional.
- [ ] Penerima eksternal tanpa login dapat membuka tautan, memverifikasi password bila aktif, dan melihat/mengunduh berkas yang otomatis sudah ter-watermark.
- [ ] Permintaan terhadap tautan yang sudah kedaluwarsa, dicabut (*revoked*), atau memakai password salah ditolak dengan pesan yang jelas tanpa membocorkan file atau *signed URL*.
- [ ] Admin Keluarga dapat melihat daftar tautan aktif dan mencabut aksesnya seketika.
- [ ] Seluruh alur pembuatan paket, akses eksternal, validasi password/kedaluwarsa, dan pencabutan terverifikasi lewat tes batas aplikasi.
