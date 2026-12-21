# SIM-OK BROS HOSPITAL

Sistem Informasi Manajemen Booking Kamar Operasi — RSU Bali Royal (BROS Hospital).

Proyek ini terdiri dari **dua bagian terpisah** yang dijalankan bersama:

| Folder | Isi | Teknologi |
|---|---|---|
| [`backend/`](backend/) | API & seluruh akses database | Node.js · Express · Drizzle ORM · PostgreSQL |
| [`frontend/`](frontend/) | Antarmuka petugas unit & kamar operasi | React 19 · Vite · Tailwind CSS |

Keduanya dikelola sebagai **npm workspaces**, jadi cukup satu kali `npm install` di
folder akar dan satu perintah untuk menjalankan semuanya.

> Rancangan lengkap — aturan bisnis, skema database, dan kontrak API — ada di
> [`PRD.md`](PRD.md). Berkas ini hanya menjelaskan cara memasang & menjalankan.

---

## 1. Yang perlu disiapkan

| Kebutuhan | Versi minimal | Cara memeriksa |
|---|---|---|
| Node.js | 20.19 | `node --version` |
| PostgreSQL | 14 (diuji di 18.4) | `psql --version` |

PostgreSQL harus punya ekstensi `pgcrypto`, `btree_gist`, `citext`, dan `unaccent`
— semuanya bagian dari paket `postgresql-contrib` standar.

---

## 2. Pemasangan pertama kali

```bash
# 1. Pasang seluruh dependensi (backend + frontend sekaligus)
npm install

# 2. Buat database
psql -U postgres -c "CREATE DATABASE simok OWNER postgres;"
psql -U postgres -c "ALTER DATABASE simok SET timezone = 'Asia/Makassar';"

# 3. Isi konfigurasi koneksi
cp backend/.env.example backend/.env
#    lalu sunting DATABASE_URL di backend/.env

# 4. Bangun tabel & isi data awal
npm run setup
```

### Menulis `DATABASE_URL`

```
postgres://PENGGUNA:PASSWORD@HOST:PORT/NAMA_DATABASE
```

**Karakter khusus di dalam password wajib di-URL-encode**, kalau tidak koneksi
gagal dengan pesan yang menyesatkan:

| Karakter | Ditulis |
|:---:|:---:|
| `@` | `%40` |
| `:` | `%3A` |
| `/` | `%2F` |
| `#` | `%23` |
| `%` | `%25` |

Contoh — bila password aslinya `rahasia@123`:

```bash
DATABASE_URL=postgres://postgres:rahasia%40123@localhost:5432/simok
```

> Jangan pernah menuliskan password sungguhan di `README.md` maupun
> `.env.example` — keduanya ikut ter-commit ke repositori. Password asli hanya
> boleh ada di `backend/.env`, yang sudah masuk daftar `.gitignore`.

Periksa koneksinya kapan saja lewat <http://localhost:3001/api/health>.

### Apa yang dilakukan `npm run setup`

Menjalankan migrasi SQL, lalu menanam data referensi (4 kamar, 12 unit,
11 spesialisasi, 4 penjamin), 8 DPJP, dan 5 akun unit. Tabel `bookings` dan
`booking_status_history` dibiarkan kosong pada instalasi baru. Seed tidak menghapus booking yang sudah ada.

### Pengaturan data master (Admin)

Menu **Administrasi → Pengaturan** menyediakan tambah, edit, hapus, pencarian,
dan aktif/nonaktif untuk Unit, Spesialisasi, Penjamin, serta Kamar Operasi.
Semua endpoint `/api/master/:jenis` dibatasi untuk admin. Data yang masih
dirujuk oleh booking, akun, atau DPJP tidak dapat dihapus; gunakan nonaktifkan.
Perubahan dicatat dalam audit log. Kode kamar tetap setelah dibuat, sedangkan
nama, layanan, warna, jam mulai yang tersedia (07–21), dan urutan dapat diedit.
Kamar nonaktif tetap tampil dalam rekap riwayat, tetapi tidak dapat dipilih
untuk booking baru.

Tes akses dan validasi API: `node --test backend/test/master.test.js`.

Di akhir proses, **password tiap akun dicetak satu kali** — catat sekarang, karena
password hanya disimpan dalam bentuk hash di database:

```
======================================================================
  KREDENSIAL AKUN AWAL — DICETAK SEKALI, SIMPAN SEKARANG
======================================================================
  admin@gmail.com          123456             [ADMIN]
  poli.bedah@gmail.com     123456
  ...
```

Daftar lengkap akun & peringatan keamanannya ada di [§5](#5-akun--role-akses).

---

## 3. Menjalankan

```bash
npm run dev
```

Satu perintah ini menjalankan keduanya:

| Bagian | Alamat |
|---|---|
| Frontend (Vite) | <http://localhost:5173> ← **buka ini di browser** |
| Backend (API) | <http://localhost:3001> |

Permintaan ke `/api/*` dari frontend diteruskan otomatis ke backend lewat proxy
Vite, sehingga saat pengembangan pun keduanya tampak berada di satu alamat —
penting agar cookie sesi `httpOnly; SameSite=Strict` tetap terkirim persis
seperti di produksi.

Mau menjalankan terpisah di dua terminal?

```bash
npm run dev:backend     # hanya API
npm run dev:frontend    # hanya antarmuka
```

---

## 4. Daftar perintah

Semua dijalankan dari folder akar:

| Perintah | Fungsi |
|---|---|
| `npm run dev` | Jalankan backend + frontend bersamaan (untuk pengembangan) |
| `npm run dev:backend` | Jalankan API saja |
| `npm run dev:frontend` | Jalankan antarmuka saja |
| `npm run build` | Bangun frontend untuk produksi → `frontend/dist/` |
| `npm start` | Jalankan mode produksi: satu proses melayani API **dan** hasil build |
| `npm run setup` | `db:migrate` + `db:seed` sekaligus, tanpa booking contoh |
| `npm run db:migrate` | Terapkan migrasi SQL yang belum dijalankan |
| `npm run db:seed` | Isi data referensi, DPJP, dan akun unit |
| `npm run db:seed -- --force` | Paksa seed walau database sudah berisi |
| `npm run db:reset -- --yes` | **Hapus seluruh tabel & data** (pengembangan saja) |
| `npm run akun -- <perintah>` | Kelola akun & role akses dari terminal (lihat §5) |
| `npm run lint` | Periksa gaya kode backend & frontend |

### Memasang di server RS (produksi)

Untuk deployment menggunakan Dockerfile di Coolify, ikuti
[panduan deployment Coolify](DEPLOY-COOLIFY.md).

```bash
npm install
npm run build          # hasilnya di frontend/dist/
NODE_ENV=production npm start
```

Dalam mode produksi, backend sekaligus menyajikan `frontend/dist`, jadi hanya ada
**satu proses dan satu port** — tidak perlu proxy maupun Vite.

---

## 5. Akun & role akses

### Dua peran

| Peran | Yang bisa dilakukan |
|---|---|
| `unit` | Melihat seluruh jadwal, membuat booking, mengubah status tindakan |
| `admin` | Semua di atas **+** kelola master DPJP, kelola akun unit, hapus booking |

Peran disimpan di kolom `users.role` (tipe ENUM `user_role`). Matriks hak akses
lengkapnya ada di [PRD 3.2](PRD.md).

### Akun bawaan hasil seed

`npm run db:seed` membuat 5 akun sesuai PRD 11.6 — satu Admin dan empat unit:

| Email | Password | Unit | Peran |
|---|---|---|---|
| `admin@gmail.com` | `123456` | Instalasi Bedah Sentral (OK) | **admin** |
| `poli.bedah@gmail.com` | `123456` | Poli Bedah Umum | unit |
| `poli.obgyn@gmail.com` | `123456` | Poli Obsgyn | unit |
| `igd@gmail.com` | `123456` | IGD (Instalasi Gawat Darurat) | unit |
| `rawat.inap@gmail.com` | `123456` | Rawat Inap / Bangsal | unit |

Password seragam `123456` itu berlaku karena `SEED_PASSWORD=123456` disetel di
`backend/.env`. Password tetap tidak pernah disimpan dalam bentuk terbaca —
hanya hash scrypt (`backend/src/lib/password.js`), jadi tidak bisa ditampilkan
ulang dari database.

> ### ⚠️ Sebelum dipasang di server RS
>
> Kombinasi berikut **hanya layak untuk demo & pengembangan**, bukan untuk sistem
> yang memuat data rekam medis pasien:
>
> | Di `backend/.env` | Sekarang | Untuk produksi |
> |---|---|---|
> | `SEED_PASSWORD` | `123456` | **hapus barisnya** — seed akan membuat password acak kuat per akun |
> | `MIN_PASSWORD_LENGTH` | `6` | **12** (sesuai PRD) |
> | Domain email | `@gmail.com` | domain internal RS — PRD 12.8 masih menunggu keputusan bagian IT |
>
> Alasannya: `123456` ada di urutan teratas semua daftar password bocor, dan
> satu password yang sama untuk semua akun menghapus makna jejak audit — tidak
> ada lagi cara membuktikan siapa yang sebenarnya menginput sebuah jadwal.

### Mengelola akun dari terminal

Antarmuka web hanya bisa mengelola akun **setelah** login sebagai Admin. Untuk
memasang Admin pertama di server RS, atau memulihkan akses ketika password Admin
hilang, gunakan perkakas berikut:

```bash
# Lihat semua akun, peran, status, dan login terakhirnya
npm run akun -- list

# Lihat daftar unit asal yang sah (nilai untuk --unit)
npm run akun -- unit

# Tambah akun unit — password acak dibuat & dicetak sekali
npm run akun -- tambah poli.mata@gmail.com \
  --nama "Ns. Putu Ariani, A.Md.Kep" --unit "Poli Mata"

# Tambah akun Admin dengan password ditentukan sendiri
npm run akun -- tambah kepala.ok@gmail.com \
  --nama "dr. Sari Dewanti, Sp.An" \
  --unit "Instalasi Bedah Sentral (OK)" --role admin --password "..."

# Setel ulang password (seluruh sesi login akun itu ikut dicabut)
npm run akun -- password admin@gmail.com

# Ubah peran
npm run akun -- role poli.bedah@gmail.com admin

# Matikan / nyalakan akses tanpa menghapus akun
npm run akun -- nonaktifkan igd@gmail.com
npm run akun -- aktifkan igd@gmail.com
```

Beberapa hal yang dijaga sistem:

- **Selalu ada minimal satu Admin aktif.** Ditegakkan oleh trigger database, jadi
  berlaku baik lewat web, terminal, maupun `psql` langsung.
- **Email unik tanpa peduli huruf besar/kecil** (kolom `citext`).
- **Akun yang dinonaktifkan langsung kehilangan sesi login aktifnya** — tidak
  perlu menunggu cookie-nya kedaluwarsa.
- **Perkakas ini sengaja tidak punya perintah hapus.** Akun yang pernah membuat
  booking terikat jejak audit (`bookings.created_by`); menonaktifkan jauh lebih
  aman daripada menghapus. Penghapusan tetap tersedia lewat antarmuka Admin
  untuk akun yang belum pernah membuat booking.

---

## 6. Struktur folder

```
sim-ok/
├── package.json              ← workspaces + perintah gabungan
├── PRD.md                    ← rancangan lengkap sistem
│
├── backend/
│   ├── .env                  ← kredensial database (TIDAK di-commit)
│   ├── .env.example
│   └── src/
│       ├── index.js          ← aplikasi Express & penanganan galat
│       ├── env.js            ← pembacaan konfigurasi
│       ├── db/
│       │   ├── schema.js     ← skema Drizzle ORM (dipakai untuk query)
│       │   ├── sql/
│       │   │   └── 001_init.sql   ← DDL: SUMBER KEBENARAN struktur database
│       │   ├── migrate.js    ← pelari migrasi
│       │   ├── seed.js       ← data awal
│       │   ├── reset.js      ← hapus total (dev)
│       │   └── index.js      ← koneksi & instance Drizzle
│       ├── lib/              ← password, sesi, galat, penerjemah referensi
│       ├── middleware/       ← autentikasi & otorisasi
│       └── routes/           ← auth · bookings · users · dpjp · referensi
│
└── frontend/
    ├── index.html
    ├── vite.config.js        ← proxy /api -> backend
    └── src/
        ├── main.jsx
        ├── App.jsx           ← kerangka: sesi, pemuatan data, navigasi tab
        ├── lib/
        │   ├── api.js        ← satu-satunya pintu ke backend
        │   ├── referensi.js  ← context data referensi
        │   └── waktu.js      ← pembantu tanggal, jam & slot
        ├── components/       ← komponen kecil yang dipakai berulang
        └── views/            ← satu berkas per layar
```

### Dua catatan penting soal database

1. **DDL ada di `backend/src/db/sql/001_init.sql`, bukan di skema Drizzle.**
   Berkas SQL memuat hal-hal yang tidak bisa diungkapkan ORM: constraint
   `EXCLUDE USING gist` anti-bentrok, kolom turunan `tsrange`, trigger, dan view.
   `schema.js` adalah cerminannya agar query ditulis aman lewat Drizzle.
   **Bila menambah atau mengubah kolom, ubah KEDUA berkas.**

2. **Migrasi yang sudah diterapkan tidak boleh disunting.** Pelari migrasi
   mencatat checksum tiap berkas; kalau isinya berubah, ia memberi peringatan.
   Untuk perubahan skema, buat berkas baru `002_*.sql`, `003_*.sql`, dan
   seterusnya.

---

## 7. Pengamanan slot bentrok

Bagian terpenting sistem ini bukan di kode aplikasi, melainkan satu constraint di
database:

```sql
ALTER TABLE bookings
  ADD CONSTRAINT bookings_tidak_boleh_bentrok
  EXCLUDE USING gist (room_id WITH =, rentang_waktu WITH &&)
  WHERE (status <> 'Dibatalkan');
```

Backend sengaja **tidak** memeriksa bentrok sebelum menyimpan — pemeriksaan
semacam itu tetap meninggalkan celah bila dua petugas menekan "Simpan" nyaris
bersamaan. Data langsung dikirim ke PostgreSQL dan database yang memutuskan;
permintaan yang kalah menerima HTTP `409` dengan pesan yang menyebut pasien dan
jam pembentroknya.

Perilaku ini sudah diuji: dari 5 permintaan yang dilepas benar-benar bersamaan
untuk kamar dan jam yang sama, tepat **satu** yang tersimpan.

---

## 8. Bila ada masalah

| Gejala | Kemungkinan penyebab |
|---|---|
| Halaman menampilkan "Data tidak dapat dimuat" | Backend mati, atau PostgreSQL tidak bisa dihubungi. Cek <http://localhost:3001/api/health> |
| `DATABASE_URL belum disetel` | `backend/.env` belum dibuat — salin dari `.env.example` |
| `extension "btree_gist" is not available` | Paket `postgresql-contrib` belum terpasang |
| `getaddrinfo ENOTFOUND ...` | Karakter khusus di password belum di-URL-encode — lihat §2 |
| `password authentication failed` | Pengguna/password pada `DATABASE_URL` salah |
| Lupa password Admin | `npm run akun -- password admin@gmail.com` |
| Tidak ada Admin aktif sama sekali | `npm run akun -- role <email> admin` lalu `npm run akun -- aktifkan <email>` |
| Terkunci setelah 5 kali salah password | Dibatasi 15 menit per email (PRD 6.3). Tunggu, atau restart backend |
