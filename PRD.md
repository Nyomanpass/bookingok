# PRD — SIM-OK BROS Hospital
### Sistem Informasi Manajemen Booking Kamar Operasi

| | |
|---|---|
| **Versi dokumen** | 1.0 |
| **Tanggal** | 18 Desember 2026 |
| **Status** | Draft untuk implementasi versi produksi |
| **Basis dokumen** | Hasil *reverse engineering* prototipe `Sistem Booking Kamar Operasi (SIM-OK) (3).jsx` (4.273 baris, React single-file) |
| **Target teknologi** | React (frontend) · Node.js + Express (backend) · PostgreSQL (database) |

---

## Daftar Isi

1. [Ringkasan Produk](#1-ringkasan-produk)
2. [Status Prototipe vs Target Produksi](#2-status-prototipe-vs-target-produksi)
3. [Aktor & Hak Akses](#3-aktor--hak-akses)
4. [Model Domain & Aturan Bisnis](#4-model-domain--aturan-bisnis)
5. [Skema Database PostgreSQL](#5-skema-database-postgresql)
6. [Kontrak API](#6-kontrak-api)
7. [Alur Kerja Aplikasi](#7-alur-kerja-aplikasi)
8. [Temuan Kritis & Perbaikan Wajib](#8-temuan-kritis--perbaikan-wajib)
9. [Arsitektur Target](#9-arsitektur-target)
10. [Rencana Implementasi Bertahap](#10-rencana-implementasi-bertahap)
11. [Lampiran: Data Referensi](#11-lampiran-data-referensi)

---

## 1. Ringkasan Produk

### 1.1 Masalah yang Diselesaikan

Penjadwalan kamar operasi di RS umumnya masih memakai buku jadwal manual atau papan tulis di depan Instalasi Bedah Sentral. Akibatnya:

- **Bentrok slot** — dua unit memesan kamar & jam yang sama tanpa saling tahu.
- **Tidak ada visibilitas** — Poli Bedah tidak tahu OK 1 besok sudah penuh atau masih kosong.
- **Tidak ada jejak audit** — siapa yang memesan, kapan, atas nama DPJP siapa, tidak tercatat.
- **Rekap manual** — laporan utilisasi kamar per bulan harus dihitung tangan.

### 1.2 Solusi

Aplikasi web terpusat yang menjadi **satu-satunya sumber kebenaran** jadwal 4 kamar operasi (OK 1–OK 4). Setiap unit asal (Poli, IGD, Rawat Inap, ICU) memiliki akun sendiri, memesan slot lewat sistem, dan sistem menolak bentrok secara otomatis.

### 1.3 Ruang Lingkup

**Termasuk:**
- Booking slot kamar operasi berbasis jam (1 slot = 1 jam)
- Deteksi & penolakan bentrok jadwal otomatis
- Dashboard harian per kamar + kalender slot bulanan
- Pelacakan status tindakan (Terjadwal → Berlangsung → Selesai / Dibatalkan)
- Rekapitulasi & ekspor CSV untuk laporan
- Master data DPJP (dokter penanggung jawab pasien)
- Manajemen akun unit oleh Admin OK

**Tidak termasuk (di luar ruang lingkup v1):**
- Penjadwalan tim anestesi (prototipe secara eksplisit mengecualikan ini — lihat komentar baris 2409 `TANPA ANESTESI`)
- Integrasi SIMRS / rekam medis elektronik
- Manajemen stok instrumen & implan
- Billing / penagihan

---

## 2. Status Prototipe vs Target Produksi

### 2.1 Cara Kerja Prototipe Sekarang

Prototipe adalah **satu komponen React tanpa backend**. Seluruh data hidup di `localStorage` browser dalam 4 kunci:

| Kunci localStorage | Isi |
|---|---|
| `sim_ok_schedules_v3` | Seluruh data booking |
| `sim_ok_unit_users_v3` | Akun unit |
| `sim_ok_dpjp_master_v1` | Master DPJP |
| `sim_ok_current_user_v3` | Sesi login aktif |

Namun prototipe sudah menyiapkan **jalur hibrida** ke backend. Fungsi `apiRequest` (baris 771) mencoba memanggil `/api/*`; bila gagal, ia mengembalikan `null` dan aplikasi diam-diam jatuh ke `localStorage`:

```js
async function apiRequest(url, options = {}) {
  try {
    const res = await fetch(url, { headers: {'Content-Type':'application/json'}, ...options });
    const contentType = res.headers.get('content-type') || '';
    if (!contentType.includes('application/json')) return null;   // ← bukan JSON = anggap server tak ada
    const data = await res.json();
    if (!res.ok) {
      return { __apiError: true, status: res.status, error: data.error || 'Terjadi kesalahan server' };
    }
    return data;
  } catch {
    return null;                                                   // ← server mati = menyerah diam-diam
  }
}
```

**Implikasi penting untuk tim pengembang:** kontrak API sudah ditetapkan oleh prototipe. Backend produksi harus mengikuti 14 endpoint di [Bagian 6](#6-kontrak-api), bukan sebaliknya. Dengan begitu, frontend prototipe bisa langsung dipakai sebagai titik awal tanpa menulis ulang lapisan datanya.

### 2.2 Perbedaan Utama

| Aspek | Prototipe | Target Produksi |
|---|---|---|
| Penyimpanan | `localStorage` per browser | PostgreSQL terpusat |
| Berbagi data antar-unit | ❌ Tidak bisa | ✅ Semua unit lihat jadwal yang sama |
| Cegah bentrok | Validasi di browser saja | *Constraint* database (mustahil ditembus) |
| Password | Teks polos (`'123'`) | Hash Argon2id / bcrypt |
| Sesi login | Objek user di `localStorage` | Cookie `httpOnly` + JWT / session server |
| Jejak audit | Hanya nama penginput | Tabel riwayat lengkap + siapa mengubah status |
| ID booking | Dibuat browser, bisa tabrakan | Dibuat database, dijamin unik |
| Backup | Tidak ada | `pg_dump` terjadwal |

---

## 3. Aktor & Hak Akses

### 3.1 Peran

Prototipe mengenal **2 peran** (baris 867: `const isAdmin = currentUser?.role === 'admin'`).

| Peran | Siapa | Deskripsi |
|---|---|---|
| `admin` | Instalasi Bedah Sentral (OK) | Pengelola kamar operasi. Akses penuh termasuk master data. |
| `unit` | Poli, IGD, Rawat Inap, ICU | Unit pengirim pasien. Bisa memesan & melihat, tidak bisa mengelola master data. |

### 3.2 Matriks Hak Akses

| Kemampuan | `admin` | `unit` | Catatan implementasi |
|---|:---:|:---:|---|
| Login | ✅ | ✅ | |
| Lihat dashboard & kalender semua kamar | ✅ | ✅ | Sengaja terbuka — transparansi antar-unit |
| Buat booking | ✅ | ✅ | |
| Lihat rekap & ekspor CSV | ✅ | ✅ | |
| Ubah status tindakan | ✅ | ⚠️ | **Lihat temuan T-05** — prototipe mengizinkan semua |
| Hapus booking | ✅ | ⚠️ | **Lihat temuan T-05** — prototipe mengizinkan semua |
| Kelola Master DPJP | ✅ | ❌ | Tab disembunyikan + dicek di handler |
| Kelola Akun Unit | ✅ | ❌ | Tab disembunyikan + dicek di handler |

> **Keputusan yang dibutuhkan dari pihak RS:** Bolehkah perawat poli menandai operasi "Selesai" atau menghapus booking unit lain? Prototipe mengizinkan tanpa batas. PRD ini **merekomendasikan pembatasan** (lihat T-05).

### 3.3 Aturan Perlindungan Akun

Dua aturan ditemukan di prototipe dan **wajib dipertahankan**:

1. Admin tidak dapat menonaktifkan akun yang sedang ia pakai login (baris 1058).
2. Admin tidak dapat menghapus akun yang sedang ia pakai login (baris 1071).

> Perlu ditambahkan di produksi: sistem harus selalu menyisakan **minimal satu akun admin aktif**. Prototipe tidak mencegah admin terakhir menonaktifkan admin lain lalu terkunci dari sistem.

---

## 4. Model Domain & Aturan Bisnis

### 4.1 Entitas

```mermaid
erDiagram
    OPERATING_ROOMS ||--o{ BOOKINGS : "dipesan di"
    USERS ||--o{ BOOKINGS : "menginput"
    DPJP ||--o{ BOOKINGS : "bertanggung jawab"
    UNITS ||--o{ USERS : "menaungi"
    UNITS ||--o{ BOOKINGS : "asal pasien"
    BOOKINGS ||--o{ BOOKING_STATUS_HISTORY : "riwayat"
    PAYERS ||--o{ BOOKINGS : "penjamin"
    SPECIALTIES ||--o{ DPJP : "spesialisasi"
```

### 4.2 Aturan Slot Waktu

Inti sistem adalah model slot. Dari konstanta prototipe:

```js
const SLOT_HOURS = [7,8,9,10,11,12,13,14,15,16,17,18,19,20,21];  // baris 183
const DURATION_HOUR_OPTIONS = [1,2,3,4,5,6,7,8];                 // baris 185
```

| Aturan | Nilai | Sumber |
|---|---|---|
| **AB-01** Satuan slot | 1 slot = 1 jam penuh | Komentar baris 182 |
| **AB-02** Jam operasional | 07:00 – 21:00 | `SLOT_HOURS` |
| **AB-03** Slot per kamar per hari | 15 slot | `SLOT_HOURS.length` |
| **AB-04** Jumlah kamar | 4 (OK-1 … OK-4) | `OPERATING_ROOMS` |
| **AB-05** Kapasitas harian total | **60 slot** (4 × 15) | Baris 1740 |
| **AB-06** Durasi operasi | 1 – 8 jam | `DURATION_HOUR_OPTIONS` |
| **AB-07** Jam mulai hanya bilangan bulat | Menit selalu `:00` | `formatHour()` baris 382 |

Perhitungan jam selesai (baris 392):

```js
function getEndHour(startTime, durasiJam) {
  return parseStartHour(startTime) + Math.max(1, Number(durasiJam) || 1);
}
```

> **Celah yang harus ditutup:** prototipe **tidak memvalidasi** bahwa operasi selesai sebelum jam operasional berakhir. Booking mulai 21:00 durasi 8 jam diterima, berakhir pukul 05:00 keesokan hari. Produksi wajib menambah batasan `jam_mulai + durasi_jam <= 22`.

### 4.3 Aturan Deteksi Bentrok (paling kritis)

Ini logika terpenting dalam sistem. Dari baris 1169–1178:

```js
const conflict = schedules.find((item) => {
  if (item.tanggal !== newBooking.tanggal) return false;
  if (item.roomId !== newBooking.roomId) return false;
  if (item.status === 'Dibatalkan') return false;          // booking batal tidak memblokir slot
  const itemStart = parseStartHour(item.jamMulai);
  const itemEnd   = getEndHour(item.jamMulai, item.durasiJam);
  return startH < itemEnd && endH > itemStart;             // rumus tumpang-tindih interval
});
```

**AB-08 — Definisi bentrok:** Dua booking bentrok bila **dan hanya bila** ketiganya terpenuhi:
1. Tanggal sama, **dan**
2. Kamar operasi sama, **dan**
3. Rentang `[jamMulai, jamMulai + durasiJam)` saling tumpang-tindih

**AB-09 — Pengecualian:** Booking berstatus `Dibatalkan` **tidak** menempati slot. Slotnya kembali tersedia.

**AB-10 — Rentang setengah terbuka:** Operasi 08:00–10:00 **tidak** bentrok dengan 10:00–12:00. Jam akhir bersifat eksklusif (`startH < itemEnd && endH > itemStart`, bukan `<=`).

> ⚠️ **Ini harus pindah ke database.** Lihat temuan [T-02](#t-02--kondisi-balapan-race-condition-pada-pemesanan-slot).

### 4.4 Siklus Hidup Status

```mermaid
stateDiagram-v2
    [*] --> Terjadwal: booking dibuat
    Terjadwal --> Berlangsung: operasi dimulai
    Berlangsung --> Selesai: operasi selesai
    Terjadwal --> Dibatalkan: dibatalkan
    Berlangsung --> Dibatalkan: dihentikan
    Selesai --> [*]
    Dibatalkan --> [*]
```

**AB-11** — Booking baru selalu lahir berstatus `Terjadwal` (baris 1195).

**AB-12** — Tombol aksi cepat di UI hanya muncul untuk transisi maju (baris 2053–2068):
- Status `Terjadwal` → tombol **"Mulai"** (→ `Berlangsung`)
- Status `Berlangsung` → tombol **"Selesai"** (→ `Selesai`)

**AB-13** — Modal detail mengizinkan lompat ke status mana pun (baris 4238), termasuk mundur. Produksi sebaiknya membatasi ini sesuai diagram di atas.

### 4.5 Klasifikasi Operasi

**AB-14** — Dua jenis: `Elektif` (terencana) dan `Cito` (darurat/emergensi). `Cito` ditandai merah mencolok di seluruh UI (baris 751).

**AB-15** — OK 4 secara spesifik dialokasikan untuk *"THT, Mata & Bedah Cito"*, namun **tidak ada pemaksaan** di kode: operasi Cito boleh dijadwalkan di kamar mana pun. Spesialisasi kamar bersifat panduan, bukan aturan.

### 4.6 Aturan Validasi Formulir Booking

Dari baris 2520 dan handler terkait:

| Field | Wajib | Aturan |
|---|:---:|---|
| `tanggal` | ✅ | Format `YYYY-MM-DD` |
| `roomId` | ✅ | Salah satu dari OK-1…OK-4; default `OK-1` |
| `jamMulai` | ✅ | Dari `SLOT_HOURS`; default `08:00` |
| `durasiJam` | ✅ | 1–8; default `2` |
| `noRM` | ✅ | Tidak boleh kosong setelah `.trim()` |
| `namaPasien` | ✅ | Tidak boleh kosong setelah `.trim()` |
| `tindakan` | ✅ | Tidak boleh kosong setelah `.trim()` |
| `dpjp` | ✅ | Tidak boleh kosong setelah `.trim()` |
| `usia` | ❌ | Kosong → disimpan sebagai `'-'` |
| `diagnosis` | ❌ | Kosong → disimpan sebagai `'-'` |
| `unitAsal` | ✅ | Default = unit milik user yang login |
| `jenis` | ✅ | Default `Elektif` |
| `penjamin` | ✅ | Default `BPJS Kesehatan` |
| `catatan` | ❌ | Bebas |

**AB-16 — DPJP manual:** Bila master DPJP kosong, formulir otomatis beralih ke input teks bebas (`useManualDpjp`, baris 2444). Admin juga bisa mengetik nama DPJP di luar master.

### 4.7 Keunikan Data

| Aturan | Entitas | Detail |
|---|---|---|
| **AB-17** | User | Email unik, **tidak peka huruf besar/kecil**, disimpan *lowercase* (baris 1020) |
| **AB-18** | DPJP | Nama unik, tidak peka huruf besar/kecil (baris 1086) |
| **AB-19** | DPJP | Saat mengedit, pengecekan duplikat mengabaikan dirinya sendiri (baris 1116) |

### 4.8 Rumus Metrik Dashboard

Dari baris 1736–1748:

```js
const active          = allDaySchedules.filter(s => s.status !== 'Dibatalkan');
const totalSlotsUsed  = active.reduce((acc, s) => acc + (Number(s.durasiJam) || 1), 0);
const totalCapacity   = OPERATING_ROOMS.length * SLOT_HOURS.length;   // 60
const occupancy       = Math.min(100, Math.round(totalSlotsUsed / totalCapacity * 100));
```

| Metrik | Rumus |
|---|---|
| Total operasi hari ini | Jumlah booking dengan status ≠ `Dibatalkan` |
| Sedang berlangsung | Jumlah status = `Berlangsung` |
| Selesai | Jumlah status = `Selesai` |
| Kasus Cito | Jumlah `jenis = Cito` **di antara yang aktif** |
| Slot terpakai | Σ `durasiJam` dari booking aktif |
| **Okupansi (%)** | `min(100, round(slot_terpakai / 60 × 100))` |

> Catatan: okupansi dibatasi maksimal 100% karena booking di luar jam operasional bisa membuat angka melebihi kapasitas.

---

## 5. Skema Database PostgreSQL

### 5.1 Prinsip Desain

1. **Data referensi jadi tabel, bukan konstanta.** Prototipe menanam daftar kamar, unit, spesialisasi, dan penjamin sebagai konstanta JavaScript. Di produksi semuanya menjadi tabel agar RS bisa menambah kamar OK 5 tanpa *deploy* ulang.
2. **Relasi pakai *foreign key*, bukan teks.** Prototipe menyimpan `dpjp: 'dr. Hendra Wijaya, Sp.B'` sebagai teks di setiap booking. Bila nama dokter diperbaiki, riwayat lama jadi tidak konsisten.
3. **Snapshot audit tetap disimpan sebagai teks.** Untuk keperluan hukum/rekam medis, nama DPJP & penginput **pada saat booking dibuat** disimpan apa adanya di kolom terpisah, meski FK berubah.
4. **Jam disimpan sebagai `smallint`, bukan `time`.** Model slot prototipe hanya mengenal jam bulat. `smallint` membuat aritmetika slot & *constraint* jauh lebih sederhana.
5. **Bentrok dicegah database.** Bukan aplikasi.

### 5.2 Ekstensi & Tipe

```sql
CREATE EXTENSION IF NOT EXISTS "pgcrypto";    -- gen_random_uuid()
CREATE EXTENSION IF NOT EXISTS "btree_gist";  -- wajib untuk EXCLUDE constraint anti-bentrok
CREATE EXTENSION IF NOT EXISTS "unaccent";    -- pencarian nama pasien tanpa aksen

CREATE TYPE user_role      AS ENUM ('admin', 'unit');
CREATE TYPE booking_status AS ENUM ('Terjadwal', 'Berlangsung', 'Selesai', 'Dibatalkan');
CREATE TYPE booking_jenis  AS ENUM ('Elektif', 'Cito');
```

> Nilai ENUM sengaja memakai bahasa Indonesia berhuruf kapital persis seperti prototipe (`'Terjadwal'`, bukan `'scheduled'`) agar frontend tidak perlu lapisan penerjemah.

### 5.3 Tabel Referensi

```sql
-- ---------------------------------------------------------------------------
-- Kamar operasi (prototipe: konstanta OPERATING_ROOMS)
-- ---------------------------------------------------------------------------
CREATE TABLE operating_rooms (
    id            text PRIMARY KEY,                 -- 'OK-1' .. 'OK-4'
    name          text        NOT NULL,             -- 'Kamar Operasi 1 (OK 1)'
    short_name    text        NOT NULL,             -- 'OK 1'
    specialty     text        NOT NULL,             -- 'Bedah Umum & Digestif'
    color_token   text        NOT NULL DEFAULT 'teal',  -- 'teal'|'blue'|'indigo'|'amber'
    slot_start    smallint    NOT NULL DEFAULT 7,   -- jam buka
    slot_end      smallint    NOT NULL DEFAULT 21,  -- jam mulai terakhir yang boleh dipesan
    active        boolean     NOT NULL DEFAULT true,
    sort_order    smallint    NOT NULL DEFAULT 0,
    created_at    timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT operating_rooms_jam_valid CHECK (slot_start < slot_end)
);

-- ---------------------------------------------------------------------------
-- Unit asal pasien (prototipe: konstanta UNIT_ASAL_LIST)
-- ---------------------------------------------------------------------------
CREATE TABLE units (
    id            smallserial PRIMARY KEY,
    name          text        NOT NULL UNIQUE,      -- 'Poli Bedah Umum'
    kind          text        NOT NULL DEFAULT 'poli'
                  CHECK (kind IN ('poli','igd','ranap','icu','ok')),
    active        boolean     NOT NULL DEFAULT true,
    sort_order    smallint    NOT NULL DEFAULT 0
);

-- ---------------------------------------------------------------------------
-- Spesialisasi DPJP (prototipe: konstanta SPESIALISASI_DPJP_LIST)
-- ---------------------------------------------------------------------------
CREATE TABLE specialties (
    id            smallserial PRIMARY KEY,
    name          text        NOT NULL UNIQUE,      -- 'Bedah Ortopedi & Traumatologi'
    active        boolean     NOT NULL DEFAULT true,
    sort_order    smallint    NOT NULL DEFAULT 0
);

-- ---------------------------------------------------------------------------
-- Penjamin / pembiayaan (prototipe: <option> hardcoded di formulir)
-- ---------------------------------------------------------------------------
CREATE TABLE payers (
    id            smallserial PRIMARY KEY,
    name          text        NOT NULL UNIQUE,      -- 'BPJS Kesehatan'
    active        boolean     NOT NULL DEFAULT true,
    sort_order    smallint    NOT NULL DEFAULT 0
);
```

### 5.4 Tabel Pengguna

```sql
CREATE TABLE users (
    id             uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
    email          citext      NOT NULL UNIQUE,     -- citext = unik tanpa peka huruf besar/kecil (AB-17)
    password_hash  text        NOT NULL,            -- Argon2id. JANGAN PERNAH simpan teks polos.
    nama_petugas   text        NOT NULL,            -- 'Ns. Komang Sari, S.Kep'
    unit_id        smallint    NOT NULL REFERENCES units(id),
    role           user_role   NOT NULL DEFAULT 'unit',
    active         boolean     NOT NULL DEFAULT true,
    last_login_at  timestamptz,
    must_change_pw boolean     NOT NULL DEFAULT true,  -- paksa ganti password saat login pertama
    created_at     timestamptz NOT NULL DEFAULT now(),
    updated_at     timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT users_email_format CHECK (email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$')
);

CREATE INDEX users_unit_idx ON users (unit_id) WHERE active;

-- Jaminan "minimal satu admin aktif" ditegakkan lewat trigger di 5.8,
-- bukan index -- aturan ini melibatkan agregat lintas-baris.
```

> `citext` butuh `CREATE EXTENSION citext;`. Alternatif tanpa ekstensi: kolom `text` + `CREATE UNIQUE INDEX ON users (lower(email))`.

### 5.5 Tabel Master DPJP

```sql
CREATE TABLE dpjp (
    id             uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
    nama           text        NOT NULL,            -- 'dr. Hendra Wijaya, Sp.B'
    specialty_id   smallint    REFERENCES specialties(id),
    kode_dokter    text,                            -- nomor SIP, mis. 'SIP-440/012/B'
    active         boolean     NOT NULL DEFAULT true,
    created_at     timestamptz NOT NULL DEFAULT now(),
    updated_at     timestamptz NOT NULL DEFAULT now()
);

-- AB-18: nama DPJP unik, tidak peka huruf besar/kecil
CREATE UNIQUE INDEX dpjp_nama_unik ON dpjp (lower(trim(nama)));
CREATE INDEX dpjp_active_idx ON dpjp (active, nama);
```

### 5.6 Tabel Booking (inti sistem)

```sql
CREATE TABLE bookings (
    id                uuid           PRIMARY KEY DEFAULT gen_random_uuid(),
    kode_booking      text           NOT NULL UNIQUE,   -- 'OK-2026-00042' dari sekuens, bukan dari browser

    -- === Penjadwalan ===
    tanggal           date           NOT NULL,
    room_id           text           NOT NULL REFERENCES operating_rooms(id),
    jam_mulai         smallint       NOT NULL,          -- 7..21
    durasi_jam        smallint       NOT NULL,          -- 1..8

    -- === Identitas pasien ===
    no_rm             text           NOT NULL,
    nama_pasien       text           NOT NULL,
    usia_tahun        smallint,                         -- numerik, bukan '46 Thn'
    usia_teks         text,                             -- teks asli bila usia tak baku ('3 Bln')

    -- === Klinis ===
    unit_asal_id      smallint       NOT NULL REFERENCES units(id),
    diagnosis         text,
    tindakan          text           NOT NULL,
    dpjp_id           uuid           REFERENCES dpjp(id) ON DELETE SET NULL,
    dpjp_nama_snapshot text          NOT NULL,          -- nama DPJP SAAT booking dibuat (audit)
    jenis             booking_jenis  NOT NULL DEFAULT 'Elektif',
    payer_id          smallint       NOT NULL REFERENCES payers(id),
    catatan           text,

    -- === Status ===
    status            booking_status NOT NULL DEFAULT 'Terjadwal',

    -- === Jejak audit penginput ===
    created_by        uuid           NOT NULL REFERENCES users(id),
    created_by_nama   text           NOT NULL,          -- snapshot nama petugas
    created_by_email  text           NOT NULL,          -- snapshot email unit
    created_by_unit   text           NOT NULL,          -- snapshot nama unit
    created_at        timestamptz    NOT NULL DEFAULT now(),
    updated_at        timestamptz    NOT NULL DEFAULT now(),

    -- === Kolom turunan untuk anti-bentrok ===
    rentang_waktu     tsrange        GENERATED ALWAYS AS (
                          tsrange(
                              tanggal + (jam_mulai * interval '1 hour'),
                              tanggal + ((jam_mulai + durasi_jam) * interval '1 hour'),
                              '[)'                      -- AB-10: akhir eksklusif
                          )
                      ) STORED,

    -- === Batasan ===
    CONSTRAINT bookings_jam_mulai_valid
        CHECK (jam_mulai BETWEEN 7 AND 21),                       -- AB-02
    CONSTRAINT bookings_durasi_valid
        CHECK (durasi_jam BETWEEN 1 AND 8),                       -- AB-06
    CONSTRAINT bookings_selesai_dalam_jam_operasional
        CHECK (jam_mulai + durasi_jam <= 22),                     -- menutup celah di 4.2
    CONSTRAINT bookings_usia_wajar
        CHECK (usia_tahun IS NULL OR usia_tahun BETWEEN 0 AND 130)
);
```

#### 5.6.1 Constraint anti-bentrok — bagian terpenting dokumen ini

```sql
ALTER TABLE bookings
  ADD CONSTRAINT bookings_tidak_boleh_bentrok
  EXCLUDE USING gist (
      room_id       WITH =,     -- kamar sama
      rentang_waktu WITH &&     -- DAN waktunya tumpang-tindih
  )
  WHERE (status <> 'Dibatalkan');   -- AB-09: booking batal tidak memblokir slot
```

**Mengapa ini wajib.** Logika bentrok di prototipe berjalan di browser masing-masing user. Bila perawat IGD dan perawat Poli Bedah menekan "Simpan" untuk slot yang sama dalam selang 100 milidetik, **keduanya lolos pemeriksaan** — browser mereka belum tahu booking satu sama lain. Hasilnya: dua pasien dijadwalkan di meja operasi yang sama.

`EXCLUDE USING gist` memindahkan aturan ini ke PostgreSQL. Database akan menolak `INSERT` kedua pada level transaksi, **berapa pun jumlah server aplikasi yang berjalan paralel**. Satu baris SQL ini menggantikan seluruh kelas bug yang tidak mungkin ditutup dari sisi aplikasi.

Saat ditolak, PostgreSQL mengembalikan `SQLSTATE 23P01` (`exclusion_violation`). Backend menangkapnya dan menerjemahkan ke HTTP `409 Conflict`.

#### 5.6.2 Indeks

```sql
CREATE INDEX bookings_tanggal_room_idx  ON bookings (tanggal, room_id)
                                        WHERE status <> 'Dibatalkan';
CREATE INDEX bookings_tanggal_idx       ON bookings (tanggal DESC);
CREATE INDEX bookings_status_idx        ON bookings (status);
CREATE INDEX bookings_dpjp_idx          ON bookings (dpjp_id);
CREATE INDEX bookings_unit_idx          ON bookings (unit_asal_id);
CREATE INDEX bookings_created_by_idx    ON bookings (created_by);
CREATE INDEX bookings_no_rm_idx         ON bookings (no_rm);

-- Pencarian bebas (nama pasien / no RM / tindakan / DPJP) — lihat AB-20
CREATE INDEX bookings_search_idx ON bookings
    USING gin (to_tsvector('indonesian',
        coalesce(nama_pasien,'') || ' ' ||
        coalesce(no_rm,'')       || ' ' ||
        coalesce(tindakan,'')    || ' ' ||
        coalesce(dpjp_nama_snapshot,'')));
```

#### 5.6.3 Verifikasi — hasil pengujian nyata

Skema pada bagian 5.6 **sudah diuji langsung** pada PostgreSQL 18.4, bukan sekadar dirancang di atas kertas. Berikut hasilnya.

**Uji aturan bisnis**

| # | Skenario | Harapan | Hasil |
|---|---|---|---|
| 1 | OK-1, 20 Des, 08:00 durasi 2 | Berhasil | ✅ `INSERT 0 1` |
| 2 | OK-1, 20 Des, 10:00 durasi 2 (bersebelahan) | Berhasil — AB-10 | ✅ `INSERT 0 1` |
| 3 | OK-1, 20 Des, 09:00 durasi 2 (tumpang-tindih) | Ditolak — AB-08 | ✅ `ERROR 23P01` |
| 4 | OK-2, 20 Des, 08:00 (kamar berbeda) | Berhasil | ✅ `INSERT 0 1` |
| 5 | OK-1, 21 Des, 08:00 (tanggal berbeda) | Berhasil | ✅ `INSERT 0 1` |
| 6 | OK-1, 21:00 durasi 8 (selesai 05:00) | Ditolak — T-10 | ✅ `ERROR check_violation` |
| 7 | Batalkan #1 → pesan ulang slot 08:00 | Berhasil — AB-09 | ✅ `INSERT 0 1` |

Pesan error uji #3 persis seperti yang diharapkan backend:

```
ERROR:  conflicting key value violates exclusion constraint "bookings_tidak_boleh_bentrok"
DETAIL:  Key (room_id, rentang_waktu)=(OK-1, ["2026-12-20 09:00:00","2026-12-20 11:00:00"))
         conflicts with existing key (room_id, rentang_waktu)=(OK-1, ["2026-12-20 08:00:00","2026-12-20 10:00:00")).
```

**Uji kondisi balapan (inti dari T-02)**

Dua koneksi database dijalankan benar-benar bersamaan, keduanya memesan OK-1 pada 25 Desember pukul 14:00:

```
Sesi A (perawat IGD)        BEGIN; INSERT 'PASIEN IGD';        … tahan 3 detik … COMMIT;
Sesi B (perawat Poli Bedah)      … 1 detik kemudian …  BEGIN; INSERT 'PASIEN POLI BEDAH'; COMMIT;
```

Hasil:

```
Sesi A: berhasil commit
Sesi B: ERROR 23P01 — conflicting key value violates exclusion constraint

 kode_booking  | nama_pasien |  status
---------------+-------------+-----------
 OK-2026-00008 | PASIEN IGD  | Terjadwal
(1 baris)
```

Sesi B **menunggu** selama sesi A memegang kunci, lalu ditolak begitu A melakukan *commit*. Hanya satu pasien terjadwal.

Inilah skenario yang pada prototipe menghasilkan **dua pasien di satu meja operasi** (lihat [T-02](#t-02--kondisi-balapan-race-condition-pada-pemesanan-slot)). Satu baris `EXCLUDE USING gist` menutupnya sepenuhnya, tanpa penguncian manual di kode aplikasi dan tanpa bergantung pada urutan eksekusi.

> Catatan: `rentang_waktu` adalah *generated column* yang memakai `tanggal + (jam_mulai * interval '1 hour')`. Ekspresi ini `IMMUTABLE` di PostgreSQL sehingga sah dipakai sebagai kolom turunan tersimpan — sudah dikonfirmasi pada PostgreSQL 18.4. Bila nanti dijalankan di PostgreSQL 12 ke bawah (tanpa *generated column*), gunakan kolom biasa yang diisi lewat *trigger* `BEFORE INSERT OR UPDATE`.

### 5.7 Tabel Audit

Prototipe hanya mencatat siapa yang **membuat** booking. Tidak ada jejak siapa yang mengubah status atau menghapus data — tidak memadai untuk rekam medis.

```sql
CREATE TABLE booking_status_history (
    id            bigserial      PRIMARY KEY,
    booking_id    uuid           NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
    status_lama   booking_status,
    status_baru   booking_status NOT NULL,
    changed_by    uuid           NOT NULL REFERENCES users(id),
    changed_at    timestamptz    NOT NULL DEFAULT now(),
    alasan        text                              -- wajib diisi bila status_baru = 'Dibatalkan'
);

CREATE INDEX bsh_booking_idx ON booking_status_history (booking_id, changed_at DESC);

CREATE TABLE audit_log (
    id            bigserial      PRIMARY KEY,
    actor_id      uuid           REFERENCES users(id),
    actor_email   text,
    action        text           NOT NULL,          -- 'booking.delete', 'user.create', ...
    entity        text           NOT NULL,          -- 'bookings' | 'users' | 'dpjp'
    entity_id     text,
    payload_lama  jsonb,
    payload_baru  jsonb,
    ip_address    inet,
    created_at    timestamptz    NOT NULL DEFAULT now()
);

CREATE INDEX audit_log_entity_idx ON audit_log (entity, entity_id, created_at DESC);
CREATE INDEX audit_log_actor_idx  ON audit_log (actor_id, created_at DESC);
```

### 5.8 Sekuens Kode Booking & Trigger

```sql
-- Kode booking dibuat server (menggantikan generator browser yang rawan tabrakan)
CREATE SEQUENCE booking_kode_seq;

CREATE OR REPLACE FUNCTION generate_kode_booking() RETURNS trigger AS $$
BEGIN
    IF NEW.kode_booking IS NULL THEN
        NEW.kode_booking := 'OK-' || to_char(NEW.tanggal, 'YYYY') || '-' ||
                            lpad(nextval('booking_kode_seq')::text, 5, '0');
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_booking_kode
    BEFORE INSERT ON bookings
    FOR EACH ROW EXECUTE FUNCTION generate_kode_booking();

-- updated_at otomatis
CREATE OR REPLACE FUNCTION set_updated_at() RETURNS trigger AS $$
BEGIN
    NEW.updated_at := now();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_bookings_updated BEFORE UPDATE ON bookings
    FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_users_updated    BEFORE UPDATE ON users
    FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_dpjp_updated     BEFORE UPDATE ON dpjp
    FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- Catat setiap perubahan status secara otomatis
CREATE OR REPLACE FUNCTION log_status_change() RETURNS trigger AS $$
BEGIN
    IF TG_OP = 'UPDATE' AND NEW.status IS DISTINCT FROM OLD.status THEN
        INSERT INTO booking_status_history (booking_id, status_lama, status_baru, changed_by)
        VALUES (NEW.id, OLD.status, NEW.status,
                coalesce(current_setting('app.current_user_id', true)::uuid, NEW.created_by));
    ELSIF TG_OP = 'INSERT' THEN
        INSERT INTO booking_status_history (booking_id, status_lama, status_baru, changed_by)
        VALUES (NEW.id, NULL, NEW.status, NEW.created_by);
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_booking_status_log
    AFTER INSERT OR UPDATE ON bookings
    FOR EACH ROW EXECUTE FUNCTION log_status_change();

-- Cegah admin aktif terakhir dinonaktifkan/dihapus
CREATE OR REPLACE FUNCTION jaga_admin_terakhir() RETURNS trigger AS $$
DECLARE sisa integer;
BEGIN
    SELECT count(*) INTO sisa FROM users
     WHERE role = 'admin' AND active AND id <> OLD.id;
    IF sisa = 0 THEN
        RAISE EXCEPTION 'Minimal satu akun Admin aktif harus tersedia.'
              USING ERRCODE = 'check_violation';
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_jaga_admin_update
    BEFORE UPDATE OF active, role ON users
    FOR EACH ROW WHEN (OLD.role = 'admin' AND OLD.active
                       AND (NEW.active = false OR NEW.role <> 'admin'))
    EXECUTE FUNCTION jaga_admin_terakhir();

CREATE TRIGGER trg_jaga_admin_delete
    BEFORE DELETE ON users
    FOR EACH ROW WHEN (OLD.role = 'admin' AND OLD.active)
    EXECUTE FUNCTION jaga_admin_terakhir();
```

### 5.9 View Bantu

```sql
-- Dipakai GET /api/bookings: bentuk datar sesuai ekspektasi frontend
CREATE VIEW v_bookings_api AS
SELECT
    b.kode_booking                            AS id,
    to_char(b.tanggal, 'YYYY-MM-DD')          AS "tanggal",
    b.room_id                                 AS "roomId",
    lpad(b.jam_mulai::text, 2, '0') || ':00'  AS "jamMulai",
    b.durasi_jam                              AS "durasiJam",
    b.no_rm                                   AS "noRM",
    b.nama_pasien                             AS "namaPasien",
    coalesce(b.usia_teks, b.usia_tahun || ' Thn', '-') AS "usia",
    u.name                                    AS "unitAsal",
    coalesce(b.diagnosis, '-')                AS "diagnosis",
    b.tindakan                                AS "tindakan",
    b.dpjp_nama_snapshot                      AS "dpjp",
    b.jenis::text                             AS "jenis",
    p.name                                    AS "penjamin",
    b.status::text                            AS "status",
    coalesce(b.catatan, '')                   AS "catatan",
    b.created_by_nama                         AS "inputBy",
    b.created_by_email                        AS "inputEmail",
    b.created_by_unit                         AS "inputUnit",
    to_char(b.created_at AT TIME ZONE 'Asia/Makassar',
            'YYYY-MM-DD"T"HH24:MI:SS')        AS "createdAt"
FROM bookings b
JOIN units  u ON u.id = b.unit_asal_id
JOIN payers p ON p.id = b.payer_id;

-- Okupansi harian per kamar (AB-05, untuk dashboard & laporan)
CREATE VIEW v_okupansi_harian AS
SELECT
    b.tanggal,
    b.room_id,
    count(*)                                   AS jumlah_operasi,
    sum(b.durasi_jam)                          AS slot_terpakai,
    (r.slot_end - r.slot_start + 1)            AS slot_kapasitas,
    least(100, round(sum(b.durasi_jam)::numeric
          / (r.slot_end - r.slot_start + 1) * 100)) AS okupansi_persen,
    count(*) FILTER (WHERE b.jenis = 'Cito')   AS jumlah_cito,
    count(*) FILTER (WHERE b.status = 'Selesai') AS jumlah_selesai
FROM bookings b
JOIN operating_rooms r ON r.id = b.room_id
WHERE b.status <> 'Dibatalkan'
GROUP BY b.tanggal, b.room_id, r.slot_start, r.slot_end;
```

### 5.10 Zona Waktu

RS berlokasi di Bali → **WITA (`Asia/Makassar`, UTC+8)**.

- Kolom `tanggal` bertipe `date` **tanpa** zona waktu — tanggal operasi adalah tanggal kalender lokal, bukan momen absolut.
- Kolom `created_at` / `updated_at` bertipe `timestamptz` — menyimpan momen absolut.
- Setel `SET TIME ZONE 'Asia/Makassar';` pada koneksi aplikasi, atau `ALTER DATABASE simok SET timezone = 'Asia/Makassar';`

> Prototipe memakai `getLocalTodayString()` yang membaca zona waktu browser (baris 366). Bila ada komputer RS yang zona waktunya salah, "hari ini" bisa meleset satu hari. Produksi harus mengambil tanggal hari ini **dari server**, bukan dari browser.

---

## 6. Kontrak API

### 6.1 Ketentuan Umum

| Hal | Ketentuan |
|---|---|
| **Base URL** | `/api` (satu origin dengan frontend, atau via proxy Vite saat pengembangan) |
| **Format** | JSON, UTF-8 |
| **Content-Type** | Response **wajib** `application/json`. Lihat catatan kritis di bawah. |
| **Penamaan field** | `camelCase` — mengikuti prototipe, bukan `snake_case` database |
| **Format tanggal** | `YYYY-MM-DD` (string) |
| **Format jam** | `HH:00` (string, menit selalu `00`) |
| **Autentikasi** | Cookie `httpOnly` + `SameSite=Strict` berisi token sesi |
| **Error** | Status HTTP non-2xx + body `{ "error": "pesan untuk pengguna" }` |

#### ⚠️ Catatan kritis tentang Content-Type

`apiRequest` di prototipe **membuang respons apa pun yang bukan `application/json`**:

```js
const contentType = res.headers.get('content-type') || '';
if (!contentType.includes('application/json')) return null;
```

Artinya bila backend mengembalikan halaman error HTML (umum pada 404/500 Express default), frontend akan **menganggap server tidak ada** dan diam-diam memakai `localStorage`. Pengguna melihat "berhasil" padahal tidak ada yang tersimpan.

**Wajib:** pasang *error handler* Express yang selalu membalas JSON, termasuk untuk 404 dan 500.

```js
// Wajib — handler terakhir di app.js
app.use((req, res) => res.status(404).json({ error: 'Endpoint tidak ditemukan' }));
app.use((err, req, res, next) => {
  console.error(err);
  res.status(err.status || 500).json({ error: err.publicMessage || 'Terjadi kesalahan server' });
});
```

#### Kode status HTTP

| Kode | Makna dalam sistem ini |
|---|---|
| `200` | Berhasil |
| `201` | Data berhasil dibuat |
| `400` | Validasi gagal (field wajib kosong, durasi di luar 1–8, dll) |
| `401` | Belum login / sesi kedaluwarsa |
| `403` | Sudah login tapi tidak berhak (mis. `unit` mencoba kelola DPJP) |
| `404` | Data tidak ditemukan |
| `409` | **Bentrok slot** (`SQLSTATE 23P01`) atau email/nama DPJP duplikat |
| `422` | Transisi status tidak sah |
| `500` | Kesalahan server |

### 6.2 Daftar Endpoint

| # | Metode | Path | Peran | Fungsi |
|---|---|---|---|---|
| 1 | `POST` | `/api/login` | publik | Autentikasi |
| 2 | `GET` | `/api/bookings` | semua | Ambil semua booking |
| 3 | `POST` | `/api/bookings` | semua | Buat booking |
| 4 | `PATCH` | `/api/bookings/:id/status` | semua¹ | Ubah status |
| 5 | `DELETE` | `/api/bookings/:id` | admin¹ | Hapus booking |
| 6 | `GET` | `/api/users` | admin | Daftar akun unit |
| 7 | `POST` | `/api/users` | admin | Buat akun unit |
| 8 | `PATCH` | `/api/users/:id/toggle` | admin | Aktif/nonaktifkan akun |
| 9 | `DELETE` | `/api/users/:id` | admin | Hapus akun |
| 10 | `GET` | `/api/dpjp` | semua | Daftar DPJP |
| 11 | `POST` | `/api/dpjp` | admin | Tambah DPJP |
| 12 | `PUT` | `/api/dpjp/:id` | admin | Ubah DPJP |
| 13 | `PATCH` | `/api/dpjp/:id/toggle` | admin | Aktif/nonaktifkan DPJP |
| 14 | `DELETE` | `/api/dpjp/:id` | admin | Hapus DPJP |

¹ Pembatasan peran adalah **rekomendasi PRD ini**; prototipe tidak membatasi. Lihat [T-05](#t-05--endpoint-ubah-status--hapus-tanpa-pemeriksaan-peran).

---

### 6.3 Autentikasi

#### `POST /api/login`

**Request**
```json
{
  "email": "admin.ok@rs.local",
  "password": "rahasia123"
}
```

**Response `200`** — bentuk ini **wajib persis**; frontend membaca `backendAuth.user` (baris 970):
```json
{
  "user": {
    "id": "7f3a9c21-4e8b-4d1a-9f52-0c7b1e2a8d33",
    "email": "admin.ok@rs.local",
    "namaPetugas": "Ns. Komang Sari, S.Kep",
    "unitAsal": "Instalasi Bedah Sentral (OK)",
    "role": "admin"
  }
}
```

> Frontend menormalkan peran dengan `String(role).toLowerCase() === 'admin' ? 'admin' : 'unit'` (baris 971). Nilai selain `'admin'` otomatis dianggap `'unit'`.
>
> Frontend menerima `namaPetugas` **atau** `petugasName` (baris 975). Gunakan **`namaPetugas`** — itu yang dikirim prototipe saat membuat user.

**Response `401`**
```json
{ "error": "Email unit atau password tidak sesuai." }
```

**Response `403`** (akun dinonaktifkan)
```json
{ "error": "Akun email unit ini sedang dinonaktifkan oleh Admin." }
```

**Aturan implementasi:**
- Email dinormalkan `.trim().toLowerCase()` sebelum pencarian
- Bandingkan hash dengan Argon2id / bcrypt — **jangan** `===`
- Beri jeda waktu konstan agar tidak bisa ditebak akun mana yang ada (*timing attack*)
- Batasi 5 percobaan gagal per email per 15 menit
- Set cookie sesi `httpOnly; Secure; SameSite=Strict; Max-Age=28800` (8 jam = 1 sif)
- Perbarui `users.last_login_at`

---

### 6.4 Booking

#### `GET /api/bookings`

Mengembalikan **array datar** (bukan objek pembungkus). Frontend memeriksa `Array.isArray(serverBookings) && length > 0` (baris 917).

**Response `200`**
```json
[
  {
    "id": "OK-2026-00042",
    "tanggal": "2026-12-18",
    "roomId": "OK-1",
    "jamMulai": "08:00",
    "durasiJam": 2,
    "noRM": "00-48-21-90",
    "namaPasien": "Tn. Ahmad Fauzi",
    "usia": "46 Thn",
    "unitAsal": "Poli Bedah Umum",
    "diagnosis": "Kolelitiasis Simptomatik",
    "tindakan": "Laparoskopi Kolesistektomi",
    "dpjp": "dr. Hendra Wijaya, Sp.B",
    "jenis": "Elektif",
    "penjamin": "BPJS Kesehatan",
    "status": "Selesai",
    "catatan": "Puasa 6 jam pre-op, lab darah lengkap & EKG terlampir.",
    "inputBy": "Ns. Made Ayu, A.Md.Kep",
    "inputEmail": "poli.bedah@rs.local",
    "inputUnit": "Poli Bedah Umum",
    "createdAt": "2026-12-18T07:10:00"
  }
]
```

> Cukup `SELECT * FROM v_bookings_api` (lihat 5.9) — view sudah memetakan nama kolom ke `camelCase`.

**Query parameter yang perlu ditambahkan di produksi** (prototipe mengambil semua data sekaligus — tidak akan sanggup setelah ribuan baris):

| Parameter | Contoh | Fungsi |
|---|---|---|
| `dateFrom` | `2026-12-01` | Batas awal tanggal |
| `dateTo` | `2026-12-31` | Batas akhir tanggal |
| `roomId` | `OK-1` | Saring per kamar |
| `status` | `Terjadwal` | Saring per status |
| `unitAsal` | `IGD...` | Saring per unit |
| `dpjp` | `dr. Hendra...` | Saring per dokter |
| `q` | `ahmad` | Pencarian bebas |
| `limit` / `offset` | `100` / `0` | Paginasi |

---

#### `POST /api/bookings`

**Request** — frontend mengirim objek booking **lengkap**, sudah termasuk `id`, `status`, dan field audit (baris 1189–1204):

```json
{
  "id": "OK-2026-013-47",
  "tanggal": "2026-12-20",
  "roomId": "OK-2",
  "jamMulai": "09:00",
  "durasiJam": 3,
  "noRM": "00-55-12-33",
  "namaPasien": "Ny. Wayan Sukerti",
  "usia": "52 Thn",
  "unitAsal": "Poli Bedah Ortopedi",
  "diagnosis": "Osteoartritis Genu Dextra Grade IV",
  "tindakan": "Total Knee Replacement Dextra",
  "dpjp": "dr. Bima Pratama, Sp.OT",
  "jenis": "Elektif",
  "penjamin": "BPJS Kesehatan",
  "status": "Terjadwal",
  "catatan": "Siapkan implan TKR ukuran medium.",
  "inputBy": "Ns. Made Ayu, A.Md.Kep",
  "inputEmail": "poli.bedah@rs.local",
  "inputUnit": "Poli Bedah Umum",
  "createdAt": "2026-12-18T10:24:11.000Z"
}
```

> **Backend wajib mengabaikan field `id`, `status`, `inputBy`, `inputEmail`, `inputUnit`, dan `createdAt` dari body.** Semuanya ditentukan server dari sesi login dan sekuens database. Menerima begitu saja memungkinkan pengguna memalsukan identitas penginput atau menabrak ID booking lain. Lihat [T-01](#t-01--id-booking-dibuat-di-browser) dan [T-06](#t-06--field-audit-dapat-dipalsukan-klien).

**Response `201`**
```json
{
  "id": "OK-2026-00043",
  "tanggal": "2026-12-20",
  "roomId": "OK-2",
  "jamMulai": "09:00",
  "durasiJam": 3,
  "status": "Terjadwal",
  "...": "field lengkap seperti GET /api/bookings"
}
```

**Response `409` — bentrok slot** (ini yang paling sering terjadi):
```json
{
  "error": "Slot bentrok di OK-2 dengan Tn. Bambang Sudjatmiko (09:00 - 11:00)."
}
```

Format pesan ini meniru pesan lokal prototipe (baris 1181) agar pengalaman pengguna seragam baik validasi terjadi di browser maupun di server.

**Implementasi backend:**

```js
// POST /api/bookings
router.post('/bookings', requireAuth, async (req, res, next) => {
  const b = validateBookingInput(req.body);           // Zod/Joi — tolak 400 bila gagal
  const user = req.user;                              // dari sesi, BUKAN dari body

  try {
    const { rows } = await db.query(`
      INSERT INTO bookings (
        tanggal, room_id, jam_mulai, durasi_jam,
        no_rm, nama_pasien, usia_tahun, usia_teks,
        unit_asal_id, diagnosis, tindakan,
        dpjp_id, dpjp_nama_snapshot, jenis, payer_id, catatan,
        created_by, created_by_nama, created_by_email, created_by_unit
      ) VALUES (
        $1,$2,$3,$4, $5,$6,$7,$8, $9,$10,$11,
        $12,$13,$14,$15,$16, $17,$18,$19,$20
      ) RETURNING kode_booking`,
      [ b.tanggal, b.roomId, b.jamMulai, b.durasiJam,
        b.noRM, b.namaPasien, b.usiaTahun, b.usiaTeks,
        b.unitAsalId, b.diagnosis, b.tindakan,
        b.dpjpId, b.dpjpNama, b.jenis, b.payerId, b.catatan,
        user.id, user.namaPetugas, user.email, user.unitAsal ]
    );
    const hasil = await db.query('SELECT * FROM v_bookings_api WHERE id = $1', [rows[0].kode_booking]);
    res.status(201).json(hasil.rows[0]);

  } catch (err) {
    if (err.code === '23P01') {                       // exclusion_violation = bentrok slot
      const bentrok = await cariBookingBentrok(b);
      return res.status(409).json({
        error: `Slot bentrok di ${b.roomId} dengan ${bentrok.nama_pasien} ` +
               `(${jam(bentrok.jam_mulai)} - ${jam(bentrok.jam_mulai + bentrok.durasi_jam)}).`
      });
    }
    next(err);
  }
});
```

> Perhatikan: **tidak ada `SELECT` pengecekan bentrok sebelum `INSERT`.** Pemeriksaan semacam itu tetap meninggalkan celah balapan. Kita langsung `INSERT` dan membiarkan *constraint* database yang memutuskan — baru mencari detail bentroknya setelah ditolak, demi pesan error yang ramah.

---

#### `PATCH /api/bookings/:id/status`

**Request**
```json
{ "status": "Berlangsung" }
```

Nilai sah: `"Terjadwal"`, `"Berlangsung"`, `"Selesai"`, `"Dibatalkan"`.

**Response `200`**
```json
{ "id": "OK-2026-00043", "status": "Berlangsung" }
```

**Response `422`** (transisi tidak sah, bila AB-12 ditegakkan):
```json
{ "error": "Tidak dapat mengubah status dari 'Selesai' ke 'Terjadwal'." }
```

Produksi sebaiknya meminta `alasan` saat `status = "Dibatalkan"`:
```json
{ "status": "Dibatalkan", "alasan": "Pasien menolak tindakan" }
```

> Frontend prototipe **mengabaikan response** endpoint ini (baris 1236) dan langsung memperbarui tampilan. Bila server menolak, pengguna tetap melihat status baru sampai halaman dimuat ulang. Lihat [T-04](#t-04--kegagalan-penulisan-terlihat-seperti-keberhasilan).

---

#### `DELETE /api/bookings/:id`

**Response `200`**
```json
{ "ok": true }
```

> **Rekomendasi kuat: ganti menjadi penghapusan lunak (*soft delete*).** Data operasi adalah bagian rekam medis. Alih-alih `DELETE FROM bookings`, set `status = 'Dibatalkan'` + isi `alasan`, atau tambahkan kolom `deleted_at timestamptz`. Benar-benar menghapus baris menghilangkan jejak audit secara permanen.

---

### 6.5 Akun Unit

#### `GET /api/users`

**Response `200`**
```json
[
  {
    "id": "7f3a9c21-4e8b-4d1a-9f52-0c7b1e2a8d33",
    "email": "poli.bedah@rs.local",
    "namaPetugas": "Ns. Made Ayu, A.Md.Kep",
    "unitAsal": "Poli Bedah Umum",
    "role": "unit",
    "aktif": true
  }
]
```

> **Perhatikan campuran bahasa pada nama field.** Frontend membaca (baris 920–932):
> - `u.namaPetugas || u.petugasName` → gunakan **`namaPetugas`**
> - `u.aktif !== undefined ? Boolean(u.aktif) : Boolean(u.active)` → gunakan **`aktif`**
>
> Ini warisan prototipe yang tidak konsisten. Pilih satu konvensi dan dokumentasikan; PRD ini memilih bentuk yang diprioritaskan frontend agar `App.jsx` tidak perlu diubah.

> **Jangan pernah mengirim `password` atau `password_hash` di response ini.** Prototipe memiliki *fallback* `u.password || '123456'` (baris 929) yang menyiratkan server mengirim password — **jangan ditiru**. Hapus baris itu dari frontend saat integrasi.

#### `POST /api/users`

**Request** (baris 1036–1044 — perhatikan `namaPetugas`, bukan `petugasName`):
```json
{
  "email": "poli.mata@rs.local",
  "namaPetugas": "Ns. Putu Ariani, A.Md.Kep",
  "unitAsal": "Poli Mata",
  "role": "unit",
  "password": "kataSandiAwal123"
}
```

**Response `201`**
```json
{
  "id": "9b2e...",
  "email": "poli.mata@rs.local",
  "namaPetugas": "Ns. Putu Ariani, A.Md.Kep",
  "unitAsal": "Poli Mata",
  "role": "unit",
  "aktif": true
}
```

**Response `409`**
```json
{ "error": "Email \"poli.mata@rs.local\" sudah terdaftar." }
```

**Aturan:** email di-*lowercase*; password di-hash Argon2id; `must_change_pw = true`; panjang password minimal 12 karakter untuk produksi.

#### `PATCH /api/users/:id/toggle`

Tanpa body. Membalik `active`.

**Response `200`**
```json
{ "id": "9b2e...", "aktif": false }
```

**Response `409`**
```json
{ "error": "Minimal satu akun Admin aktif harus tersedia." }
```

Backend juga wajib menolak bila `:id` sama dengan pengguna sesi (aturan 3.3).

#### `DELETE /api/users/:id`

**Response `200`** → `{ "ok": true }`

Tolak `409` bila: akun sendiri, atau admin aktif terakhir. Bila akun pernah membuat booking, lakukan nonaktifkan — bukan hapus — karena ada FK `bookings.created_by`.

---

### 6.6 Master DPJP

#### `GET /api/dpjp`

```json
[
  {
    "id": "a1b2c3d4-...",
    "nama": "dr. Hendra Wijaya, Sp.B",
    "spesialisasi": "Bedah Umum",
    "kodeDokter": "SIP-440/012/B",
    "aktif": true
  }
]
```

> Sama seperti users: frontend membaca `d.aktif !== undefined ? ... : d.active` (baris 937). Gunakan **`aktif`**.

#### `POST /api/dpjp`

**Request** (frontend mengirim `id` buatannya sendiri — abaikan di server):
```json
{
  "id": "DPJP-1766054400000",
  "nama": "dr. Nyoman Astawa, Sp.BP-RE",
  "spesialisasi": "Bedah Plastik & Rekonstruksi",
  "kodeDokter": "SIP-440/171/BP",
  "active": true
}
```

**Response `201`** → objek DPJP seperti bentuk `GET`.

**Response `409`** → `{ "error": "Nama DPJP \"dr. Nyoman Astawa, Sp.BP-RE\" sudah ada di daftar master." }`

#### `PUT /api/dpjp/:id`

```json
{
  "nama": "dr. Nyoman Astawa, Sp.BP-RE",
  "spesialisasi": "Bedah Plastik & Rekonstruksi",
  "kodeDokter": "SIP-440/171/BP"
}
```

> Perhatikan: `active` **tidak** dikirim di sini — status aktif hanya diubah lewat endpoint `toggle`.

#### `PATCH /api/dpjp/:id/toggle`

Tanpa body. Membalik `aktif`. → `{ "id": "...", "aktif": false }`

#### `DELETE /api/dpjp/:id`

→ `{ "ok": true }`

> Karena `bookings.dpjp_id` memakai `ON DELETE SET NULL` dan nama DPJP di-*snapshot* ke `dpjp_nama_snapshot`, riwayat booking tetap utuh meski master DPJP dihapus. Meski begitu, **nonaktifkan lebih baik daripada hapus.**

---

### 6.7 Endpoint Tambahan yang Disarankan

Tidak ada di prototipe, tetapi dibutuhkan versi produksi:

| Metode | Path | Fungsi |
|---|---|---|
| `POST` | `/api/logout` | Hapus sesi server (prototipe hanya membersihkan state browser) |
| `GET` | `/api/me` | Ambil pengguna sesi saat ini — untuk memulihkan sesi setelah *refresh* |
| `POST` | `/api/change-password` | Wajib, karena `must_change_pw` |
| `GET` | `/api/reference` | Satu panggilan berisi kamar + unit + spesialisasi + penjamin (gantikan konstanta frontend) |
| `GET` | `/api/bookings/:id/history` | Riwayat perubahan status untuk modal detail |
| `GET` | `/api/availability?tanggal=&roomId=` | Slot kosong — lebih efisien daripada mengunduh semua booking |
| `GET` | `/api/reports/occupancy?from=&to=` | Okupansi dari `v_okupansi_harian`, dihitung database |
| `GET` | `/api/bookings/export.csv` | Ekspor CSV sisi server (prototipe membangun CSV di browser, baris 3085) |
| `GET` | `/api/events` | SSE / WebSocket untuk pembaruan langsung — lihat [T-07](#t-07--data-basi-antar-pengguna) |
| `GET` | `/api/health` | Pemeriksaan kesehatan untuk pemantauan |

---

## 7. Alur Kerja Aplikasi

### 7.1 Peta Layar

Prototipe memiliki **1 layar login + 7 tab utama** (2 di antaranya khusus Admin), ditambah 1 modal detail.

| Tab | ID internal | Komponen (baris) | Akses |
|---|---|---|---|
| — | — | `UnitEmailLoginScreen` (1589) | publik |
| Dashboard OK 1–4 | `dashboard` | `DashboardView` (1712) | semua |
| Kalender Slot (1 Bulan) | `calendar` | `MonthlySlotCalendarView` (2097) | semua |
| Booking Operasi | `booking` | `BookingFormView` (2412) | semua |
| Rekapan Jadwal | `rekap-semua` | `AllRecapView` (3003) | semua |
| Rekapan Per Kamar | `rekap-kamar` | `RoomRecapView` (3428) | semua |
| Master DPJP | `master-dpjp` | `MasterDpjpManagementView` (3644) | **admin** |
| Akun Unit | `akun-unit` | `UnitUsersManagementView` (3916) | **admin** |
| Modal detail | — | `ScheduleDetailModal` (4149) | semua |

Navigasi dibangun dinamis (baris 1288–1299) — dua tab terakhir hanya disuntikkan ke array `navItems` bila `isAdmin` bernilai benar.

### 7.2 Alur Login

```mermaid
sequenceDiagram
    actor P as Petugas Unit
    participant F as Frontend React
    participant B as Backend Express
    participant D as PostgreSQL

    P->>F: Isi email + password
    F->>B: POST /api/login
    B->>D: SELECT * FROM users WHERE email = lower($1)
    D-->>B: baris user (berisi password_hash)

    alt User tidak ada / hash tidak cocok
        B-->>F: 401 { error: "Email unit atau password tidak sesuai." }
        F-->>P: Tampilkan pesan error di formulir
    else Akun dinonaktifkan
        B-->>F: 403 { error: "Akun ... dinonaktifkan oleh Admin." }
        F-->>P: Tampilkan pesan error
    else Berhasil
        B->>D: UPDATE users SET last_login_at = now()
        B-->>F: 200 { user: {...} } + Set-Cookie sesi
        F->>F: setCurrentUser(user); setActiveTab('dashboard')
        F-->>P: Masuk ke Dashboard + toast selamat datang
    end
```

**Perilaku prototipe yang harus diubah:** bila `/api/login` tidak tersedia, prototipe jatuh ke pencocokan `localStorage` (baris 986–992), termasuk aturan kompatibilitas `(u.password === '123' && password === '123456')`. **Seluruh blok *fallback* ini wajib dihapus** sebelum produksi — ia memungkinkan login tanpa server.

### 7.3 Alur Booking (alur paling penting)

```mermaid
sequenceDiagram
    actor P as Petugas Poli
    participant F as BookingFormView
    participant B as Backend
    participant D as PostgreSQL

    P->>F: Pilih tanggal + kamar
    F->>B: GET /api/bookings?tanggal=..&roomId=..
    B-->>F: Daftar booking pada kamar & tanggal itu
    F-->>P: Tampilkan 15 kotak slot (hijau=kosong, abu=terisi)

    P->>F: Pilih jam mulai + durasi
    Note over F: Validasi awal di browser (umpan balik instan)
    alt Slot terlihat bentrok
        F-->>P: Peringatan merah langsung, tombol Simpan dinonaktifkan
    end

    P->>F: Isi data pasien & klinis, tekan Simpan
    F->>B: POST /api/bookings
    B->>B: Validasi skema (Zod) + ambil identitas dari sesi
    B->>D: INSERT INTO bookings (...)

    alt Constraint EXCLUDE menolak (23P01)
        D-->>B: exclusion_violation
        B->>D: SELECT booking yang bentrok (untuk pesan)
        B-->>F: 409 { error: "Slot bentrok di OK-2 dengan ..." }
        F-->>P: Toast merah, formulir tetap terisi
    else Berhasil
        D->>D: Trigger isi kode_booking + catat status_history
        D-->>B: Baris baru
        B-->>F: 201 { booking lengkap }
        F->>F: Tambahkan ke state, pindah ke tanggal booking
        F-->>P: Toast hijau + pindah ke Dashboard
    end
```

**Validasi berlapis dua — keduanya wajib ada:**

| Lapis | Tempat | Tujuan |
|---|---|---|
| 1 | Browser (`conflictSchedule`, baris 2488) | Umpan balik **instan** saat pengguna menggeser jam. Mencegah frustrasi. |
| 2 | Database (`EXCLUDE USING gist`) | **Kebenaran**. Satu-satunya lapis yang benar-benar menjamin tidak ada bentrok. |

Lapis 1 adalah kenyamanan, lapis 2 adalah jaminan. **Jangan hapus salah satunya.**

### 7.4 Alur Booking Cepat dari Kalender

Prototipe punya jalan pintas: klik slot kosong di kalender bulanan → formulir terbuka dengan tanggal, kamar, dan jam sudah terisi (baris 1222–1232).

```
Kalender Slot → klik kotak kosong
      ↓
setBookingPrefill({ tanggal, roomId, jamMulai: '09:00', durasiJam: 1 })
      ↓
setActiveTab('booking')
      ↓
BookingFormView membaca prop `prefill` lewat useEffect (baris 2446)
      ↓
Petugas tinggal mengisi data pasien
```

Catatan: `durasiJam` sengaja diisi `1` karena pengguna mengeklik satu kotak slot. Pengguna dapat menaikkannya di formulir.

Saat berpindah tab ke selain `booking`, `bookingPrefill` di-*reset* ke `null` (baris 1372) agar isian tidak bocor ke sesi booking berikutnya.

### 7.5 Alur Perubahan Status

```mermaid
sequenceDiagram
    actor A as Admin OK
    participant F as Frontend
    participant B as Backend
    participant D as PostgreSQL

    A->>F: Klik "Mulai" pada kartu jadwal
    F->>B: PATCH /api/bookings/OK-2026-00043/status { status: "Berlangsung" }
    B->>B: Periksa sesi + kesahihan transisi (AB-12)
    B->>D: SET app.current_user_id; UPDATE bookings SET status=...
    D->>D: Trigger menulis booking_status_history
    D-->>B: OK
    B-->>F: 200 { id, status }
    F->>F: Perbarui state + modal detail bila terbuka
    F-->>A: Toast "Status tindakan diperbarui menjadi Berlangsung"
```

**Dua titik masuk perubahan status:**
1. **Tombol aksi cepat** di Dashboard — hanya transisi maju (baris 2053–2068)
2. **Modal detail** — bebas ke status mana pun (baris 4238)

### 7.6 Alur Rekap & Ekspor

`AllRecapView` menerapkan **6 filter berantai** (baris 3027–3047) yang dievaluasi berurutan sebagai `AND`:

```
schedules
  → saring tanggal  (item.tanggal >= dateFrom && <= dateTo)   default: hari ini −7 s/d +7
  → saring kamar    (roomFilter !== 'ALL')
  → saring unit     (unitFilter !== 'ALL')
  → saring status   (statusFilter !== 'ALL')
  → saring dokter   (doctorFilter !== 'ALL')
  → pencarian bebas (namaPasien | noRM | tindakan | dpjp | inputBy | inputEmail)
  → urutkan         (tanggal ASC, lalu jamMulai ASC)
```

**AB-20 — Cakupan pencarian bebas:** kata kunci dicocokkan (tidak peka huruf besar/kecil, *substring*) terhadap enam field: nama pasien, no RM, tindakan, DPJP, nama penginput, dan email penginput.

Ekspor CSV menghasilkan 18 kolom dengan BOM UTF-8 (`﻿`) agar Microsoft Excel membaca huruf beraksen dengan benar, dan nama berkas `Rekap_Jadwal_Operasi_BROS_{dateFrom}_sd_{dateTo}.csv`.

> Di produksi, pindahkan pembuatan CSV ke server (`GET /api/bookings/export.csv`). Membangun CSV di browser mengharuskan seluruh data terunduh lebih dulu — tidak sanggup untuk rekap setahun.

### 7.7 Alur Admin: Master DPJP & Akun Unit

Keduanya mengikuti pola CRUD yang sama:

```mermaid
stateDiagram-v2
    [*] --> Daftar
    Daftar --> Tambah: klik Tambah
    Tambah --> Validasi: submit
    Validasi --> Daftar: 201 berhasil
    Validasi --> Tambah: 409 nama/email duplikat
    Daftar --> Ubah: klik Edit (DPJP saja)
    Ubah --> Daftar: 200 berhasil
    Daftar --> Nonaktif: klik toggle
    Nonaktif --> Daftar
    Daftar --> Hapus: klik Hapus
    Hapus --> Daftar: 200 berhasil
    Hapus --> Daftar: 409 tertolak (akun sendiri / admin terakhir)
```

**Perbedaan penting:** DPJP bisa **diubah** (`PUT /api/dpjp/:id`), akun unit **tidak** — prototipe hanya menyediakan tambah, toggle, hapus. Produksi sebaiknya menambahkan `PUT /api/users/:id` untuk memperbaiki salah ketik nama petugas tanpa harus menghapus akun.

**Efek nonaktif DPJP:** DPJP nonaktif hilang dari *dropdown* formulir booking (`activeDpjpList`), tetapi booking lama yang memakai nama tersebut **tetap tampil normal** karena nama disimpan sebagai teks *snapshot*.

### 7.8 Alur Pemuatan Data Awal

```mermaid
sequenceDiagram
    participant F as Frontend (mount)
    participant B as Backend
    participant L as localStorage

    Note over F: useEffect(..., []) — sekali saat mount
    F->>B: GET /api/bookings
    alt Server tersedia
        B-->>F: [ ...data ]
        F->>F: setSchedules(data server)
    else Server tidak tersedia
        B-->>F: null
        F->>L: Baca sim_ok_schedules_v3
        L-->>F: data lokal / data demo
    end
    F->>B: GET /api/users
    F->>B: GET /api/dpjp
```

**Masalah pada pola ini:** sinkronisasi hanya terjadi **sekali saat halaman dimuat** (baris 913–950, dengan `[]` sebagai dependensi). Setelah itu frontend tidak pernah bertanya lagi ke server. Lihat [T-07](#t-07--data-basi-antar-pengguna).

Perhatikan juga syarat `&& serverBookings.length > 0` (baris 917): bila database benar-benar kosong, frontend **mengabaikan** jawaban server dan menampilkan 12 data demo dari `createInitialSchedules()`. Pada sistem produksi yang baru dipasang, ini membuat petugas mengira ada jadwal padahal tidak ada. **Syarat `length > 0` harus dihapus.**

---

## 8. Temuan Kritis & Perbaikan Wajib

Bagian ini adalah hasil utama *reverse engineering*: masalah yang **tidak boleh ikut terbawa** ke versi produksi. Diurutkan dari paling berisiko.

### T-01 — ID booking dibuat di browser

**Tingkat: Kritis** · Lokasi: baris 1191–1193

```js
id: `OK-${new Date().getFullYear()}-${String(schedules.length + 1).padStart(3, '0')}-${Math.floor(10 + Math.random() * 89)}`
```

ID dirakit dari **jumlah data di browser** + angka acak 2 digit. Dua browser dengan jumlah data sama yang memesan bersamaan akan menghasilkan awalan identik dan hanya mengandalkan 1 dari 89 kemungkinan acak untuk tidak bertabrakan. Bila bertabrakan, `PRIMARY KEY` menolak dan booking gagal tanpa sebab yang jelas bagi pengguna.

**Perbaikan:** ID dibuat database (`uuid` internal + `kode_booking` dari `SEQUENCE`, lihat 5.8). Backend mengabaikan `id` dari body request.

---

### T-02 — Kondisi balapan (*race condition*) pada pemesanan slot

**Tingkat: Kritis** · Lokasi: baris 1169–1178

Pemeriksaan bentrok dijalankan di browser terhadap salinan data lokal. Dua pengguna di dua komputer tidak melihat booking satu sama lain sampai halaman dimuat ulang.

**Skenario kegagalan nyata:**

```
10:00:00.000  Perawat IGD   membuka form  → melihat OK-1 jam 14:00 kosong
10:00:00.100  Perawat Poli  membuka form  → melihat OK-1 jam 14:00 kosong
10:00:12.000  Perawat IGD   tekan Simpan  → lolos, tersimpan
10:00:14.000  Perawat Poli  tekan Simpan  → lolos juga (datanya basi), tersimpan
              ⇒ Dua pasien dijadwalkan di OK-1 pukul 14:00
```

Ini kegagalan paling berbahaya dalam sistem — dua pasien dibawa ke meja operasi yang sama.

**Perbaikan:** `EXCLUDE USING gist` pada tabel `bookings` (lihat 5.6.1). Validasi browser tetap dipertahankan sebagai umpan balik instan, tetapi **database yang memutuskan**.

---

### T-03 — Password disimpan sebagai teks polos

**Tingkat: Kritis** · Lokasi: baris 194, 203, 212, 221, 230, 929

```js
password: '123',
```

Seluruh akun demo memakai password `'123'` dalam bentuk teks polos, tersimpan di `localStorage` yang dapat dibaca JavaScript mana pun di halaman itu. Baris 929 (`u.password || '123456'`) bahkan menyiratkan server ikut mengirim password dalam response.

**Perbaikan:**
- Hash dengan **Argon2id** (`memoryCost: 19456, timeCost: 2, parallelism: 1`) atau bcrypt *cost* ≥ 12
- Kolom `password_hash`, tidak pernah dikirim ke klien
- Hapus `u.password` dan seluruh pemetaannya dari `App.jsx`
- Wajib ganti password saat login pertama (`must_change_pw`)
- Kebijakan panjang minimal 12 karakter

---

### T-04 — Kegagalan penulisan terlihat seperti keberhasilan

**Tingkat: Tinggi** · Lokasi: baris 785–787 serta seluruh pemanggil yang mengabaikan response

```js
} catch {
  return null;      // jaringan putus, server mati, timeout — semua jadi `null`
}
```

Lalu pemanggilnya, misalnya pada perubahan status (baris 1236):

```js
await apiRequest(`/api/bookings/${id}/status`, {...});   // hasilnya tidak diperiksa sama sekali
setSchedules(prev => prev.map(...));                     // UI tetap diperbarui
showToast(`Status tindakan diperbarui menjadi "${newStatus}".`);  // tetap bilang berhasil
```

Pengguna melihat notifikasi hijau "berhasil" meski server menolak atau mati. Pada sistem jadwal operasi, petugas bisa yakin sebuah operasi sudah ditandai "Dibatalkan" padahal di database masih "Terjadwal".

**Perbaikan:**
- Bedakan tiga keadaan: *berhasil*, *gagal*, dan *luring* — jangan satukan jadi `null`
- Setiap operasi tulis wajib memeriksa hasilnya sebelum memperbarui UI dan menampilkan toast
- Bila luring: tampilkan banner "Tidak terhubung ke server" dan **nonaktifkan tombol simpan** — jangan diam-diam menulis ke `localStorage`

---

### T-05 — Endpoint ubah status & hapus tanpa pemeriksaan peran

**Tingkat: Tinggi** · Lokasi: baris 1235 dan 1249

Bandingkan dengan handler lain yang semuanya diawali `if (!isAdmin) return;`:

```js
const handleUpdateStatus = async (id, newStatus) => {   // ← tidak ada cek peran
const handleDeleteSchedule = async (id) => {            // ← tidak ada cek peran
```

Artinya **setiap petugas unit mana pun dapat menghapus booking unit lain** atau menandai operasi orang lain sebagai "Selesai". Tidak ada jejak siapa yang melakukannya.

**Perbaikan (perlu persetujuan pihak RS):**

| Aksi | Usulan hak akses |
|---|---|
| `Terjadwal → Berlangsung` | admin (petugas OK yang tahu operasi benar-benar dimulai) |
| `Berlangsung → Selesai` | admin |
| `→ Dibatalkan` | admin, **atau** unit pembuat booking itu sendiri + wajib isi alasan |
| Hapus booking | admin saja — dan sebaiknya diganti *soft delete* |

Apa pun keputusannya, **penegakan harus di backend**, bukan sekadar menyembunyikan tombol di UI.

---

### T-06 — Field audit dapat dipalsukan klien

**Tingkat: Tinggi** · Lokasi: baris 1198–1203

```js
inputBy:    currentUser.petugasName,
inputEmail: currentUser.email,
inputUnit:  currentUser.unitAsal,
createdAt:  new Date().toISOString(),
```

Keempatnya dikirim dari browser dalam body `POST /api/bookings`. Siapa pun yang dapat memanggil API secara langsung bisa mengirim nama dan email petugas lain. Untuk data rekam medis, jejak audit yang bisa dipalsukan sama saja dengan tidak ada jejak audit.

**Perbaikan:** backend mengisi keempatnya dari **sesi login**, mengabaikan nilai apa pun di body. `createdAt` memakai `now()` dari database.

---

### T-07 — Data basi antar pengguna

**Tingkat: Tinggi** · Lokasi: baris 913–950

Sinkronisasi hanya sekali saat *mount*, dengan `[]` sebagai dependensi `useEffect`. Petugas yang membuka aplikasi pukul 07:00 dan membiarkannya terbuka seharian **tidak akan pernah melihat** booking yang dibuat unit lain.

Pada sistem penjadwalan bersama, ini membatalkan sebagian besar manfaat sentralisasi.

**Perbaikan, pilih salah satu:**

| Opsi | Cara | Cocok untuk |
|---|---|---|
| *Polling* | Ambil ulang tiap 30 detik saat tab aktif | Paling sederhana, cukup untuk 4 kamar |
| **SSE** | `GET /api/events`, server mendorong perubahan | **Rekomendasi** — ringan, satu arah, mudah di-*proxy* |
| WebSocket | Dua arah | Berlebihan untuk kebutuhan ini |

Minimal: ambil ulang data saat tab browser kembali aktif (`visibilitychange`) dan setelah setiap operasi tulis.

---

### T-08 — Relasi disimpan sebagai teks, bukan referensi

**Tingkat: Sedang** · Lokasi: struktur objek booking

`dpjp`, `unitAsal`, `inputBy`, `inputEmail`, dan `penjamin` semuanya teks bebas yang disalin ke setiap baris booking. Memperbaiki satu salah ketik nama dokter berarti memperbarui ratusan baris, dan ketidakcocokan tidak akan terdeteksi.

**Perbaikan:** FK + kolom *snapshot* (lihat 5.6). Pola ini memberi dua hal sekaligus: integritas referensial untuk pelaporan, dan keutuhan historis untuk audit.

---

### T-09 — Usia disimpan sebagai teks bebas

**Tingkat: Sedang** · Lokasi: `usia: '46 Thn'`

Nilai seperti `'46 Thn'`, `'3 Bln'`, atau `'-'` tidak bisa diurutkan, difilter, atau dirata-ratakan. Laporan "rerata usia pasien bedah ortopedi" mustahil dibuat.

**Perbaikan:** kolom `usia_tahun smallint` untuk perhitungan + `usia_teks text` untuk kasus non-baku (bayi dalam bulan/hari). Lebih baik lagi: simpan `tanggal_lahir date` dan hitung usia saat dibutuhkan.

---

### T-10 — Tidak ada validasi batas jam operasional

**Tingkat: Sedang** · Lokasi: tidak ada kode yang memvalidasi

Booking mulai pukul 21:00 dengan durasi 8 jam diterima tanpa peringatan, berakhir pukul 05:00 keesokan hari — di luar jam operasional dan melintasi tanggal.

**Perbaikan:** `CHECK (jam_mulai + durasi_jam <= 22)` (lihat 5.6) + validasi serupa di formulir.

---

### T-11 — Tombol "Reset Demo" ada di produksi

**Tingkat: Sedang** · Lokasi: baris 1264–1271, tombol di 1385 & 1416

```js
const confirmResetDemoData = () => {
  setSchedules(createInitialSchedules());   // menimpa SELURUH jadwal
  setDpjpList(INITIAL_DPJP_LIST);           // menimpa SELURUH master DPJP
  ...
};
```

Tombol ini tampil di navbar untuk **semua peran**, termasuk petugas unit. Pada versi berbackend, ini berpotensi menghapus data operasi sungguhan.

**Perbaikan:** hapus seluruhnya dari *build* produksi. Bila perlu untuk pelatihan, sediakan sebagai basis data terpisah di lingkungan *staging*.

---

### T-12 — Tidak ada paginasi

**Tingkat: Sedang**

`GET /api/bookings` mengembalikan seluruh riwayat, dan semua filter dijalankan di browser. Dengan 4 kamar × 15 slot × 250 hari kerja, setahun bisa menghasilkan belasan ribu baris yang harus diunduh setiap kali halaman dibuka.

**Perbaikan:** filter, urutkan, dan paginasi di SQL. Parameter sudah didaftarkan di 6.4.

---

### T-13 — Tanggal "hari ini" diambil dari browser

**Tingkat: Rendah** · Lokasi: baris 366

`getLocalTodayString()` membaca jam sistem komputer pengguna. Satu komputer RS yang zona waktu atau tanggalnya salah akan menampilkan jadwal hari yang keliru.

**Perbaikan:** jadikan tanggal server sebagai acuan (lewat `GET /api/me` atau header response).

---

### T-14 — Berkas tunggal 4.273 baris

**Tingkat: Rendah** (utang teknis, bukan cacat fungsi)

Seluruh aplikasi berada dalam satu `App.jsx`. Tidak bisa diuji per bagian, sulit dikerjakan lebih dari satu orang, dan setiap perubahan kecil memuat ulang semuanya.

**Perbaikan:** pecah menjadi struktur yang diusulkan di 9.2.

---

### 8.1 Ringkasan Prioritas

| Kode | Temuan | Tingkat | Harus selesai di |
|---|---|:---:|---|
| T-02 | Race condition pemesanan slot | 🔴 Kritis | Fase 1 |
| T-03 | Password teks polos | 🔴 Kritis | Fase 1 |
| T-01 | ID dibuat browser | 🔴 Kritis | Fase 1 |
| T-06 | Field audit bisa dipalsukan | 🟠 Tinggi | Fase 1 |
| T-05 | Endpoint tanpa cek peran | 🟠 Tinggi | Fase 1 |
| T-04 | Gagal tampak berhasil | 🟠 Tinggi | Fase 2 |
| T-07 | Data basi antar pengguna | 🟠 Tinggi | Fase 2 |
| T-11 | Tombol Reset Demo | 🟡 Sedang | Fase 1 (cukup hapus) |
| T-08 | Relasi berupa teks | 🟡 Sedang | Fase 1 (desain skema) |
| T-10 | Batas jam operasional | 🟡 Sedang | Fase 1 (constraint) |
| T-09 | Usia teks bebas | 🟡 Sedang | Fase 2 |
| T-12 | Tanpa paginasi | 🟡 Sedang | Fase 3 |
| T-13 | Tanggal dari browser | 🟢 Rendah | Fase 3 |
| T-14 | Berkas tunggal | 🟢 Rendah | Fase 2 |

---

## 9. Arsitektur Target

### 9.1 Gambaran Sistem

```mermaid
flowchart TB
    subgraph Klien["Jaringan Internal RS"]
        B1["Browser — Poli Bedah"]
        B2["Browser — IGD"]
        B3["Browser — Admin OK"]
    end

    subgraph Server["Server RS (on-premise)"]
        NG["Nginx<br/>TLS · berkas statis · proxy /api"]
        API["Node.js + Express<br/>REST API · sesi · validasi"]
        PG[("PostgreSQL 16<br/>constraint anti-bentrok")]
        BK["pg_dump harian<br/>→ NAS RS"]
    end

    B1 & B2 & B3 -->|HTTPS| NG
    NG -->|/| API
    API -->|pool pg| PG
    PG -.-> BK
```

**Keputusan arsitektur: *on-premise*, bukan *cloud*.** Data operasi berisi nama pasien, nomor rekam medis, dan diagnosis — data pribadi bersifat spesifik menurut UU PDP. Menempatkannya di server rumah sakit sendiri menghindari persoalan pemindahan data lintas negara sekaligus menjaga sistem tetap jalan saat internet RS terputus.

### 9.2 Struktur Proyek

```
simok/
├─ backend/
│  ├─ src/
│  │  ├─ app.js                   # bootstrap Express
│  │  ├─ db.js                    # pool pg + helper transaksi
│  │  ├─ middleware/
│  │  │  ├─ auth.js               # requireAuth, requireAdmin
│  │  │  ├─ errorHandler.js       # SELALU membalas JSON (lihat 6.1)
│  │  │  └─ rateLimit.js
│  │  ├─ routes/
│  │  │  ├─ auth.routes.js        # login, logout, me, change-password
│  │  │  ├─ bookings.routes.js
│  │  │  ├─ users.routes.js
│  │  │  ├─ dpjp.routes.js
│  │  │  └─ reference.routes.js
│  │  ├─ services/
│  │  │  ├─ booking.service.js    # termasuk penanganan 23P01
│  │  │  └─ audit.service.js
│  │  └─ schemas/                 # skema validasi Zod
│  ├─ migrations/                 # node-pg-migrate
│  │  ├─ 001_extensions_enums.sql
│  │  ├─ 002_reference_tables.sql
│  │  ├─ 003_users.sql
│  │  ├─ 004_dpjp.sql
│  │  ├─ 005_bookings.sql
│  │  ├─ 006_audit.sql
│  │  ├─ 007_triggers.sql
│  │  └─ 008_views.sql
│  ├─ seeds/                      # data referensi dari Lampiran 11
│  └─ tests/
│
├─ frontend/                      # pecahan dari App.jsx
│  ├─ src/
│  │  ├─ main.jsx
│  │  ├─ App.jsx                  # hanya router + layout
│  │  ├─ api/client.js            # pengganti apiRequest — memperbaiki T-04
│  │  ├─ context/AuthContext.jsx
│  │  ├─ hooks/
│  │  │  ├─ useBookings.js
│  │  │  └─ useReference.js
│  │  ├─ components/
│  │  │  ├─ BrosHospitalLogo.jsx
│  │  │  ├─ StatusBadge.jsx
│  │  │  ├─ JenisBadge.jsx
│  │  │  └─ ScheduleDetailModal.jsx
│  │  ├─ views/
│  │  │  ├─ LoginView.jsx
│  │  │  ├─ DashboardView.jsx
│  │  │  ├─ CalendarView.jsx
│  │  │  ├─ BookingFormView.jsx
│  │  │  ├─ AllRecapView.jsx
│  │  │  ├─ RoomRecapView.jsx
│  │  │  ├─ MasterDpjpView.jsx
│  │  │  └─ UnitUsersView.jsx
│  │  └─ lib/slotUtils.js         # formatHour, getEndHour, dll
│  └─ vite.config.js              # proxy /api → localhost:3001
│
└─ docs/
   └─ PRD.md                      # dokumen ini
```

### 9.3 Tumpukan Teknologi

| Lapisan | Pilihan | Alasan |
|---|---|---|
| Frontend | React 19 + Vite | Sudah dipakai prototipe |
| Styling | Tailwind CSS v3 | Seluruh UI prototipe memakainya |
| Ikon | lucide-react | Sudah dipakai prototipe |
| Backend | Node.js 22 LTS + Express 5 | Satu bahasa dengan frontend |
| Validasi | Zod | Skema jadi satu sumber kebenaran, bisa dipakai bersama |
| Database | PostgreSQL 16 | `EXCLUDE USING gist` tidak tergantikan di sini |
| Driver | `pg` (node-postgres) | Kueri eksplisit, tanpa lapisan ORM yang menyembunyikan SQL |
| Migrasi | node-pg-migrate | Migrasi berbasis SQL murni |
| Hash password | `argon2` | Rekomendasi OWASP terkini |
| Sesi | `express-session` + `connect-pg-simple` | Sesi di database, tahan *restart* |
| Proxy | Nginx | TLS, berkas statis, *gzip* |
| Proses | systemd atau PM2 | Jalan otomatis saat server *boot* |
| Backup | `pg_dump` via cron | Harian ke NAS RS, simpan 30 hari |

> **Catatan soal ORM:** Prisma dan Sequelize tidak mendukung `EXCLUDE USING gist` secara langsung dan cenderung menyembunyikan kode error PostgreSQL yang justru kita andalkan (`23P01`). Gunakan `pg` dan tulis SQL secara eksplisit.

---

## 10. Rencana Implementasi Bertahap

### Fase 1 — Fondasi Backend & Database

**Tujuan:** data tersimpan permanen dan bentrok mustahil terjadi.

| # | Pekerjaan | Keluaran |
|---|---|---|
| 1.1 | Pasang PostgreSQL 16, buat basis data `simok` | Basis data siap |
| 1.2 | Tulis migrasi 001–008 (lihat 9.2) | Skema lengkap sesuai Bagian 5 |
| 1.3 | *Seed* data referensi dari Lampiran 11 | 4 kamar, 11 unit, 11 spesialisasi, 4 penjamin, 8 DPJP |
| 1.4 | Uji `EXCLUDE` constraint | **Uji wajib:** dua `INSERT` paralel pada slot sama → satu ditolak `23P01` |
| 1.5 | Bootstrap Express + pool `pg` + `errorHandler` JSON | Server menyala, `/api/health` membalas JSON |
| 1.6 | Autentikasi: Argon2id, sesi, `requireAuth`, `requireAdmin` | T-03 selesai |
| 1.7 | Implementasi 14 endpoint sesuai Bagian 6 | API lengkap |
| 1.8 | Isi field audit dari sesi, abaikan dari body | T-06 selesai |
| 1.9 | Tegakkan peran pada ubah-status & hapus | T-05 selesai |
| 1.10 | Hapus tombol & fungsi Reset Demo dari frontend | T-11 selesai |

**Kriteria selesai Fase 1:**
- [ ] Dua booking bersamaan pada slot sama → satu berhasil, satu dapat `409` dengan pesan jelas
- [ ] Tidak ada satu pun password dalam bentuk teks polos di mana pun di sistem
- [ ] `POST /api/bookings` mengabaikan `id`, `inputBy`, `inputEmail`, `createdAt` dari body
- [ ] Petugas berperan `unit` mendapat `403` saat memanggil `DELETE /api/dpjp/:id` langsung lewat `curl`
- [ ] Setiap respons error berbentuk JSON, bukan HTML

### Fase 2 — Integrasi Frontend

**Tujuan:** frontend hanya bergantung pada server, tidak lagi pada `localStorage`.

| # | Pekerjaan | Menutup |
|---|---|---|
| 2.1 | Tulis ulang `apiRequest` → `api/client.js` yang membedakan berhasil/gagal/luring | T-04 |
| 2.2 | Hapus seluruh jalur *fallback* `localStorage` untuk data | T-04 |
| 2.3 | Hapus *fallback* login lokal (baris 986–992) | Keamanan |
| 2.4 | Hapus syarat `&& length > 0` pada sinkronisasi awal | Bug data demo (7.8) |
| 2.5 | Pulihkan sesi lewat `GET /api/me`, bukan `localStorage` | Keamanan |
| 2.6 | Ambil data referensi dari `GET /api/reference` | T-08 |
| 2.7 | Tampilkan pesan error server (`409` bentrok) di UI | T-04 |
| 2.8 | *Polling* / SSE untuk pembaruan langsung | T-07 |
| 2.9 | Pecah `App.jsx` sesuai struktur 9.2 | T-14 |
| 2.10 | Pisahkan `usia_tahun` dan `usia_teks` di formulir | T-09 |

**Kriteria selesai Fase 2:**
- [ ] Matikan backend → aplikasi menampilkan banner "Tidak terhubung", tombol simpan nonaktif, **tidak** diam-diam menyimpan ke `localStorage`
- [ ] Booking dibuat di komputer A muncul di komputer B dalam ≤ 30 detik
- [ ] Bersihkan `localStorage` → data tetap utuh setelah muat ulang

### Fase 3 — Pengerasan & Operasional

| # | Pekerjaan | Menutup |
|---|---|---|
| 3.1 | Paginasi + filter sisi server | T-12 |
| 3.2 | Ekspor CSV sisi server | T-12 |
| 3.3 | Tanggal "hari ini" dari server | T-13 |
| 3.4 | Riwayat status di modal detail | Audit |
| 3.5 | Nginx + TLS (sertifikat internal RS) | Keamanan |
| 3.6 | `pg_dump` harian + **uji pemulihan** | Operasional |
| 3.7 | Pemantauan: `/api/health`, log, peringatan | Operasional |
| 3.8 | Uji beban: 20 pengguna bersamaan | Kinerja |
| 3.9 | Pelatihan petugas + buku manual | Adopsi |
| 3.10 | Jalan paralel dengan buku manual selama 2 minggu | Mitigasi risiko |

> **3.6 patut digarisbawahi:** backup yang belum pernah diuji pemulihannya bukan backup. Jadwalkan satu kali uji pemulihan penuh ke server cadangan sebelum sistem dinyatakan siap pakai.

### 10.1 Migrasi Data Prototipe

Bila ada data uji di `localStorage` yang ingin dipindahkan:

```js
// Jalankan di Console browser, lalu simpan hasilnya sebagai JSON
copy(JSON.stringify({
  bookings: JSON.parse(localStorage.getItem('sim_ok_schedules_v3')  || '[]'),
  users:    JSON.parse(localStorage.getItem('sim_ok_unit_users_v3') || '[]'),
  dpjp:     JSON.parse(localStorage.getItem('sim_ok_dpjp_master_v1')|| '[]'),
}, null, 2));
```

Catatan saat mengimpor:
- `usia` perlu diurai: `'46 Thn'` → `usia_tahun = 46`; `'3 Bln'` → `usia_teks = '3 Bln'`
- `unitAsal`, `penjamin`, `dpjp` perlu dipetakan ke FK; nilai yang tak dikenal → buat barunya atau tandai untuk ditinjau
- `inputEmail` dipetakan ke `users.id`; bila tak ditemukan, arahkan ke akun sistem khusus `migrasi@rs.local`
- **Jalankan impor dengan constraint `EXCLUDE` aktif** — bila data prototipe mengandung bentrok (sangat mungkin, mengingat T-02), impor akan menolaknya dan justru menunjukkan baris mana yang bermasalah

---

## 11. Lampiran: Data Referensi

Seluruh nilai di bawah diambil langsung dari konstanta prototipe dan menjadi isi *seed* database.

### 11.1 Kamar Operasi

```sql
INSERT INTO operating_rooms (id, name, short_name, specialty, color_token, sort_order) VALUES
('OK-1', 'Kamar Operasi 1 (OK 1)', 'OK 1', 'Bedah Umum & Digestif',    'teal',   1),
('OK-2', 'Kamar Operasi 2 (OK 2)', 'OK 2', 'Bedah Ortopedi & Saraf',   'blue',   2),
('OK-3', 'Kamar Operasi 3 (OK 3)', 'OK 3', 'Obsgyn & Bedah Anak',      'indigo', 3),
('OK-4', 'Kamar Operasi 4 (OK 4)', 'OK 4', 'THT, Mata & Bedah Cito',   'amber',  4);
```

### 11.2 Unit Asal (11)

```sql
INSERT INTO units (name, kind, sort_order) VALUES
('Poli Bedah Umum',                'poli',  1),
('Poli Bedah Ortopedi',            'poli',  2),
('Poli Obsgyn',                    'poli',  3),
('Poli Bedah Saraf',               'poli',  4),
('Poli THT-KL',                    'poli',  5),
('Poli Mata',                      'poli',  6),
('Poli Urologi',                   'poli',  7),
('Poli Bedah Anak',                'poli',  8),
('IGD (Instalasi Gawat Darurat)',  'igd',   9),
('Rawat Inap / Bangsal',           'ranap', 10),
('ICU / HCU',                      'icu',   11),
('Instalasi Bedah Sentral (OK)',   'ok',    12);
```

> Baris terakhir tidak ada di `UNIT_ASAL_LIST` prototipe, tetapi dipakai sebagai `unitAsal` akun admin (baris 192). Harus ikut di-*seed*, jika tidak FK `users.unit_id` akan gagal.

### 11.3 Spesialisasi DPJP (11)

```sql
INSERT INTO specialties (name, sort_order) VALUES
('Bedah Umum',                        1),
('Bedah Digestif',                    2),
('Bedah Ortopedi & Traumatologi',     3),
('Obstetri & Ginekologi (Obsgyn)',    4),
('Bedah Saraf',                       5),
('THT-KL',                            6),
('Ilmu Kesehatan Mata',               7),
('Urologi',                           8),
('Bedah Anak',                        9),
('Bedah Plastik & Rekonstruksi',     10),
('Bedah Toraks Kardiovaskular',      11);
```

### 11.4 Penjamin (4)

```sql
INSERT INTO payers (name, sort_order) VALUES
('BPJS Kesehatan',              1),
('Umum / Pribadi',              2),
('Asuransi Swasta',             3),
('Jasa Raharja / Perusahaan',   4);
```

> Perhatikan: formulir booking memakai label `'Jasa Raharja / Perusahaan'`, sedangkan salah satu data demo menyimpan `'Jasa Raharja / BPJS'` (baris 522). Ketidakcocokan ini harus dibereskan saat migrasi.

### 11.5 Master DPJP Awal (8)

| Nama | Spesialisasi | Kode (SIP) |
|---|---|---|
| dr. Hendra Wijaya, Sp.B | Bedah Umum | SIP-440/012/B |
| dr. Ratna Kusuma, Sp.OG | Obstetri & Ginekologi (Obsgyn) | SIP-440/045/OG |
| dr. Bima Pratama, Sp.OT | Bedah Ortopedi & Traumatologi | SIP-440/078/OT |
| dr. Suryani Putri, Sp.THT-KL | THT-KL | SIP-440/091/THT |
| dr. Arif Nugroho, Sp.BS | Bedah Saraf | SIP-440/104/BS |
| dr. Maya Sari, Sp.M | Ilmu Kesehatan Mata | SIP-440/119/M |
| dr. Denny Kurniawan, Sp.U | Urologi | SIP-440/133/U |
| dr. Laksmi Dewi, Sp.BA | Bedah Anak | SIP-440/152/BA |

### 11.6 Akun Awal (5)

| Email | Nama Petugas | Unit | Peran |
|---|---|---|---|
| `admin.ok@rs.local` | Ns. Komang Sari, S.Kep | Instalasi Bedah Sentral (OK) | **admin** |
| `poli.bedah@rs.local` | Ns. Made Ayu, A.Md.Kep | Poli Bedah Umum | unit |
| `poli.obgyn@rs.local` | Bd. Luh Putu, S.Tr.Keb | Poli Obsgyn | unit |
| `igd@rs.local` | Ns. Wayan Darma, S.Kep | IGD (Instalasi Gawat Darurat) | unit |
| `rawat.inap@rs.local` | Ns. Kadek Adi, S.Kep | Rawat Inap / Bangsal | unit |

> Password prototipe (`'123'`) **tidak boleh ikut di-*seed***. Buat password acak kuat per akun saat *seeding*, cetak sekali untuk diserahkan ke masing-masing unit, dan setel `must_change_pw = true`.
>
> Domain `@rs.local` adalah domain internal. Konfirmasikan ke bagian IT RS apakah akan memakai domain email RS yang sebenarnya.

### 11.7 Slot & Durasi

```sql
-- SLOT_HOURS: jam mulai yang boleh dipilih
-- 7,8,9,10,11,12,13,14,15,16,17,18,19,20,21  (15 slot)

-- DURATION_HOUR_OPTIONS: durasi yang boleh dipilih
-- 1,2,3,4,5,6,7,8  (jam)
```

### 11.8 Nilai ENUM

| Tipe | Nilai sah |
|---|---|
| `user_role` | `admin`, `unit` |
| `booking_status` | `Terjadwal`, `Berlangsung`, `Selesai`, `Dibatalkan` |
| `booking_jenis` | `Elektif`, `Cito` |

### 11.9 Kolom Ekspor CSV (18)

Urutan ini harus dipertahankan agar berkas rekap lama tetap kompatibel:

```
ID Booking, Tanggal, Kamar Operasi, Jam Mulai, Jam Selesai, Durasi (Slot/Jam),
No RM, Nama Pasien, Usia, Unit Asal, Diagnosis, Tindakan, Jenis, DPJP,
Penjamin, Status, Petugas Penginput, Email Unit Penginput
```

---

## 12. Pertanyaan Terbuka untuk Pihak Rumah Sakit

Hal-hal berikut tidak dapat disimpulkan dari kode dan membutuhkan keputusan manajemen sebelum Fase 1 dimulai:

1. **Hak ubah status (T-05).** Bolehkah perawat poli menandai operasi "Berlangsung" / "Selesai", atau hanya petugas OK?
2. **Hak hapus (T-05).** Siapa yang boleh membatalkan booking? Apakah unit pembuat boleh membatalkan miliknya sendiri?
3. **Penghapusan permanen.** Setujukah mengganti "hapus" menjadi "batal" permanen demi jejak audit rekam medis?
4. **Jam operasional.** Apakah 07:00–21:00 berlaku setiap hari termasuk Sabtu–Minggu? Apakah ada jam khusus untuk Cito di luar itu?
5. **Operasi lintas tengah malam.** Mungkinkah terjadi? Bila ya, model slot harian perlu disesuaikan.
6. **Kasus Cito di kamar penuh.** Bila operasi darurat butuh slot yang sudah dipesan operasi elektif, apa prosedurnya? Sistem saat ini sama sekali tidak mengenal konsep prioritas.
7. **Masa simpan data.** Berapa lama data jadwal operasi harus disimpan sesuai kebijakan rekam medis RS?
8. **Domain email akun.** Tetap `@rs.local` atau memakai domain email resmi RS?
9. **Durasi sesi login.** 8 jam (satu sif) sesuai, atau perlu lebih pendek?
10. **Integrasi SIMRS.** Apakah nomor RM dan identitas pasien nantinya harus ditarik dari SIMRS, bukan diketik manual?

---

*Dokumen ini disusun berdasarkan pembacaan menyeluruh atas `Sistem Booking Kamar Operasi (SIM-OK) (3).jsx` (4.273 baris). Setiap aturan bisnis, nilai konstanta, dan temuan disertai rujukan nomor baris agar dapat diverifikasi ulang.*
