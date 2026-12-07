# Fase 1: Gabung PDF Siap Kirim, Kalender Jatuh Tempo & Ceklis Administrasi

Status: resolved

## Problem Statement

Keluarga sering kali harus menyiapkan berkas gabungan untuk keperluan administratif nyata seperti pengajuan KPR, pembuatan paspor, pendaftaran sekolah anak, atau perpanjangan pajak kendaraan. Saat ini di ARSIPKU:
- Pengguna masih harus mengunduh dokumen dan lampiran satu per satu lalu menggabungkannya secara manual di luar aplikasi sebelum dikirim lewat WhatsApp atau portal instansi.
- Jadwal jatuh tempo dokumen (STNK, SIM, PBB, paspor, polis asuransi) dan jadwal servis atau ganti oli kendaraan belum terhimpun dalam tampilan kalender bulanan maupun dapat diekspor ke aplikasi kalender pribadi seperti Google Calendar atau Apple Calendar.
- Pengguna belum memiliki panduan ceklis syarat administrasi umum di Indonesia yang langsung mengecek dokumen mana yang sudah tersimpan di Bantex digital dan mana yang masih kurang.

## Solution

Menambahkan tiga kapabilitas inti Fase 1 yang saling terhubung pada ARSIPKU, baik di tampilan desktop maupun tampilan mobile native-style:
1. **Gabung PDF Siap Kirim (PDF Merger)**
   - Mode pemilihan multi-dokumen langsung di halaman Bantex Dokumen sekaligus tombol 1-klik **Gabung jadi 1 PDF** dari halaman Ceklis Administrasi.
   - Modal atau drawer penyusunan urutan dokumen, input teks watermark dinamis opsional (misalnya *"Untuk pengajuan KPR Bank 2026"*), opsi pratinjau langsung di PDF viewer bawaan, atau unduh file PDF gabungan berukuran A4 yang rapi.
2. **Kalender Jatuh Tempo & Jadwal Keluarga**
   - Halaman khusus untuk kalender bulanan dan daftar agenda gabungan otomatis dari seluruh dokumen keluarga yang memiliki tanggal jatuh tempo serta seluruh jadwal servis kendaraan (`nextServiceDate`).
   - Dilengkapi navigasi antar bulan, filter jenis agenda (Dokumen Kedaluwarsa / Servis Kendaraan), klik cepat menuju detail dokumen atau logbook kendaraan terkait, serta tombol **Ekspor Kalender (.ics)** agar jadwal langsung masuk ke Google Calendar atau Apple Calendar.
3. **Ceklis Administrasi & Kelengkapan Dokumen**
   - Halaman ceklis praktis berisi 5 template bawaan Indonesia: **Perpanjang STNK**, **Buat atau Perpanjang Paspor**, **Masuk Sekolah Anak**, **Pengajuan KPR / Bank**, dan **Dokumen Darurat Bencana**.
   - Secara otomatis mendeteksi dokumen keluarga yang sudah cocok di ARSIPKU untuk setiap item syarat, memungkinkan pengguna memilih atau mengganti tautan dokumen secara manual bila diperlukan, menyediakan pintasan upload langsung bagi berkas yang belum ada, serta menyediakan tombol 1-klik untuk menggabungkan seluruh dokumen terpilih ke dalam 1 PDF.
4. **Integrasi Navigasi Responsif**
   - Menu Kalender dan Ceklis ditambahkan ke Sidebar Desktop, Grid Menu 4 Kolom di Beranda Mobile, dan Bottom Sheet Lainnya di mobile.
   - Bottom Taskbar mobile tetap mempertahankan 5 slot inti (`Beranda`, `Dokumen`, `+ Tambah`, `Aset`, `Lainnya`).

## User Stories

1. Sebagai Anggota Keluarga, saya ingin memilih beberapa dokumen di halaman Bantex Dokumen secara bersamaan, sehingga saya dapat menggabungkannya menjadi satu paket PDF untuk kebutuhan administrasi.
2. Sebagai Anggota Keluarga, saya ingin mengatur urutan dokumen sebelum digabungkan menjadi PDF, sehingga halaman KTP, KK, akta, dan dokumen pendukung tersusun sesuai syarat instansi.
3. Sebagai Anggota Keluarga, saya ingin menambahkan teks watermark dinamis opsional saat menggabungkan dokumen menjadi PDF, sehingga dokumen pribadi keluarga tetap aman dari penyalahgunaan saat dibagikan.
4. Sebagai Anggota Keluarga, saya ingin semua lampiran gambar (JPG/PNG/WebP) dan lampiran PDF dalam dokumen terpilih otomatis dirapikan ke ukuran kertas A4 saat digabungkan, sehingga hasilnya siap cetak dan rapi saat dibuka.
5. Sebagai Anggota Keluarga, saya ingin bisa melihat pratinjau atau langsung mengunduh file PDF gabungan, sehingga saya dapat memastikan isi berkas lengkap sebelum dikirim.
6. Sebagai Anggota Keluarga, saya ingin dokumen berstatus Brankas tetap terlindungi ketika saya mencoba menggabungkan dokumen saat Brankas terkunci atau saat saya bukan Admin Keluarga, sehingga kerahasiaan arsip sensitif tetap terjaga.
7. Sebagai Admin Keluarga, saya ingin dapat menggabungkan dokumen Brankas ke dalam PDF gabungan setelah saya membuka kunci Brankas dengan PIN, sehingga saya tidak perlu membuka proteksi secara permanen hanya untuk mencetak berkas penting.
8. Sebagai Anggota Keluarga, saya ingin sistem memblokir penggabungan dokumen bervisibilitas `owner_only` milik anggota keluarga lain, sehingga privasi antar anggota keluarga tetap aman.
9. Sebagai Anggota Keluarga, saya ingin melihat tampilan kalender bulanan untuk semua jatuh tempo dokumen dan jadwal servis kendaraan di satu tempat, sehingga saya dapat merencanakan perpanjangan dan perawatan dari jauh hari.
10. Sebagai Anggota Keluarga, saya ingin melihat daftar agenda detail pada bulan atau tanggal yang dipilih di halaman Kalender, sehingga saya tahu dokumen atau kendaraan mana yang mendekati tenggat waktu.
11. Sebagai Anggota Keluarga, saya ingin menyaring agenda kalender berdasarkan sumbernya (Jatuh Tempo Dokumen atau Jadwal Servis Kendaraan), sehingga tampilan lebih fokus saat memeriksa kategori tertentu.
12. Sebagai Anggota Keluarga, saya ingin mengklik sebuah agenda di kalender untuk langsung menuju detail dokumen atau logbook kendaraan terkait, sehingga saya dapat memperbarui status atau mengunduh berkas dengan cepat.
13. Sebagai Anggota Keluarga, saya ingin mengekspor agenda jatuh tempo dan servis kendaraan menjadi file `.ics`, sehingga saya bisa mengimpor pengingat tersebut ke Google Calendar atau Apple Calendar pribadi.
14. Sebagai Anggota Keluarga, saya ingin melihat 5 template ceklis administrasi umum Indonesia (Perpanjang STNK, Paspor, Masuk Sekolah Anak, Pengajuan KPR / Bank, Dokumen Darurat Bencana), sehingga saya tidak lupa berkas apa saja yang wajib disiapkan.
15. Sebagai Anggota Keluarga, saya ingin setiap item syarat pada ceklis otomatis mencocokkan dokumen yang sudah ada di ARSIPKU, sehingga saya langsung melihat persentase kelengkapan berkas yang sudah tersedia.
16. Sebagai Anggota Keluarga, saya ingin mengubah atau memilih secara manual dokumen mana yang ditautkan ke suatu item ceklis, sehingga hasil gabungan PDF sesuai dengan kebutuhan anggota keluarga tertentu (misal memilih KTP istri atau akta anak tertentu).
17. Sebagai Anggota Keluarga, saya ingin langsung mengklik tombol upload atau tambah dokumen pada item ceklis yang masih kosong, sehingga saya dapat langsung memfoto dan melengkapinya tanpa mencari menu lagi.
18. Sebagai Anggota Keluarga, saya ingin menekan satu tombol "Gabung jadi 1 PDF" di halaman Ceklis setelah berkas tertaut lengkap, sehingga semua dokumen syarat langsung tergabung dengan urutan yang rapi dan watermark tujuan yang relevan.
19. Sebagai pengguna mobile, saya ingin membuka menu Kalender dan Ceklis langsung dari kotak grid menu di Beranda Mobile maupun dari laci Lainnya di Bottom Taskbar, sehingga fitur baru terasa menyatu dengan pengalaman aplikasi mobile native.
20. Sebagai pengguna mobile, saya ingin modal penggabungan PDF dan drawer pemilihan berkas di layar HP tetap menjaga header terlihat di bagian atas dan mengizinkan scroll internal, sehingga tombol tutup dan aksi simpan tidak pernah terpotong.

## Implementation Decisions

- **Layanan & Endpoint Gabung PDF (PDF Merger)**:
  - Dibangun modul domain penggabung PDF yang menerima daftar ID dokumen terurut beserta opsi teks watermark opsional dan informasi anggota keluarga aktif beserta status buka-kunci Brankas.
  - Endpoint HTTP terautentikasi memvalidasi setiap dokumen satu per satu: dokumen tidak ditemukan atau bervisibilitas pribadi milik pengguna lain ditolak; dokumen Brankas ditolak bila pengguna bukan Admin atau Brankas sedang terkunci.
  - Setiap lampiran pada dokumen terpilih dibaca dari penyimpanan privat (atau dekripsi sesuai mekanisme lampiran privat yang berlaku), lalu seluruh halaman PDF disalin dan seluruh lampiran gambar dikonversi/diskalakan proporsional agar pas di dalam halaman ukuran standar A4 secara terpusat.
  - Bila teks watermark diberikan (tidak kosong), setiap halaman hasil penggabungan dibubuhi watermark dinamis menggunakan fungsi pembubuh watermark yang sudah ada agar konsisten dengan fitur watermark satuan.
  - Endpoint mengembalikan respon biner PDF (`application/pdf`) dengan header `Content-Disposition` yang mendukung tampilan inline/pratinjau maupun unduhan langsung, dan antarmuka Bantex Dokumen menambahkan bar aksi pemilihan multi-dokumen plus modal pengaturan urutan dan watermark.

- **Modul & Endpoint Kalender Jatuh Tempo + Ekspor `.ics`**:
  - Dibangun modul domain agregator agenda kalender yang memproyeksikan dokumen yang memiliki tanggal kedaluwarsa (yang lolos aturan akses dan visibilitas pengguna saat ini, termasuk penyembunyian detail dokumen Brankas bila terkunci) serta catatan servis kendaraan yang memiliki tanggal target servis berikutnya.
  - Setiap item agenda memuat identitas stabil, tanggal ISO (`YYYY-MM-DD`), judul ringkas, jenis sumber (`document_expiry` atau `vehicle_service`), status urgensi (`overdue`, `due_soon`, `upcoming`), dan tautan tujuan di aplikasi.
  - Disediakan generator string kalender `.ics` berstandar RFC 5545 (`BEGIN:VCALENDAR` dengan event `VALUE=DATE` untuk tiap agenda beserta `UID`, `SUMMARY`, `DESCRIPTION`, dan `DTSTART`) yang melayani respon `text/calendar; charset=utf-8`.
  - Halaman Kalender menyediakan kisi kalender bulanan yang responsif untuk layar HP dan desktop, penanda visual agenda pada sel tanggal, panel daftar agenda harian/bulanan dengan filter sumber agenda, serta tombol unduh `.ics`.

- **Modul Ceklis Administrasi & Pencocokan Otomatis**:
  - Dibangun modul konfigurasi dan pencocokan 5 template administrasi Indonesia (**Perpanjang STNK**, **Buat / Perpanjang Paspor**, **Masuk Sekolah Anak**, **Pengajuan KPR / Bank**, **Dokumen Darurat Bencana**) lengkap dengan daftar item syarat, kata kunci pencocokan judul/nomor/tag, serta kategori Bantex prioritas.
  - Fungsi pencocokan memindai daftar dokumen yang dapat diakses oleh pengguna (sudah terfilter aturan visibilitas dan Brankas) untuk menyarankan kandidat dokumen paling cocok pada setiap item syarat sekaligus mempertahankan daftar kandidat alternatif.
  - Halaman Ceklis menampilkan kartu pilihan 5 template, ringkasan progres kelengkapan (misal `4 dari 6 berkas siap`), kontrol pilih/ubah tautan dokumen per syarat, pintasan langsung ke modal tambah dokumen baru bila suatu syarat belum ada di arsip, serta panel aksi 1-klik **Gabung jadi 1 PDF** yang langsung memanggil endpoint merge PDF dengan urutan item ceklis yang terpilih dan watermark tujuan template yang dapat diedit.

- **Pembaruan Konfigurasi Navigasi & Ikon Terpusat**:
  - Konfigurasi navigasi terpusat diperbarui untuk menambahkan rute Kalender dan Ceklis agar tersedia otomatis di Sidebar Desktop, Grid Menu 4 Kolom Beranda Mobile, dan daftar menu di Bottom Sheet Lainnya.
  - Daftar ikon terpusat diperluas dengan ikon kalender dan ikon ceklis bergaya arsip yang konsisten (`strokeWidth="1.8"`).
  - Lima slot pada Bottom Taskbar mobile tetap tidak berubah (`Beranda`, `Dokumen`, `+ Tambah`, `Aset`, `Lainnya`).

## Testing Decisions

- Pengujian berfokus pada perilaku eksternal dan kontrak antar-modul pada *seam* tertinggi (endpoint API atau fungsi domain murni), tanpa menguji detail implementasi internal komponen CSS:
  1. **Seam Gabung PDF**: menguji gabungan beberapa dokumen (berisi lampiran gambar maupun PDF) menghasilkan stream PDF valid dengan jumlah halaman gabungan yang benar dan mendukung pembubuhan watermark; memastikan urutan dokumen sesuai permintaan; serta memverifikasi aturan keamanan (403/penolakan untuk dokumen Brankas terkunci, non-admin, dan dokumen `owner_only` anggota lain).
  2. **Seam Kalender & Generator `.ics`**: menguji agregasi tanggal jatuh tempo dokumen dan jadwal servis kendaraan hanya memunculkan data yang berhak diakses pengguna, status urgensi dihitung benar terhadap tanggal acuan, serta output `.ics` membentuk format `VCALENDAR`/`VEVENT` yang valid dengan karakter newline terstandardisasi dan escape karakter aman.
  3. **Seam Pencocokan Ceklis Administrasi**: menguji kelima template Indonesia tersedia lengkap dan fungsi auto-deteksi secara tepat memasangkan dokumen keluarga yang relevan (misal KTP, KK, STNK, BPKB, Akta, PBB) serta melaporkan status belum tersedia jika dokumen memang belum diarsipkan.
  4. **Seam Konfigurasi Navigasi**: memverifikasi seluruh rute baru (`/kalender` dan `/ceklis`) terdaftar di navigasi desktop, mobile launcher grid, dan sheet Lainnya sementara item yang diizinkan per peran (`admin` vs `member`) tetap terjaga.
- Pola pengujian mengikuti suite Vitest yang sudah ada dalam repositori (`tests/`).

## Out of Scope

- Fitur yang dijadwalkan untuk **Fase 2**: Perluasan Aset untuk Elektronik & Buku Garansi, Riwayat Aktivitas / Audit Log Admin, serta PWA Installable prompt dan Web Push Notification.
- Pembuatan dan penyimpanan template ceklis custom buatan pengguna di database.
- Penambahan acara atau pengingat manual pada kalender yang tidak berasal dari jatuh tempo dokumen maupun logbook servis kendaraan.
- Sinkronisasi OAuth dua arah secara real-time dengan Google Calendar API (cukup menggunakan standar ekspor file `.ics`).

## Further Notes

- Seluruh modal/drawer baru (seperti modal penyusunan urutan & watermark PDF) harus mengikuti pola layout ramah mobile (`max-h-[90dvh]` dengan header tetap dan konten scroll internal) agar header dan tombol tidak pernah terpotong di layar smartphone.
- Seluruh antarmuka tetap menjaga palet *Warm Archival Binder*, ukuran target sentuh minimal `44px`, nol overflow horizontal di mobile, serta tidak menggunakan karakter em-dash dalam teks antarmuka.
