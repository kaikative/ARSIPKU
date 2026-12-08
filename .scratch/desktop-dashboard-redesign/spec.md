# Redesign Dashboard & Sidebar Desktop Modern

Status: resolved

## Problem Statement

Tampilan Dashboard dan Sidebar ARSIPKU pada layar Desktop (`>= 768px`) saat ini masih terasa terlalu sederhana dan belum memberikan pengalaman manajemen arsip yang cepat dan terstruktur:
- Menu di sidebar kiri masih tersusun datar tanpa pengelompokan yang jelas antara menu utama, manajemen, dan pengaturan keamanan sistem.
- Belum tersedia kolom pencarian global langsung di top bar Desktop (dengan pintasan `Ctrl + K`) untuk langsung mencari dokumen, nomor, atau kategori dari halaman mana pun.
- Halaman Dashboard Desktop belum menampilkan grid 8 kategori Bantex dengan ikon warna lembut, kartu Aktivitas Terbaru, panel Akses Cepat yang rapi, maupun indikator Kapasitas Penyimpanan nyata dari berkas keluarga yang sudah diunggah.

## Solution

Memperbarui tampilan **Desktop (`>= 768px`)** menjadi antarmuka modern bernuansa putih-abu bersih dengan aksen **Bantex Navy**, sambil tetap mempertahankan sepenuhnya tampilan **Mobile Launcher 4 kolom (`< 768px`)** yang sudah berjalan:
1. **Sidebar Kiri Desktop 3 Grup & Kartu Profil Bawah**
   - Mengelompokkan navigasi Desktop menjadi 3 bagian:
     - **Utama**: Dasbor, Semua Dokumen, Kategori Bantex, Akses Darurat.
     - **Manajemen**: Aset & Kendaraan, Kalender Jatuh Tempo, Ceklis Administrasi, Anggota Keluarga, Berbagi Tautan.
     - **Keamanan & Sistem** (khusus Admin Keluarga): Brankas Utama, Pengaturan.
   - Kartu profil anggota aktif di kiri bawah (avatar inisial, nama lengkap, peran) disertai menu cepat untuk melihat status Brankas PIN (khusus Admin) dan tombol Keluar.
2. **Top Bar Desktop Global**
   - Kolom pencarian terpusat di header atas dengan badge pintasan **`Ctrl + K`** yang mengarahkan langsung ke pencarian dokumen (`/dokumen?q=...`).
   - Ikon lonceng pengingat (menampilkan titik indikator bila ada jadwal jatuh tempo atau servis kendaraan aktif) menuju Kalender, ikon pintasan Ceklis Administrasi, dan tombol utama `+ Tambah Dokumen`.
3. **Dashboard Desktop Berbasis Data Asli**
   - **Hero Sapaan**: Ucapan selamat datang personal beserta ilustrasi SVG kotak arsip Bantex di sisi kanan.
   - **3 Kartu KPI Nyata**: `Total Dokumen` (dengan lencana hijau jumlah dokumen baru 30 hari terakhir), `Aset Terdaftar` (kendaraan, properti, elektronik), dan `Perlu Perhatian` (dengan lencana hijau `Aman` saat nol atau peringatan amber/merah saat ada jatuh tempo).
   - **Tata Letak 2 Kolom Asimetris**:
     - Sisi kiri (2/3 lebar): Grid 4x2 **Kategori Bantex** lengkap dengan ikon kategori berwarna pastel dan jumlah dokumen nyata, diikuti 2 kartu di bawahnya yaitu **Jatuh Tempo Mendatang** dan **Aktivitas Terbaru** (versi aman yang menyembunyikan aktivitas Brankas/dokumen pribadi orang lain untuk Anggota biasa).
     - Sisi kanan (1/3 lebar): Kartu **Akses Cepat** (Scan Dokumen, Dokumen Darurat, Buka Brankas PIN atau Ceklis Administrasi) dan kartu **Ringkasan Sistem** yang menampilkan **Kapasitas Penyimpanan** nyata dari total ukuran berkas di penyimpanan dengan *progress bar*.

## User Stories

1. Sebagai pengguna Desktop, saya ingin melihat menu sidebar terbagi dalam kelompok Utama, Manajemen, dan Keamanan & Sistem, sehingga saya dapat menemukan fitur yang dibutuhkan jauh lebih cepat.
2. Sebagai Admin Keluarga, saya ingin grup Keamanan & Sistem (Brankas Utama dan Pengaturan) hanya muncul bagi akun Admin, sehingga Anggota Keluarga biasa melihat navigasi yang bersih tanpa menu terlarang.
3. Sebagai pengguna Desktop, saya ingin mengklik kartu profil di pojok kiri bawah sidebar untuk mengakses status Brankas PIN maupun tombol Keluar, sehingga area menu utama tetap lega dan rapi.
4. Sebagai pengguna Desktop di halaman mana pun, saya ingin menekan `Ctrl + K` (atau `Cmd + K`) untuk langsung memfokuskan kotak pencarian di header atas dan mencari dokumen, sehingga saya tidak perlu berpindah ke halaman Semua Dokumen terlebih dahulu.
5. Sebagai pengguna Desktop, saya ingin melihat indikator titik peringatan pada ikon lonceng di header atas saat ada dokumen jatuh tempo atau jadwal servis kendaraan, sehingga pengingat penting langsung terlihat di setiap halaman.
6. Sebagai pengguna Desktop di Dashboard, saya ingin melihat sapaan personal nama saya beserta ringkasan tujuan ruang arsip keluarga, sehingga halaman beranda terasa hangat dan jelas.
7. Sebagai pengguna Desktop, saya ingin melihat 3 kartu statistik nyata di bagian atas Dashboard (Total Dokumen beserta jumlah berkas baru 30 hari terakhir, Aset Terdaftar, dan status Perlu Perhatian dengan badge Aman atau jumlah peringatan), sehingga kondisi arsip keluarga terbaca dalam sekejap.
8. Sebagai pengguna Desktop, saya ingin melihat seluruh 8 Kategori Bantex tampil dalam grid 4x2 dengan ikon tematik berlatar warna pastel lembut dan jumlah dokumen asli, sehingga saya dapat langsung melompat ke map kategori yang diinginkan.
9. Sebagai pengguna Desktop, saya ingin melihat kartu Jatuh Tempo Mendatang yang menampilkan status tenang "Tidak ada dokumen jatuh tempo" saat semuanya aman atau daftar berkas lewat tempo/H-30 beserta tombol perpanjangan saat ada jadwal mendekat.
10. Sebagai pengguna Desktop, saya ingin melihat kartu Aktivitas Terbaru di Dashboard yang menampilkan 3-5 aksi terakhir beserta waktu relatif (misal Hari ini jam berapa atau Kemarin), sehingga anggota keluarga tahu pembaruan terkini.
11. Sebagai Anggota Keluarga biasa (non-admin), saya ingin kartu Aktivitas Terbaru otomatis menyembunyikan aktivitas Brankas, backup sistem, maupun dokumen pribadi anggota lain, sehingga privasi arsip keluarga tetap terjaga penuh.
12. Sebagai Admin Keluarga, saya ingin tombol "Lihat Semua" di kartu Aktivitas Terbaru mengarahkan langsung ke panel audit lengkap di Pengaturan, sehingga investigasi perubahan bisa dilakukan dengan 1 klik.
13. Sebagai pengguna Desktop, saya ingin kartu Akses Cepat di kolom kanan menyediakan pintasan 1-klik ke Scan Dokumen, Dokumen Darurat Offline, dan Brankas PIN (atau Ceklis Administrasi bagi Anggota biasa), sehingga aksi harian dapat dilakukan tanpa membuka sidebar.
14. Sebagai pengguna Desktop, saya ingin kartu Ringkasan Sistem menampilkan pemakaian kapasitas penyimpanan nyata (dalam MB/GB dari kuota penyimpanan serta persentase progress bar), sehingga keluarga mengetahui ruang penyimpanan yang terpakai oleh berkas scan & foto aset.
15. Sebagai pengguna dengan layar yang sering diubah ukurannya, saya ingin tampilan Mobile (`< 768px`) tetap memakai launcher kotak ikon 4 kolom bergaya aplikasi dan Bottom Taskbar 5 slot tanpa terganggu oleh desain ulang Desktop, sementara layar `>= 768px` langsung menampilkan Dashboard & Sidebar Desktop modern.

## Implementation Decisions

- **Endpoint Ringkasan Dashboard Terautentikasi**:
  - Disediakan endpoint ringkasan dasbor yang menghitung secara nyata dari penyimpanan dan database: total ukuran seluruh file yang tersimpan pada direktori berkas privat (dalam byte dan persentase terhadap batas kuota yang dapat dikonfigurasi dengan bawaan 10 GB), jumlah dokumen baru dalam 30 hari terakhir, serta jumlah total pengingat jatuh tempo dan servis kendaraan aktif.
  - Endpoint yang sama mengembalikan maksimal 5 aktivitas terbaru yang sudah difilter sesuai peran pengguna aktif: bagi Admin Keluarga menampilkan seluruh log aktivitas; bagi Anggota Keluarga biasa mengecualikan aksi Brankas, ekspor backup, serta entri dokumen bervisibilitas pribadi milik anggota lain atau berstatus Brankas.
- **Konfigurasi Navigasi Desktop 3 Grup**:
  - Konfigurasi navigasi terpusat diperluas untuk mendefinisikan grup bagian (`main`, `management`, `security`) bagi Sidebar Desktop agar pembagian grup `Utama`, `Manajemen`, dan `Keamanan & Sistem` konsisten dan tetap berbagi sumber kebenaran dengan grid launcher Mobile serta laci Lainnya.
  - Rute `Kategori Bantex` ditempatkan di grup `Utama`, sedangkan `Aset & Kendaraan`, `Kalender Jatuh Tempo`, `Ceklis Administrasi`, `Anggota Keluarga`, dan `Berbagi Tautan` berada di grup `Manajemen`, dan `Brankas Utama` serta `Pengaturan` di grup `Keamanan & Sistem` khusus Admin.
- **Top Bar & Sidebar Desktop**:
  - Header Desktop pada shell aplikasi diperbarui dengan form pencarian global, badge petunjuk `Ctrl K` dengan listener keyboard global (`Ctrl + K` / `Cmd + K`) untuk memfokuskan input, tautan ikon lonceng dengan lencana penanda jika ada peringatan aktif, tautan ikon bantuan/ceklis, serta tombol aksi `+ Tambah Dokumen`.
  - Kartu profil di bagian bawah Sidebar Desktop dijadikan tombol pemicu popover/menu ringkas berisi status buka-kunci Brankas (khusus Admin) dan tombol `Keluar`.
  - Tata letak `< 768px` pada shell dan beranda Mobile tidak diubah sehingga launcher 4 kolom dan Bottom Taskbar tetap utuh.
- **Komponen Visual & Ikon Kategori**:
  - Ditambahkan ikon SVG tematik untuk seluruh 8 kategori Bantex (Identitas, Kendaraan, Properti, Pendidikan, Pekerjaan, Keuangan, Kesehatan, Rumah Tangga Lainnya) beserta ilustrasi SVG kotak arsip Bantex untuk bagian hero sapaan Desktop.
  - Seluruh angka pada KPI, badge kategori, jatuh tempo, aktivitas, dan kapasitas penyimpanan bersumber 100% dari API tanpa angka dummy.

## Testing Decisions

- Pengujian difokuskan pada perilaku eksternal dan jaminan keamanan data pada *seam* API dan konfigurasi navigasi (mengikuti pola pengujian Vitest di `tests/`):
  1. **Seam Ringkasan Dashboard API**: memverifikasi respon 401 untuk anonim; memverifikasi perhitungan `storageUsedBytes` cocok dengan ukuran file fisik nyata yang diunggah dan `newDocumentsCount` akurat; serta memastikan anggota non-admin tidak pernah menerima aktivitas `vault.*`, `backup.export`, maupun dokumen `owner_only` milik anggota lain dalam `recentActivities`, sementara Admin dapat melihat aktivitas penuh tanpa kebocoran PIN.
  2. **Seam Konfigurasi Navigasi 3 Grup**: memverifikasi seluruh item terbagi ke grup `main`, `management`, dan `security` sesuai ekspektasi untuk peran `admin` vs `member`, sambil menjaga tes navigasi Mobile yang sudah ada tetap hijau.

## Out of Scope

- Perubahan desain atau palet pada antarmuka Mobile (`< 768px`) yang menggunakan launcher 4 kolom ala Gojek.
- Penambahan mode gelap (*dark mode*) atau kustomisasi tema warna pengguna.
- Grafik statistik deret waktu (*time-series chart*) atau halaman analitik khusus.

## Further Notes

- Tidak ada angka dummy atau mock di UI; ketika belum ada file yang diunggah, kapasitas penyimpanan menunjukkan pemakaian aktual (`0 MB dari 10 GB` / `0%`).
- Seluruh kontrol dan tautan menjaga ukuran sentuh nyaman, kontras WCAG AA, dan nol penggunaan karakter em-dash pada teks antarmuka.
