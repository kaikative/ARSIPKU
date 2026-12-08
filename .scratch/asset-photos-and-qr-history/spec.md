# Foto Utama Aset & Riwayat Lengkap Stiker QR Kendaraan

Status: resolved

## Problem Statement

Saat ini pengelolaan aset dan pemakaian stiker QR kendaraan di lapangan masih memiliki dua hambatan praktis:
- Pada daftar aset keluarga, setiap kendaraan, properti, atau barang elektronik hanya tampil sebagai teks sehingga pengguna harus membaca nama atau nomor polisi satu per satu di layar HP (tidak ada foto visual seperti foto motor Vario, mobil, rumah, atau perangkat elektronik).
- Ketika pengguna memindai stiker QR di kendaraan menggunakan HP saat di bengkel atau di jalan, halaman Catat Cepat saat ini hanya menampilkan 3 catatan servis dan 3 catatan BBM terakhir tanpa fitur pencarian sparepart/bengkel, tanpa rincian foto nota, dan tanpa daftar dokumen kendaraan (seperti STNK atau jatuh tempo pajak) sehingga menyulitkan pengecekan riwayat lama secara cepat di HP.

## Solution

Menggabungkan dua peningkatan yang saling melengkapi untuk manajemen aset dan pengalaman mobile lapangan:
1. **Foto Utama Aset (Cover / Thumbnail Privat)**
   - Setiap aset (Kendaraan, Properti, Elektronik & Garansi) memiliki 1 foto utama opsional yang dapat diunggah saat mendaftarkan aset baru maupun diganti atau dihapus kapan saja di halaman detail aset.
   - Mendukung kamera HP langsung maupun galeri dengan kompresi gambar otomatis di browser, disimpan secara privat di balik *signed URL* sementara, menampilkan placeholder ikon jika belum ada foto, serta otomatis dibersihkan ketika diganti atau aset dihapus.
   - Foto aset tampil langsung di **3 tempat**: kartu daftar aset, header detail aset, dan header halaman scan QR kendaraan, serta ikut disertakan dalam paket **Backup ZIP**.
2. **Upgrade Halaman Scan QR Kendaraan untuk Cek Riwayat Lengkap di HP**
   - Header kendaraan pada halaman QR menampilkan foto kendaraan, nama, nomor polisi, odometer terakhir, rata-rata konsumsi km/liter, serta kartu peringatan servis/ganti oli aktif.
   - Konten di bawah header dibagi menjadi **2 tab utama ramah HP**:
     1) **Catat Cepat**: Form langsung untuk mencatat servis berkala/ganti oli atau pengisian BBM baru beserta foto nota kamera HP.
     2) **Riwayat Lengkap**: Menampilkan seluruh riwayat servis dan pengisian BBM (bukan hanya 3 data terakhir) dengan kotak pencarian (sparepart, oli, bengkel, SPBU, catatan), filter sub-tab (`Semua`, `Servis`, `BBM`, `Dokumen`), rincian item & biaya, tombol pratinjau foto nota privat, serta daftar ringkas dokumen kendaraan non-Brankas (misal STNK & tanggal jatuh tempo pajak) dengan tautan cepat ke Bantex Dokumen.

## User Stories

1. Sebagai Anggota Keluarga, saya ingin mengunggah foto kendaraan, rumah, atau perangkat elektronik saat menambahkan aset baru, sehingga aset tersebut langsung mudah dikenali secara visual.
2. Sebagai Anggota Keluarga, saya ingin langsung melihat thumbnail foto aset di daftar aset keluarga, sehingga saya dapat membedakan motor Vario dengan kendaraan atau barang lain dalam sekali lihat di HP.
3. Sebagai Anggota Keluarga, saya ingin melihat placeholder ikon rapi pada aset yang belum memiliki foto, sehingga tata letak kartu aset tetap seragam.
4. Sebagai Anggota Keluarga, saya ingin mengganti atau menghapus foto utama aset kapan saja dari halaman detail aset menggunakan kamera HP atau galeri, sehingga foto aset selalu akurat.
5. Sebagai Anggota Keluarga, saya ingin foto aset otomatis dikompresi di HP sebelum diunggah, sehingga proses upload tetap cepat dan hemat kuota penyimpanan.
6. Sebagai Anggota Keluarga, saya ingin foto aset disimpan secara privat dan hanya dapat dibuka melalui sesi keluarga yang login dengan *signed URL*, sehingga foto rumah atau kendaraan tidak bocor ke publik.
7. Sebagai Admin Keluarga, saya ingin file foto aset lama otomatis terhapus dari penyimpanan saat diganti atau ketika aset dihapus, sehingga kuota penyimpanan tidak penuh oleh file yatim.
8. Sebagai Admin Keluarga, saya ingin foto utama setiap aset ikut disertakan ke dalam arsip Export Backup ZIP keluarga, sehingga cadangan offline selalu lengkap.
9. Sebagai Anggota Keluarga yang memindai stiker QR kendaraan di bengkel, saya ingin melihat foto kendaraan di bagian atas layar, sehingga saya langsung yakin memindai stiker kendaraan yang tepat.
10. Sebagai Anggota Keluarga di halaman QR, saya ingin berpindah mudah antara tab **Catat Cepat** dan tab **Riwayat Lengkap** dengan satu ketukan ibu jari di HP, sehingga saya bisa mencatat transaksi baru maupun mengecek riwayat lama dari layar yang sama.
11. Sebagai Anggota Keluarga di tab **Riwayat Lengkap** halaman QR, saya ingin melihat seluruh riwayat servis dan BBM tanpa terpotong batas 3 data terakhir, sehingga riwayat penggantian sparepart berbulan-bulan lalu tetap bisa diperiksa.
12. Sebagai Anggota Keluarga di bengkel, saya ingin mengetik kata kunci di kotak pencarian riwayat (misalnya `"vanbelt"`, `"kampas"`, `"AHASS"`, `"Pertamax"`), sehingga saya langsung tahu kapan terakhir sparepart tersebut diganti beserta harganya.
13. Sebagai Anggota Keluarga, saya ingin memfilter tampilan riwayat berdasarkan kategori (`Semua`, `Servis`, `BBM`, `Dokumen`), sehingga daftar terasa fokus di layar HP yang sempit.
14. Sebagai Anggota Keluarga, saya ingin membuka pratinjau foto nota bengkel atau struk BBM langsung dari halaman QR lewat tautan aman sementara, sehingga saya dapat mencocokkan bukti transaksi saat berdiskusi dengan mekanik.
15. Sebagai Anggota Keluarga di jalan atau samsat, saya ingin melihat daftar ringkas dokumen non-Brankas milik kendaraan tersebut (seperti STNK dan jatuh tempo pajak) beserta tombol buka cepat di tab riwayat QR, sehingga saya bisa mengecek tanggal pajak tanpa pindah menu terlebih dahulu.
16. Sebagai Anggota Keluarga maupun Admin yang membuka halaman QR saat Brankas terkunci, saya ingin dokumen Brankas dan dokumen pribadi anggota lain tetap tersembunyi dari daftar dokumen QR, sehingga kerahasiaan arsip tetap terjaga.

## Implementation Decisions

- **Skema & Penyimpanan Foto Utama Aset**:
  - Entitas aset diperluas dengan field opsional penyimpan referensi foto (`photoStorageKey`, `photoFileName`, `photoMimeType`).
  - Pembuatan aset baru menerima baik payload JSON maupun `multipart/form-data` agar pengguna dapat melampirkan foto langsung saat mendaftarkan aset, sementara endpoint khusus foto aset melayani `POST` (unggah/ganti foto) dan `DELETE` (hapus foto) bagi anggota keluarga yang terautentikasi.
  - Endpoint foto aset memvalidasi tipe MIME gambar (JPEG/PNG/WebP), membatasi ukuran berkas, menghapus foto fisik sebelumnya jika ada saat mengganti atau menghapus aset, serta mencatat aktivitas perubahan aset secara aman.
  - Mekanisme *signed URL* file privat diperluas untuk mendukung jenis `asset_photo` agar pratinjau foto di daftar aset, header detail aset, dan halaman QR tetap terautentikasi dan terlindungi dari akses anonim.
  - Fitur Export Backup ZIP diperluas untuk menyertakan berkas foto setiap aset pada folder cadangan aset yang sesuai.

- **Perluasan Endpoint & Antarmuka Halaman Scan QR Kendaraan**:
  - Endpoint resolusi stiker QR kendaraan tetap mewajibkan sesi login keluarga dan mengembalikan: profil aset termasuk `photoUrl` bertanda tangan, ringkasan odometer/biaya, peringatan perawatan aktif, seluruh daftar `serviceLogs` (terurut terbaru lengkap dengan `receiptUrl` sementara bila ada), seluruh `fuelLogs` (terurut terbaru lengkap dengan `kmPerLiter` dan `receiptUrl` sementara), serta `documents` kendaraan yang difilter menggunakan aturan akses baca dokumen yang berlaku (tidak membocorkan dokumen Brankas atau dokumen `owner_only` milik anggota lain).
  - Halaman detail aset dan daftar aset tetap menjaga kompatibilitas tipe dengan memperkaya objek aset di API daftar/detail dengan `photoUrl`.
  - Antarmuka halaman QR menggunakan pola 2 tab mobile (`Catat Cepat` dan `Riwayat Lengkap`) di bawah header ringkas kendaraan (foto, plat, odometer, konsumsi rata-rata, dan peringatan servis).
  - Tab **Riwayat Lengkap** melakukan pencarian lokal instan di sisi klien atas nama bengkel, SPBU, catatan, kategori servis, dan daftar nama item sparepart, menyediakan sub-filter (`Semua`, `Servis`, `BBM`, `Dokumen`), menampilkan pratinjau foto nota dalam panel atau modal ramah mobile, dan menautkan dokumen kendaraan ke halaman detail dokumen terkait.

## Testing Decisions

- Pengujian difokuskan pada perilaku eksternal dan kontrak keamanan melalui *seam* API route dan store repositori (mengikuti pola pengujian Vitest pada `tests/`):
  1. **Seam Foto Utama Aset**: menguji unggah foto saat pembuatan aset maupun melalui endpoint foto aset; memverifikasi foto tersaji melalui *signed URL* terautentikasi dan menolak akses anonim (`401`); memastikan file fisik lama terhapus ketika foto diganti, dihapus lewat `DELETE`, atau ketika aset dihapus; serta memastikan file foto aset ikut berada di dalam bundel Backup ZIP.
  2. **Seam Resolusi QR & Riwayat Lengkap**: membuat kendaraan berfoto dengan lebih dari 3 riwayat servis (termasuk item sparepart & foto nota) dan lebih dari 3 riwayat BBM plus beberapa dokumen terkait (`family_shared`, `owner_only` anggota lain, dan `vault_only`); memverifikasi endpoint resolusi QR mengembalikan `photoUrl` yang bisa dibuka, seluruh riwayat servis/BBM lengkap beserta `receiptUrl` valid, serta hanya menyertakan dokumen kendaraan yang berhak diakses pemindai.

## Out of Scope

- Galeri multi-foto per satu aset (dibatasi 1 foto utama per aset untuk menjaga kesederhanaan UI mobile).
- Pengaksesan halaman QR kendaraan secara publik tanpa login anggota keluarga.
- Pengeditan atau penghapusan entri riwayat servis/BBM secara langsung dari halaman Catat Cepat QR (tetap dilakukan dari halaman detail aset lengkap oleh Admin).

## Further Notes

- Semua unggahan foto baru di klien menggunakan utilitas kompresi gambar sebelum dikirim agar cepat di jaringan seluler.
- Seluruh kontrol baru mematuhi palet *Warm Archival Binder*, ukuran target sentuh minimal `44px`, nol overflow horizontal di layar kecil, dan bebas karakter em-dash.
