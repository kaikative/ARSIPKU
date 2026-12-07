# ARSIPKU — Spesifikasi Sistem Arsip Dokumen Rumah Tangga

Status: ready-for-agent

## Problem Statement

Dokumen penting rumah tangga di Indonesia—seperti KTP, Kartu Keluarga (KK), Akta Kelahiran, Buku Nikah, Paspor, Sertifikat Tanah/Rumah (SHM/HGB/AJB), BPKB, STNK, SIM, Ijazah, hingga Polis Asuransi—umumnya disimpan secara fisik di dalam satu atau beberapa map Bantex/ordner di rumah. Kondisi ini menimbulkan beberapa masalah nyata sehari-hari:

- **Sulit diakses saat di luar rumah**: Ketika berurusan di bank, kelurahan, rumah sakit, sekolah, atau bengkel, anggota keluarga sering tidak membawa dokumen fisik atau kesulitan mencari foto scan yang tercecer di galeri HP maupun chat WhatsApp.
- **Risiko terlewat jatuh tempo rutin**: Banyak dokumen Indonesia memiliki kewajiban pembaruan atau pembayaran berkala (pajak STNK tahunan dan 5 tahunan, SIM, Paspor, PBB tahunan, polis asuransi, hingga garansi elektronik) yang sering terlupa sehingga menimbulkan denda.
- **Kurang aman saat dibagikan**: Membagikan foto KTP atau KK mentah tanpa tanda air (watermark) untuk keperluan administrasi (misalnya pengajuan KPR atau pendaftaran sekolah) berisiko disalahgunakan.
- **Lacak berkas fisik yang membingungkan**: Anggota keluarga tidak selalu ingat di map Bantex mana dokumen asli disimpan, apakah ada di brankas, atau sedang diagunkan di bank.

## Solution

ARSIPKU adalah aplikasi "Bantex Digital" pribadi untuk satu ruang keluarga (*invite-only*) yang dapat diakses melalui Desktop maupun Handphone lewat satu Web App responsif dengan dukungan **PWA** (*Progressive Web App*).

Pengguna dapat mengelola seluruh dokumen rumah tangga yang terstruktur ke dalam **8 kategori standar keluarga Indonesia** (plus kategori kustom), menghubungkannya ke **profil pemilik** (anggota keluarga, termasuk anak kecil yang belum memiliki akun login) dan **aset keluarga** (kendaraan atau properti), serta mencatat **lokasi penyimpanan fisiknya**.

Untuk ketenangan pikiran dan kemudahan operasional, ARSIPKU menyediakan:
- **Pembagian hak akses dua peran** (*Admin Keluarga* dan *Anggota*) dengan penyimpanan privat berbasis *signed URL* sementara.
- **Brankas PIN** untuk mengunci dokumen sangat sensitif (seperti SHM dan BPKB).
- **Pengingat jatuh tempo otomatis** pada H-30, H-7, dan H-1 melalui Dashboard aplikasi, Email, dan Telegram Bot.
- **Watermark dinamis** saat mengunduh atau membagikan dokumen, serta **Paket Berkas & Share Link sementara** yang ber-password dan memiliki masa kedaluwarsa.
- **Scan Otomatis AI (opt-in)** menggunakan AI Vision untuk mengisi nomor dokumen dan tanggal jatuh tempo dari foto KTP/STNK hanya ketika tombolnya diklik.
- **Mode Offline Darurat** di PWA agar dokumen krusial (KTP, KK, SIM, STNK) tetap bisa dibuka di HP saat tidak ada sinyal, serta **Export Backup (ZIP)** agar keluarga selalu punya salinan cadangan mandiri.

## User Stories

1. Sebagai Admin Keluarga, saya ingin mendaftarkan ruang keluarga pribadi yang bersifat invite-only tanpa registrasi publik, sehingga tidak ada orang luar yang bisa membuat akun atau mengakses sistem keluarga saya.
2. Sebagai Admin Keluarga, saya ingin mengundang pasangan atau anggota keluarga dewasa melalui undangan email privat, sehingga mereka dapat masuk dengan akun masing-masing.
3. Sebagai Admin Keluarga, saya ingin menetapkan peran setiap akun sebagai Admin Keluarga atau Anggota, sehingga hanya pengelola utama yang bisa menghapus dokumen atau membuka Brankas.
4. Sebagai Admin Keluarga, saya ingin membuat profil anggota keluarga tanpa akun login (misalnya untuk anak kecil atau orang tua lanjut usia), sehingga dokumen seperti Akta Kelahiran, KIA, Imunisasi, dan Rapor tetap terkelompok atas nama mereka.
5. Sebagai Anggota Keluarga, saya ingin melihat daftar dokumen milik saya sendiri dan dokumen bersama keluarga, sehingga saya bisa mengambil kebutuhan administrasi pribadi dengan cepat tanpa melihat berkas sensitif milik anggota lain yang dibatasi.
6. Sebagai Anggota Keluarga, saya ingin diblokir dari tindakan menghapus dokumen permanen atau membuka dokumen Brankas, sehingga risiko ketidaksengajaan menghapus arsip penting keluarga dapat dicegah.
7. Sebagai Pengguna, saya ingin langsung tersedia 8 kategori bawaan khas rumah tangga Indonesia (Identitas & Kependudukan, Kendaraan, Properti & Hunian, Pendidikan, Pekerjaan & Usaha, Keuangan & Asuransi, Kesehatan, serta Rumah Tangga Lainnya), sehingga saya tidak perlu merancang struktur folder dari nol.
8. Sebagai Admin Keluarga, saya ingin dapat menambah, mengubah nama, atau mengatur urutan kategori kustom di luar 8 kategori bawaan, sehingga struktur Bantex digital tetap fleksibel mengikuti kebutuhan keluarga.
9. Sebagai Pengguna, saya ingin mendaftarkan entitas Aset Kendaraan (nama kendaraan, nomor polisi, tahun) dan Aset Properti (nama hunian, alamat, NOP PBB), sehingga seluruh dokumen terkait satu aset (misalnya BPKB, STNK, Faktur, Polis Asuransi Mobil) dapat dilihat dalam satu tampilan terpadu.
10. Sebagai Pengguna, saya ingin mengunggah dokumen berupa file PDF maupun foto langsung dari kamera HP, sehingga saya bisa langsung mengarsipkan dokumen fisik saat itu juga.
11. Sebagai Pengguna Mobile, saya ingin foto yang diambil dari kamera HP otomatis dikompresi sebelum diunggah dengan tetap menjaga keterbacaan teks, sehingga proses upload cepat dan hemat kuota maupun ruang penyimpanan.
12. Sebagai Pengguna, saya ingin menggabungkan banyak halaman atau banyak lampiran (campuran foto dan PDF) ke dalam satu entri dokumen dan mengatur urutan halamannya, sehingga KTP depan-belakang, KK multi-halaman, atau kontrak KPR belasan halaman tersimpan rapi dalam satu berkas.
13. Sebagai Pengguna, saya ingin mencatat metadata penting pada setiap dokumen seperti nomor dokumen, tanggal terbit, tanggal jatuh tempo, pemilik, aset terkait, tag bebas, dan catatan tambahan, sehingga informasi utama dapat dibaca tanpa harus membuka lampiran.
14. Sebagai Pengguna, saya ingin mencatat lokasi fisik setiap dokumen (misalnya "Bantex Biru - Sekat 2", "Brankas Rumah", atau "Diagunkan di Bank BCA"), sehingga saat membutuhkan dokumen asli saya langsung tahu tempat mengambilnya.
15. Sebagai Pengguna Desktop, saya ingin melihat daftar dokumen dengan tata letak sidebar navigasi, tabel/grid yang rapi, dan tampilan *split-view* pratinjau PDF/gambar di sisi kanan, sehingga saya nyaman merapikan banyak arsip sekaligus di layar lebar.
16. Sebagai Pengguna Mobile, saya ingin antarmuka dengan *bottom navigation*, tombol cepat scan/foto dokumen, dan pintasan ke Dokumen Darurat, sehingga aplikasi terasa ringkas dan nyaman dipakai satu tangan di HP.
17. Sebagai Pengguna, saya ingin meng-install ARSIPKU sebagai aplikasi PWA di layar utama HP dan Desktop, sehingga akses ke dokumen terasa seperti aplikasi native tanpa harus mencari tab browser.
18. Sebagai Pengguna, saya ingin mencari dokumen secara cepat berdasarkan judul, nomor dokumen, tag, atau lokasi fisik, serta memfilter berdasarkan Kategori, Pemilik, Aset, dan Status Jatuh Tempo, sehingga dokumen yang dibutuhkan ketemu dalam hitungan detik.
19. Sebagai Pengguna, saya ingin mengunduh atau melihat pratinjau dokumen melalui tautan privat sementara (*signed URL*) yang tidak dapat diakses publik secara langsung, sehingga file mentah di penyimpanan cloud tetap terlindungi.
20. Sebagai Admin Keluarga, saya ingin mengatur PIN khusus Brankas untuk mengunci dokumen yang ditandai Sangat Sensitif (seperti SHM, BPKB, Akta Jual Beli, Polis Jiwa), sehingga file tersebut tetap tersembunyi di balik lapisan verifikasi tambahan meskipun sesi login sedang aktif.
21. Sebagai Admin Keluarga, saya ingin sesi akses Brankas otomatis terkunci kembali setelah batas waktu tertentu atau ketika tombol kunci ditekan, sehingga keamanan tetap terjaga bila perangkat ditinggalkan sebentar.
22. Sebagai Pengguna, saya ingin menetapkan tanggal jatuh tempo beserta jadwal pengingat (misalnya tahunan untuk STNK/PBB atau 5 tahunan untuk SIM/Paspor/ganti plat), sehingga seluruh kewajiban perpanjangan tercatat di satu kalender keluarga.
23. Sebagai Pengguna, saya ingin melihat ringkasan "Akan Jatuh Tempo" dan "Sudah Lewat Jatuh Tempo" di Dashboard utama, sehingga saya bisa memprioritaskan dokumen yang harus segera diurus.
24. Sebagai Admin Keluarga, saya ingin mengonfigurasi penerima notifikasi Email dan Telegram Bot (token/chat ID keluarga) dari pengaturan aplikasi, sehingga pengingat jatuh tempo terkirim ke kanal yang paling sering dibaca.
25. Sebagai Sistem Scheduler, saya ingin memeriksa dokumen yang mendekati jatuh tempo setiap hari dan mengirimkan notifikasi tepat pada H-30, H-7, dan H-1 melalui Email dan Telegram Bot tanpa mengirim duplikat di hari yang sama, sehingga keluarga mendapat peringatan tepat waktu.
26. Sebagai Pengguna, saya ingin menandai sebuah dokumen sebagai "Sudah Diperpanjang" sambil memperbarui tanggal jatuh tempo berikutnya, sehingga histori pengingat sebelumnya ditutup dan siklus baru dimulai.
27. Sebagai Pengguna, saya ingin menambahkan teks watermark dinamis secara otomatis saat mengunduh atau membagikan dokumen (contoh: "KHUSUS UNTUK PENGAJUAN KPR BCA - 07/12/2026"), sehingga salinan KTP/KK memiliki tujuan penggunaan yang jelas dan aman dari penyalahgunaan.
28. Sebagai Pengguna, saya ingin dapat menyesuaikan teks watermark dan mempratinjau hasilnya sebelum file diunduh atau dibagikan, sehingga tulisan watermark tidak menutupi data krusial seperti NIK atau nomor dokumen yang perlu dibaca verifikator.
29. Sebagai Admin Keluarga atau Pemilik Dokumen, saya ingin mengumpulkan beberapa dokumen ke dalam satu "Paket Berkas" (misalnya paket pendaftaran sekolah anak atau paket pengajuan KPR), sehingga tidak perlu mengirim file satu per satu.
30. Sebagai Admin Keluarga atau Pemilik Dokumen, saya ingin membuat Share Link sementara untuk sebuah dokumen atau Paket Berkas dengan opsi perlindungan password, teks watermark wajib, dan waktu kedaluwarsa otomatis, sehingga pihak ketiga hanya bisa mengakses berkas sesuai batas waktu yang diizinkan.
31. Sebagai Admin Keluarga, saya ingin melihat daftar Share Link yang masih aktif dan mencabut (*revoke*) tautan kapan saja sebelum masa berlakunya habis, sehingga akses pihak eksternal bisa langsung dihentikan begitu urusan selesai.
32. Sebagai Penerima Tautan Berbagi, saya ingin membuka tautan berbagi melalui browser tanpa perlu akun ARSIPKU, memasukkan password bila disyaratkan, dan melihat atau mengunduh berkas yang sudah ter-watermark selama tautan belum kedaluwarsa atau dicabut, sehingga proses verifikasi administrasi berjalan lancar.
33. Sebagai Penerima Tautan Berbagi, saya ingin ditolak dengan pesan yang jelas apabila tautan sudah kedaluwarsa, sudah dicabut, atau password salah, sehingga tidak ada berkas yang bocor melewati masa berlakunya.
34. Sebagai Pengguna, saya ingin menekan tombol "Scan Otomatis AI" secara manual pada dokumen tertentu yang sedang saya unggah/edit agar nomor dokumen, nama pemilik, atau tanggal jatuh tempo terisi otomatis oleh AI Vision, sehingga saya hemat waktu mengetik tanpa mengirim seluruh dokumen lain ke layanan AI secara otomatis.
35. Sebagai Pengguna, saya ingin hasil pembacaan AI ditampilkan sebagai draf isian yang dapat saya periksa dan koreksi terlebih dahulu sebelum disimpan ke database, sehingga kesalahan pembacaan OCR tidak langsung merusak data arsip.
36. Sebagai Pengguna, saya ingin tetap bisa mengisi dan menyimpan data dokumen secara manual dengan lancar apabila layanan AI Vision sedang gagal atau tidak tersedia, sehingga alur pengarsipan tidak pernah terblokir.
37. Sebagai Pengguna Mobile, saya ingin menandai dokumen darurat (seperti KTP, KK, SIM, STNK) agar tersimpan aman di cache offline perangkat, sehingga saya tetap bisa membukanya di ruang bawah tanah, perjalanan luar kota, atau area tanpa sinyal internet.
38. Sebagai Pengguna Mobile, saya ingin data cache offline dokumen darurat otomatis dibersihkan saat saya logout dari perangkat, sehingga dokumen pribadi tidak tertinggal di browser perangkat yang sudah tidak digunakan.
39. Sebagai Admin Keluarga, saya ingin mengunduh seluruh arsip dokumen dan metadata keluarga dalam satu paket Backup (ZIP berisi folder rapi dan file metadata JSON/CSV), sehingga keluarga memiliki salinan cadangan penuh secara offline dan tidak bergantung selamanya pada layanan cloud.

## Implementation Decisions

- **Arsitektur & Tech Stack**:
  - Sistem dibangun sebagai satu aplikasi Web App responsif dengan kapabilitas **PWA** menggunakan **Next.js (App Router, TypeScript, Tailwind CSS)** untuk antarmuka pengguna sekaligus lapisan API/Server Actions.
  - Lapisan backend dan penyimpanan mengandalkan **Supabase** (Supabase Auth untuk otentikasi invite-only, PostgreSQL dengan *Row Level Security* (RLS) untuk isolasi akses, serta Supabase Private Storage untuk penyimpanan lampiran).
  - Hosting aplikasi dan eksekusi jadwal pengingat harian menggunakan **Vercel** dan **Vercel Cron**.
- **Struktur Modul Utama**:
  - **Auth & Family Access Module**: Mengelola proses undangan anggota keluarga, pemetaan akun login ke profil keluarga, serta penegakan peran `admin` dan `member`. Registrasi publik dinonaktifkan sepenuhnya.
  - **Taxonomy & Asset Module**: Mengelola 8 kategori bawaan Indonesia beserta kategori kustom, profil anggota keluarga (baik yang terhubung ke akun Auth maupun profil non-login seperti anak), entitas Aset (`vehicle` dan `property`), dan metadata lokasi fisik dokumen.
  - **Document & Attachment Module**: Mengelola siklus hidup dokumen, kompresi gambar sisi klien (*client-side image compression*) sebelum unggah, manajemen multi-lampiran dengan urutan halaman, pencarian, serta penerbitan *signed URL* berumur pendek dari bucket privat.
  - **Vault PIN Module**: Mengelola pembuatan/verifikasi PIN Brankas (disimpan dalam bentuk hash aman di server) dan menerbitkan status buka-kunci Brankas berbatas waktu (*time-limited unlock session*). Setiap permintaan *signed URL* untuk dokumen bertanda Brankas wajib memvalidasi status buka-kunci Brankas sekaligus peran `admin` di sisi server.
  - **Watermark & Share Bundle Module**: Menyediakan pemrosesan watermark teks dinamis pada gambar dan PDF saat diunduh atau dibagikan, manajemen Paket Berkas (`share_bundles`), validasi password tautan, pengecekan masa kedaluwarsa/pencabutan, serta endpoint baca-saja publik khusus token berbagi yang valid.
  - **Reminder & Notification Module**: Menyediakan endpoint Cron terproteksi secret yang mengevaluasi dokumen dengan tanggal jatuh tempo pada jendela H-30, H-7, dan H-1, mencatat log pengiriman untuk mencegah duplikasi, lalu meneruskan pesan melalui adapter **Email** dan **Telegram Bot**.
  - **AI Extraction Module (Opt-in)**: Menyediakan adapter tipis ke **Gemini Vision API** yang hanya dipanggil ketika pengguna secara eksplisit menekan tombol "Scan Otomatis AI" pada dokumen tertentu, mengembalikan kandidat field terstruktur (judul/jenis, nomor dokumen, tanggal terbit, tanggal jatuh tempo) sebagai draf di form tanpa menyimpan otomatis.
  - **Offline Emergency Cache Module**: Mengelola Service Worker PWA dan penyimpanan lokal browser (IndexedDB) khusus untuk dokumen yang ditandai sebagai Dokumen Darurat, serta mekanisme pembersihan cache saat logout.
  - **Backup Export Module**: Mengompilasi metadata arsip keluarga dan seluruh lampiran dari private storage ke dalam arsip ZIP terstruktur untuk diunduh Admin Keluarga.
- **Model Data Konseptual**:
  - Entitas `family_members`: menyimpan nama lengkap, hubungan keluarga, tanggal lahir, peran (`admin` atau `member`), dan referensi opsional ke identitas akun Auth (kosong untuk anggota keluarga tanpa akun login).
  - Entitas `categories`: menyimpan nama kategori, ikon, urutan tampilan, dan penanda kategori bawaan vs kustom.
  - Entitas `assets`: menyimpan tipe aset (`vehicle` atau `property`), nama alias aset, dan rincian pengenal (misalnya nomor polisi/tahun untuk kendaraan, atau alamat/NOP untuk properti).
  - Entitas `documents`: menyimpan judul, nomor dokumen, referensi kategori, referensi pemilik (`family_members`), referensi opsional ke aset (`assets`), lokasi fisik berkas, tanggal terbit, tanggal jatuh tempo, konfigurasi offset pengingat, tag, catatan, tingkat visibilitas (`family_shared`, `owner_only`, `vault_only`), penanda Brankas (`is_vault`), dan penanda Dokumen Darurat offline (`is_emergency_offline`).
  - Entitas `document_attachments`: menyimpan referensi ke dokumen induk, kunci objek di private storage, tipe MIME, ukuran file, dan nomor urut halaman.
  - Entitas `share_bundles` & `share_bundle_items`: menyimpan token unik tautan berbagi, judul paket, hash password opsional, teks watermark wajib, waktu kedaluwarsa, status pencabutan (`revoked_at`), serta daftar dokumen/lampiran yang disertakan.
  - Entitas `notification_settings` & `reminder_logs`: menyimpan preferensi Email & Telegram Bot keluarga serta catatan pengiriman per dokumen per offset hari (H-30, H-7, H-1) agar tidak terjadi pengiriman ganda.
- **Keamanan & Batas Privasi**:
  - Seluruh tabel dilindungi **PostgreSQL Row Level Security (RLS)** sehingga pengguna peran `member` hanya dapat membaca dokumen `family_shared` atau dokumen dengan kepemilikan sesuai dirinya, dan ditolak mengakses dokumen `vault_only` maupun melakukan penghapusan permanen.
  - Bucket penyimpanan selalu berstatus privat; file tidak pernah diekspos melalui URL permanen.
  - Data sensitif seperti nomor dokumen (NIK, nomor KK, nomor SHM), *signed URL*, maupun payload gambar base64 untuk AI Vision dilarang dicatat ke dalam log aplikasi.
- **Desain UX Lintas Perangkat**:
  - Pada viewport Desktop, navigasi menggunakan sidebar kiri dengan tampilan daftar/tabel dokumen dan panel pratinjau *split-view* agar pengelolaan dan verifikasi metadata terasa efisien.
  - Pada viewport Mobile, navigasi berpindah ke *bottom navigation bar* dengan tombol aksi cepat untuk memotret dokumen dan pintasan langsung ke daftar Dokumen Darurat serta status jatuh tempo terdekat.

## Testing Decisions

- **Prinsip Pengujian**: Pengujian hanya memverifikasi **perilaku eksternal yang dapat diamati** (*observable behavior*)—seperti hasil respons API/Server Action, penegakan aturan akses RLS, alur UI pengguna, output file ber-watermark, seleksi dokumen pengingat, serta ketersediaan dokumen darurat saat offline—bukan detail implementasi internal atau struktur komponen privat.
- **Modul & Testing Seams yang Disepakati**:
  1. **Primary Seam — Batas Aplikasi (HTTP/Server Actions & E2E) terhadap Supabase Lokal**:
     - Menguji alur CRUD dokumen multi-lampiran, filter Kategori/Pemilik/Aset/Lokasi Fisik, manajemen profil & peran Admin vs Anggota, proteksi Brankas PIN, pembuatan Watermark, serta akses dan pencabutan Paket Berkas / Share Link langsung terhadap instance **Supabase lokal** (PostgreSQL + RLS + Auth + Private Storage asli) tanpa me-mock database atau lapisan otorisasi.
  2. **External Provider Seams (2 adapter tipis di tepi sistem)**:
     - **AI Vision Seam (Gemini API)**: di-stub saat pengujian untuk memverifikasi alur *opt-in* (AI tidak pernah dipanggil saat upload biasa), pemetaan hasil ekstraksi ke draf form, serta penanganan error/timeout secara aman.
     - **Notification Dispatcher Seam (Email & Telegram Bot)**: di-stub/ditangkap pada batas pengiriman untuk memverifikasi logika penjadwalan Cron H-30, H-7, dan H-1, pencegahan notifikasi ganda (*deduplication*), dan ketepatan isi pesan pengingat.
  3. **Browser / PWA Seam (Playwright)**:
     - Menguji tata letak responsif Desktop dan Mobile, registrasi manifest/Service Worker PWA, serta skenario nyata membuka Dokumen Darurat ketika koneksi jaringan browser dimatikan (*offline*) lalu dibersihkan saat logout.
- **Prior Art**: Repositori ini dimulai dari kondisi kosong (*greenfield*) tanpa test suite sebelumnya; spesifikasi ini menetapkan fondasi konvensi pengujian untuk proyek ARSIPKU.

## Out of Scope

- Dukungan multi-keluarga / multi-tenant SaaS, pendaftaran mandiri publik (*self-signup*), maupun fitur langganan/pembayaran.
- Pembuatan aplikasi mobile native terpisah (Flutter/React Native) atau pembungkus desktop native (Electron/Tauri).
- Enkripsi *Zero-Knowledge End-to-End* sisi klien menggunakan Master Key yang membuat pemulihan data oleh server mustahil dilakukan jika pengguna lupa kunci.
- Pemindaian OCR otomatis di latar belakang terhadap seluruh dokumen yang diunggah tanpa persetujuan/klik manual per dokumen.
- Integrasi gateway WhatsApp pihak ketiga berbayar (seperti Fonnte atau Wablas) pada Versi 1.
- Pengemasan deployment *self-hosted* (Docker Compose / NAS lokal) pada Versi 1.
- Integrasi API langsung ke layanan instansi pemerintah atau pihak ketiga (seperti Dukcapil, Samsat, atau BPN).

## Further Notes

- **Prasyarat Environment sebelum Implementasi**: Diperlukan akun dan kredensial untuk **Supabase** (Project URL, Anon Key, Service Role Key), **Vercel** (termasuk `CRON_SECRET`), **Google Gemini API Key**, **Telegram Bot Token & Chat ID**, serta kredensial pengirim email (**Resend** atau SMTP).
- **Kepatuhan Privasi PII**: Mengingat arsip berisi data kependudukan dan kepemilikan aset sangat sensitif, proses *error reporting* dan *application logging* harus menyaring seluruh field PII dan lampiran.
- **Langkah Lanjutan**: Spesifikasi ini siap dipecah menjadi rencana implementasi bertahap (misalnya Fase 1: Fondasi Auth, Schema & Bantex CRUD; Fase 2: Brankas PIN, Watermark & Share Link; Fase 3: Reminder Cron, AI Auto-Fill, PWA Offline & Backup ZIP).
