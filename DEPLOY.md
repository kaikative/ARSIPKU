# Panduan Deploy ARSIPKU ke Vercel + Neon PostgreSQL + Cloudflare R2 (Gratis & Awet)

Kombinasi **Vercel Hobby (Gratis)** + **Neon PostgreSQL (Gratis 500 MB)** + **Cloudflare R2 (Gratis 10 GB, \$0 Egress)** dirancang agar berjalan jangka panjang tanpa khawatir database pause otomatis setiap minggu.

---

## Langkah 1: Siapkan Database di Neon PostgreSQL
1. Daftar atau masuk ke [neon.tech](https://neon.tech) menggunakan akun GitHub/Google.
2. Klik **Create Project**, pilih region terdekat (**Singapore / `ap-southeast-1`**) agar koneksi dari Indonesia dan Vercel cepat.
3. Salin **Connection String** (Pooled / Direct PostgreSQL URL, bentuknya `postgresql://neondb_owner:...@...-pooler.ap-southeast-1.aws.neon.tech/neondb?sslmode=require`).
4. Tidak perlu menjalankan migrasi SQL manual: saat pertama kali aplikasi dijalankan dengan `DATABASE_URL` terisi, ARSIPKU otomatis membuat tabel `arsipku_state` dan mengisi 8 kategori standar Indonesia secara aman.

---

## Langkah 2: Siapkan Object Storage (Pilih Salah Satu)

### Opsi A: Neon Object Storage (Otomatis Terhubung via `neon init`)
Jika Anda sudah menjalankan `neon init` pada proyek Neon Anda, bucket privat **`uploads`** dan kredensial S3-nya (`AWS_ENDPOINT_URL_S3`, `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `AWS_REGION`) otomatis ditarik ke `.env.local` dan siap langsung dipakai oleh ARSIPKU tanpa setup Cloudflare.

### Opsi B: Cloudflare R2 (10 GB Gratis, \$0 Egress)
1. Masuk ke [dash.cloudflare.com](https://dash.cloudflare.com), buka menu **R2 Object Storage**.
2. Aktifkan R2 (membutuhkan verifikasi kartu debit/kredit online atau PayPal; tetap **\$0/bulan** selama pemakaian <= 10 GB dan tidak memakai akses publik berlebihan).
3. Klik **Create bucket**, beri nama misalnya `arsipku-private` (biarkan akses publik **OFF / Private** karena seluruh file disajikan lewat *signed URL* terautentikasi `/api/files/[token]`).
4. Buka **R2 -> Manage R2 API Tokens -> Create API Token**:
   - Permission: **Object Read & Write** hanya pada bucket `arsipku-private`.
   - Catat **Account ID**, **Access Key ID**, dan **Secret Access Key**.

---

## Langkah 3: Deploy ke Vercel
1. Push repository project ini ke GitHub Anda.
2. Buka [vercel.com](https://vercel.com), klik **Add New -> Project**, lalu import repo ARSIPKU.
3. Pada bagian **Environment Variables**, masukkan variabel berikut (mengacu pada `.env.example`):
   - `ARSIPKU_SESSION_SECRET`: string acak minimal 32 karakter (`openssl rand -hex 32`)
   - `CRON_SECRET`: string acak minimal 24 karakter untuk keamanan cron harian
   - `DATABASE_URL`: Connection String dari Neon PostgreSQL
   - Untuk Storage, pilih **Opsi B Cloudflare R2** (`R2_ACCOUNT_ID`, `R2_BUCKET_NAME`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`) **atau Opsi A Neon Object Storage** (`AWS_ENDPOINT_URL_S3`, `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `AWS_REGION`, opsional `S3_BUCKET_NAME=uploads`)
   - *(Opsional)* `GEMINI_API_KEY`, `RESEND_API_KEY`, `EMAIL_FROM`, `TELEGRAM_BOT_TOKEN`
4. Klik **Deploy**. File `vercel.json` otomatis menjadwalkan pengingat jatuh tempo harian ke `/api/cron/reminders` setiap pukul 08:00 WIB (`0 1 * * *` UTC).

---

## Langkah 4: Setup Awal Akun Keluarga
1. Buka URL domain Vercel Anda (HTTPS otomatis aktif -> **Install PWA ke Layar Utama HP** langsung aktif di Chrome Android & Safari iOS).
2. Buat akun **Admin Keluarga** pertama pada halaman `/login` (fitur *First-Run Bootstrap* hanya aktif saat belum ada anggota di database).
3. Buka menu **Brankas Utama (`/brankas`)** untuk menetapkan PIN 6 digit pertama, lalu undang anggota keluarga lain melalui menu **Anggota Keluarga (`/keluarga`)**.

---

## Mode Lokal (Dev / Testing)
- Biarkan `DATABASE_URL` dan variabel `R2_*` **kosong** di lingkungan lokal Anda: ARSIPKU otomatis menggunakan penyimpanan file lokal `.arsipku-data/` sehingga seluruh fitur dan 30+ pengujian otomatis tetap berjalan cepat tanpa internet.
