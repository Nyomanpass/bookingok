# Deployment SIM-OK ke Coolify

Dockerfile di akar repositori membangun React/Vite, lalu menjalankan Express
beserta frontend hasil build dalam satu container. Image akhir memakai Node.js 22,
dependensi produksi backend, pengguna non-root, dan health check `/api/health`.
PostgreSQL dijalankan sebagai resource terpisah.

## 1. Siapkan PostgreSQL

Buat resource PostgreSQL di Coolify dengan database `simok`, persistent storage,
dan backup. Pastikan aplikasi dapat mengakses database melalui jaringan internal.
Gunakan alamat koneksi internal database, bukan `localhost` (yang menunjuk ke
container aplikasi sendiri). PostgreSQL perlu menyediakan ekstensi `pgcrypto`,
`btree_gist`, `citext`, dan `unaccent`; pengguna migrasi harus boleh memasangnya.

## 2. Hubungkan repositori

Buat aplikasi dari repositori Git proyek ini dengan pengaturan:

| Pengaturan | Nilai |
| --- | --- |
| Build Pack / Build strategy | `Dockerfile` |
| Base Directory | `/` |
| Dockerfile Location | `/Dockerfile` |
| Docker Build Target | Kosong (stage akhir: `runtime`) |
| Ports Exposes | `3001` |
| Domain | Domain aplikasi dengan HTTPS |

Biarkan perintah build/start mengikuti Dockerfile. Tidak perlu menjalankan Vite,
menambahkan Nginx, atau membuka port database ke internet. Jika memakai pengaturan
domain dengan port tujuan, gunakan `https://domain-anda:3001`; port publik tetap
HTTPS melalui proxy Coolify.

## 3. Environment variables

Tambahkan variabel berikut sebagai **runtime environment variables** di Coolify:

```dotenv
DATABASE_URL=postgresql://PENGGUNA:PASSWORD_ENCODED@HOST_INTERNAL:5432/simok
NODE_ENV=production
PORT=3001
TZ_APP=Asia/Makassar
MIN_PASSWORD_LENGTH=12
SESSION_COOKIE_NAME=simok_sid
SESSION_TTL_SECONDS=28800
```

Ganti placeholder koneksi sesuai resource PostgreSQL. URL-encode karakter khusus
pada password. `DATABASE_URL` tidak diperlukan saat build. File `.env` lokal
dikecualikan dari build context, sehingga konfigurasi lokal tidak masuk image.
Jangan set `SEED_PASSWORD` di produksi agar seed membuat password acak per akun.
Gunakan HTTPS karena cookie sesi produksi memiliki atribut `Secure`.

## 4. Deploy dan inisialisasi database

Klik **Deploy**. Setelah container berjalan, buka Terminal aplikasi di Coolify dan
jalankan dari `/app`:

```sh
npm run db:migrate
npm run db:seed
```

Jalankan seed hanya pada pemasangan pertama untuk mengisi data referensi dan akun
awal. Simpan password acak yang dicetak terminal di tempat aman. Aplikasi belum
siap dipakai sebelum kedua perintah selesai. Health check hanya memeriksa koneksi
database, bukan kelengkapan tabel atau akun.

Pada pembaruan yang membawa migrasi baru, backup database dan jalankan
`npm run db:migrate` dari container yang memuat kode baru pada jendela pemeliharaan.
Migrasi dan seed sengaja tidak dijalankan otomatis setiap container restart.
Jangan menjalankan `db:reset` pada database produksi.

## 5. Health check dan verifikasi

Nonaktifkan override Healthcheck pada dashboard Coolify untuk memakai
`HEALTHCHECK` bawaan Dockerfile. Pemeriksaan ini menggunakan Node.js sehingga
tidak memerlukan `curl` atau `wget`. Jika ingin override, gunakan tipe CMD dengan
perintah yang sama seperti Dockerfile; HTTP check dashboard memerlukan curl/wget
yang tidak disertakan dalam image ini.

Pastikan `https://domain-anda/api/health` mengembalikan `ok: true`, lalu buka
halaman utama dan uji login. Jika tidak sehat, periksa `DATABASE_URL`, jaringan
internal, dan log aplikasi. Data aplikasi disimpan di PostgreSQL; container
aplikasi tidak membutuhkan volume tersendiri.

## Build manual (opsional)

```sh
docker build -t sim-ok .
docker run --rm --name sim-ok --env-file /path/ke/production.env -p 3001:3001 sim-ok
```

File environment produksi berada di luar repositori dan harus berisi konfigurasi
runtime di atas. Database harus dapat dijangkau dari container.

Referensi: [Dockerfile di Coolify](https://coolify.io/docs/applications/builds/dockerfile)
dan [Health checks](https://coolify.io/docs/applications/configuration/health-checks).
