# 11: Scan Otomatis AI (Opt-in) via Gemini Vision

**What to build:** Pada formulir unggah atau edit dokumen, tersedia tombol opsional "Scan Otomatis AI" yang hanya berjalan ketika diklik pengguna. Saat ditekan, lampiran dikirim melalui adapter Gemini Vision API untuk mengekstrak draf judul/jenis dokumen, nomor dokumen, nama pemilik, serta tanggal terbit dan tanggal jatuh tempo. Pengguna selalu memeriksa dan dapat mengoreksi hasil ekstraksi sebelum menyimpannya, dan tetap bisa mengisi manual bila layanan AI gagal.

**Blocked by:** 04: Arsip Dokumen Inti, Multi-Lampiran & Kompresi Kamera HP

**Status:** ready-for-agent

- [ ] Tombol "Scan Otomatis AI" bersifat opt-in dan tidak pernah memanggil AI Vision secara otomatis saat pengguna mengunggah dokumen biasa.
- [ ] Hasil ekstraksi AI Vision (nomor dokumen, jenis/judul, nama pemilik, tanggal terbit/jatuh tempo) ditampilkan sebagai draf isian di formulir agar dapat diperiksa/diubah sebelum disimpan.
- [ ] Jika AI Vision gagal, timeout, atau mengembalikan data parsial, antarmuka menampilkan pemberitahuan ramah dan pengguna tetap bisa melanjutkan pengisian manual.
- [ ] Tidak ada PII mentah (seperti NIK/nomor dokumen) maupun payload gambar base64 yang tercatat di log server.
- [ ] Seluruh skenario opt-in, pemetaan draf, dan fallback error terverifikasi lewat tes *AI Vision Seam* ter-stub.
