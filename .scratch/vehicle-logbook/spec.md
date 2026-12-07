# Logbook Perawatan, Sparepart & BBM Kendaraan — Spesifikasi

Status: resolved

## Problem Statement

Pemilik kendaraan rumah tangga di Indonesia (mobil maupun motor) tidak hanya menyimpan dokumen legal seperti BPKB, STNK, Faktur, dan Polis Asuransi, tetapi juga berhadapan dengan perawatan rutin dan biaya operasional harian. Tanpa pencatatan yang rapi:

- **Lupa riwayat ganti oli dan sparepart**: Anggota keluarga sering lupa kapan terakhir mengganti oli mesin, oli transmisi, aki, ban, kampas rem, atau busi, serta pada kilometer (odometer) berapa pergantian tersebut dilakukan.
- **Nota bengkel dan struk SPBU tercecer**: Bukti servis dan garansi sparepart (misalnya garansi aki) mudah hilang atau pudar sehingga sulit diklaim atau dicek saat servis berikutnya.
- **Tidak terpantau pengeluaran dan keiritan BBM**: Keluarga tidak mengetahui total pengeluaran servis vs bensin per bulan/tahun, SPBU mana yang biasa dikunjungi, maupun rata-rata konsumsi bahan bakar (**km/liter**).
- **Jadwal servis berikutnya terlewat**: Pengingat servis/ganti oli bergantung pada dua pemicu—mana yang tercapai lebih dulu antara **tanggal jatuh tempo** (misal 6 bulan) atau **target kilometer** (misal +5.000 km)—dan sering terlewat apabila tidak terhubung ke pencatatan odometer terbaru.

## Solution

Memperluas halaman detail setiap **Aset Kendaraan** di ARSIPKU menjadi buku riwayat terpadu dalam **4 tab**:
1. **Dokumen**: Berkas legal kendaraan (BPKB, STNK, Faktur, Asuransi) yang sudah ada.
2. **Riwayat Servis & Sparepart**: Catatan lengkap kunjungan bengkel (tanggal, odometer KM, bengkel, kategori servis, daftar rincian item oli/sparepart/jasa beserta biaya per item, foto nota privat, serta target tanggal & KM servis berikutnya).
3. **Riwayat Isi Bensin (BBM)**: Formulir cepat di SPBU dengan kolom wajib ringkas (tanggal, lokasi/SPBU, jenis BBM, total rupiah) plus kolom opsional (liter, odometer KM, centang *Full Tank* untuk perhitungan otomatis **km/liter**, dan foto struk).
4. **Ringkasan Biaya & Statistik**: Rekap pengeluaran Servis/Sparepart vs BBM per bulan dan per tahun, odometer terakhir kendaraan, rata-rata konsumsi **km/liter**, serta status jadwal ganti oli/servis berikutnya.

Sistem pengingat ganda (**Tanggal + Target KM**) langsung terhubung ke Dashboard utama dan Cron Email/Telegram (H-30, H-7, H-1), dilengkapi tombol opt-in **Scan Nota / Struk AI** untuk mengisi draf form secara cepat, hak catat untuk seluruh anggota keluarga (hapus khusus Admin), serta ikut diekspor penuh ke dalam **Export Backup ZIP**.

## User Stories

1. Sebagai Pengguna, saya ingin melihat 4 tab terstruktur (Dokumen, Servis & Sparepart, Isi Bensin, dan Ringkasan Biaya) pada halaman detail setiap Aset Kendaraan, sehingga dokumen legal dan catatan perawatan satu mobil/motor berada di satu tempat.
2. Sebagai Pengguna, saya ingin halaman detail Aset Properti tetap tampil bersih tanpa tab servis/BBM kendaraan, sehingga antarmuka tetap relevan dengan jenis asetnya.
3. Sebagai Anggota Keluarga, saya ingin mencatat kunjungan servis atau ganti oli dengan tanggal, odometer (KM), nama bengkel, dan kategori utama (Servis Berkala, Ganti Oli, Ganti Sparepart, Ban & Aki, atau Perbaikan Lainnya), sehingga riwayat perawatan kendaraan tersimpan kronologis.
4. Sebagai Anggota Keluarga, saya ingin menambahkan banyak baris item pekerjaan atau sparepart dalam satu kunjungan servis (misal Oli Mesin, Filter Oli, Kampas Rem, dan Jasa Servis) lengkap dengan biaya masing-masing item, sehingga rincian biaya bengkel tercatat akurat.
5. Sebagai Anggota Keluarga, saya ingin total biaya kunjungan servis terhitung otomatis dari jumlah item (namun tetap dapat disesuaikan bila ada diskon/biaya lain), sehingga tidak perlu menjumlahkan manual dengan kalkulator.
6. Sebagai Anggota Keluarga, saya ingin mencari dan memfilter riwayat servis berdasarkan kategori atau nama item sparepart (misal mencari kata "aki" atau "oli"), sehingga saya langsung tahu kapan dan di KM berapa komponen tersebut terakhir diganti.
7. Sebagai Anggota Keluarga, saya ingin melampirkan foto nota bengkel atau struk SPBU dari kamera HP (dengan kompresi gambar otomatis), sehingga bukti fisik nota tetap aman tersimpan di private storage dan hanya diakses lewat *signed URL* sementara.
8. Sebagai Anggota Keluarga, saya ingin menetapkan target **Tanggal Servis Berikutnya** dan/atau **Target KM Berikutnya** pada catatan servis atau ganti oli, sehingga kendaraan memiliki jadwal perawatan yang jelas.
9. Sebagai Pengguna, saya ingin mengisi catatan Isi Bensin dengan cepat cukup dengan kolom wajib ringkas (tanggal, lokasi/SPBU, jenis BBM, dan total rupiah), sehingga pencatatan di antrean SPBU selesai dalam hitungan detik.
10. Sebagai Pengguna, saya ingin dapat mengisi kolom opsional jumlah liter, odometer (KM), dan centang **Full Tank** saat mengisi bensin, sehingga sistem dapat menghitung efisiensi BBM kendaraan saya.
11. Sebagai Pengguna, saya ingin sistem otomatis menghitung konsumsi **km/liter** dari selisih odometer antara pengisian *Full Tank* saat ini dan pengisian *Full Tank* sebelumnya (termasuk menjumlahkan liter pengisian parsial di antaranya jika ada), sehingga keiritan kendaraan terpantau tanpa hitung manual.
12. Sebagai Pengguna, saya ingin melihat daftar riwayat isi bensin secara kronologis lengkap dengan SPBU, jenis BBM, nominal, liter, dan hasil km/liter per pengisian, sehingga pola pengisian BBM mudah ditinjau.
13. Sebagai Pengguna, saya ingin melihat tab **Ringkasan Biaya & Statistik** yang menampilkan total biaya Servis & Sparepart vs total biaya BBM untuk bulan berjalan, tahun berjalan, dan sepanjang waktu, beserta odometer terakhir dan rata-rata km/liter.
14. Sebagai Pengguna, saya ingin jadwal **Tanggal Servis / Ganti Oli Berikutnya** ikut muncul di ringkasan "Akan Jatuh Tempo" dan "Sudah Lewat Jatuh Tempo" pada Dashboard utama, sehingga saya tidak pernah lupa jadwal servis rutin.
15. Sebagai Admin Keluarga, saya ingin Cron harian otomatis mengirim notifikasi H-30, H-7, dan H-1 ke Email dan Telegram Bot untuk jadwal **Tanggal Servis Berikutnya** tanpa duplikasi di hari yang sama, sehingga seluruh pengingat penting keluarga menggunakan satu kanal notifikasi yang sama.
16. Sebagai Pengguna, saya ingin sistem memicu peringatan otomatis di Dashboard dan halaman Kendaraan setiap kali odometer terbaru (dari catatan servis atau isi bensin) mendekati **Target KM Berikutnya** (selisih <= 500 km) atau sudah melewatinya, sehingga jadwal ganti oli berdasarkan jarak tempuh tetap terpantau.
17. Sebagai Pengguna, saya ingin menekan tombol opsional **"Scan Nota / Struk AI"** di formulir Tambah Servis maupun Tambah Isi Bensin setelah memotret nota bengkel atau struk SPBU, sehingga tanggal, nama tempat, daftar item/liter, dan total biaya terisi otomatis sebagai draf.
18. Sebagai Pengguna, saya ingin dapat memeriksa dan mengoreksi draf hasil pembacaan AI sebelum menyimpannya, serta tetap bisa mencatat secara manual apabila AI Vision gagal atau tidak tersedia, sehingga alur pencatatan tidak pernah terhambat.
19. Sebagai Anggota Keluarga (peran `member`), saya ingin dapat melihat dan menambah/memperbarui catatan servis dan isi bensin kendaraan keluarga, sehingga pasangan atau pengemudi di keluarga dapat langsung mencatat saat ke SPBU atau bengkel.
20. Sebagai Anggota Keluarga (peran `member`), saya ingin diblokir ketika mencoba menghapus catatan riwayat servis atau isi bensin secara permanen, sehingga riwayat perawatan dan garansi kendaraan tidak hilang tanpa sengaja.
21. Sebagai Admin Keluarga (peran `admin`), saya ingin memiliki wewenang menghapus catatan servis atau isi bensin beserta lampiran fotonya bila terjadi salah input, sehingga data kendaraan tetap bersih dan terkendali.
22. Sebagai Admin Keluarga, saya ingin seluruh riwayat servis, rincian item sparepart, riwayat isi bensin, dan foto nota/struk kendaraan otomatis ikut masuk ke dalam paket **Export Backup ZIP** (`metadata.json`, CSV terpisah, dan folder foto struk), sehingga keluarga memiliki arsip cadangan offline lengkap.

## Implementation Decisions

- **Perluasan Model Data Konseptual**:
  - Entitas `vehicle_service_logs`: menyimpan referensi ke aset kendaraan (`assets`), tanggal servis, odometer KM, nama bengkel/tempat, kategori servis (`routine_service`, `oil_change`, `sparepart`, `tire_battery`, `repair`), daftar item pekerjaan/sparepart (masing-masing memuat nama item, jenis item, dan biaya), total biaya, catatan, kunci/metadata lampiran foto nota di private storage, serta target opsional `next_service_date` dan `next_service_km`, dan pembuat catatan (`created_by`).
  - Entitas `vehicle_fuel_logs`: menyimpan referensi ke aset kendaraan (`assets`), tanggal isi bensin, lokasi/nama SPBU, jenis BBM (misal Pertalite, Pertamax, Pertamax Turbo, Solar/Dex, Shell, dll.), total biaya rupiah, jumlah liter (opsional), odometer KM (opsional), penanda `is_full_tank`, catatan, kunci/metadata lampiran foto struk di private storage, dan pembuat catatan (`created_by`).
  - Integrasi pengingat: memperluas mekanisme pencatatan log pengiriman notifikasi (`reminder_logs`) agar mendukung tipe target dokumen maupun jadwal servis kendaraan sehingga deduplikasi H-30, H-7, dan H-1 tetap terjamin.
- **Migrasi Skema Supabase & Aturan RLS**:
  - Menambahkan migrasi SQL lanjutan untuk membuat tabel `vehicle_service_logs` dan `vehicle_fuel_logs` beserta kebijakan *Row Level Security* (RLS): seluruh anggota keluarga terautentikasi dapat membaca, menambah, dan memperbarui catatan, sedangkan operasi penghapusan permanen (`DELETE`) dibatasi khusus peran `admin`.
  - Adapter penyimpanan lokal persisten menerapkan validasi otorisasi dan aturan bisnis yang sama persis dengan migrasi SQL tersebut.
- **Logika Perhitungan Bisnis**:
  - **Odometer Terakhir**: dihitung dari nilai KM terbesar di antara seluruh catatan servis dan catatan BBM yang memiliki nilai odometer untuk kendaraan tersebut.
  - **Konsumsi BBM (km/liter)**: dihitung pada setiap pengisian bertanda *Full Tank* yang memiliki odometer valid dan liter valid dengan mencari pengisian *Full Tank* sebelumnya yang ber-odometer lebih kecil, menjumlahkan seluruh liter dari pengisian antara (jika ada pengisian parsial tanpa *Full Tank*) ditambah liter pengisian *Full Tank* saat ini, lalu membagi selisih KM dengan total liter tersebut.
  - **Peringatan Ganda Servis/Oli**: untuk jadwal servis aktif terakhir (atau per catatan yang belum ditandai selesai/tergantikan), sistem memicu status peringatan apabila `next_service_date` sudah lewat atau berada dalam 30 hari ke depan, ATAU apabila `latest_odometer_km >= next_service_km - 500`.
  - **Ringkasan Biaya**: mengagregasi biaya servis/sparepart dan biaya BBM berdasarkan bulan berjalan, tahun berjalan, dan total keseluruhan, serta menghitung rata-rata km/liter dari pengisian *Full Tank* yang valid.
- **Integrasi Modul Existing**:
  - **Assets UI Module**: halaman detail aset memeriksa tipe aset; untuk `vehicle` menampilkan antarmuka 4 tab (Dokumen, Servis & Sparepart, Isi Bensin, Ringkasan Biaya) dengan tampilan responsif Desktop dan Mobile tanpa em dash (`—`) dan tetap mematuhi pedoman visual `DESIGN.md`.
  - **Private Storage & Signed URL Module**: memperluas pembangkitan dan verifikasi *signed URL* agar mendukung lampiran nota servis dan struk BBM dengan pemeriksaan keanggotaan keluarga di server.
  - **Reminder & Notification Module**: menggabungkan jadwal `next_service_date` ke dalam ringkasan Dashboard utama serta evaluasi Cron harian H-30, H-7, dan H-1 melalui `NotificationTransport` yang sudah ada.
  - **AI Extraction Module**: memperluas `AiVisionProvider` untuk mendukung ekstraksi nota bengkel (tanggal, bengkel, KM, daftar item & biaya, total) dan struk SPBU (tanggal, SPBU, jenis BBM, liter, total biaya) secara *opt-in* dengan fallback manual dan tanpa mencatat PII atau gambar base64 ke log.
  - **Backup Export Module**: menambahkan data servis, item sparepart, dan log BBM ke `metadata.json`, mengekspor file `vehicle_services.csv` dan `vehicle_fuel.csv`, serta menyertakan seluruh lampiran foto nota/struk ke dalam folder arsip ZIP.

## Testing Decisions

- **Prinsip Pengujian**: Memverifikasi perilaku eksternal yang dapat diamati (respons endpoint API, perhitungan km/liter, status peringatan Tanggal & Target KM, penegakan hak akses `member` vs `admin`, hasil ekstraksi draf AI, payload notifikasi Cron, dan isi paket Backup ZIP) tanpa menguji detail implementasi internal.
- **Testing Seams yang Digunakan Ulang**:
  1. **Primary Seam — Batas Aplikasi (HTTP Route Handlers & Datastore/RLS)**:
     - Menguji CRUD catatan servis multi-item & unggah foto nota via *signed URL*, CRUD catatan isi bensin & perhitungan akurat km/liter antar *Full Tank* (termasuk kasus ada pengisian parsial di antara dua *Full Tank*), pemicu peringatan ganda saat odometer melewati `Target KM - 500`, penolakan `403` saat `member` mencoba menghapus catatan, serta verifikasi isi Backup ZIP (`metadata.json`, CSV, dan foto nota).
  2. **Existing AI Vision Seam (`AiVisionProvider`)**:
     - Di-stub untuk menguji ekstraksi draf nota bengkel dan struk SPBU secara *opt-in* serta penanganan error dengan aman.
  3. **Existing Notification Dispatcher Seam (`NotificationTransport`)**:
     - Di-stub untuk memverifikasi pengiriman notifikasi H-30, H-7, dan H-1 untuk jadwal `next_service_date` kendaraan beserta deduplikasi log.
- **Prior Art**: Mengikuti pola suite tes Vitest yang sudah berjalan pada repositori ini dengan direktori data terisolasi per tes.

## Out of Scope

- Pelacakan lokasi kendaraan secara real-time (GPS tracker) atau pembacaan data langsung dari perangkat OBD-II mobil.
- Pengikisan otomatis (*scraping*) mutasi bank, kartu kredit, atau e-wallet (MyPertamina/OVO/GoPay) untuk mencatat pembelian BBM.
- Manajemen armada (*fleet management*) multi-pengemudi untuk keperluan bisnis/ekspedisi komersial.
- Konversi multi-mata uang (seluruh pencatatan biaya menggunakan Rupiah / IDR).

## Further Notes

- Fitur ini melengkapi aplikasi ARSIPKU pada branch `feat/arsipku-mvp` dan siap dipecah menjadi tiket implementasi melalui `/to-tickets` atau langsung diimplementasikan bertahap beserta migrasi SQL Supabase dan pengujian Vitest.
