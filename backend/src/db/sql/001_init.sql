-- ============================================================================
-- SIM-OK BROS HOSPITAL — Skema PostgreSQL
-- Mengikuti PRD.md Bagian 5 (Skema Database PostgreSQL)
--
-- Berkas ini adalah SUMBER KEBENARAN untuk struktur database.
-- server/db/schema.js hanyalah cerminannya untuk keperluan query Drizzle ORM.
-- Bila mengubah tabel di sini, ubah juga di sana.
-- ============================================================================

-- ---------------------------------------------------------------------------
-- 5.2 Ekstensi & Tipe
-- ---------------------------------------------------------------------------
CREATE EXTENSION IF NOT EXISTS "pgcrypto";    -- gen_random_uuid()
CREATE EXTENSION IF NOT EXISTS "btree_gist";  -- WAJIB untuk EXCLUDE anti-bentrok
CREATE EXTENSION IF NOT EXISTS "citext";      -- email unik tanpa peka huruf besar/kecil
CREATE EXTENSION IF NOT EXISTS "unaccent";    -- pencarian nama pasien tanpa aksen

CREATE TYPE user_role      AS ENUM ('admin', 'unit');
CREATE TYPE booking_status AS ENUM ('Terjadwal', 'Berlangsung', 'Selesai', 'Dibatalkan');
CREATE TYPE booking_jenis  AS ENUM ('Elektif', 'Cito');

-- ---------------------------------------------------------------------------
-- 5.3 Tabel Referensi
-- ---------------------------------------------------------------------------
CREATE TABLE operating_rooms (
    id            text PRIMARY KEY,                     -- 'OK-1' .. 'OK-4'
    name          text        NOT NULL,                 -- 'Kamar Operasi 1 (OK 1)'
    short_name    text        NOT NULL,                 -- 'OK 1'
    specialty     text        NOT NULL,                 -- 'Bedah Umum & Digestif'
    color_token   text        NOT NULL DEFAULT 'teal',  -- 'teal'|'blue'|'indigo'|'amber'
    slot_start    smallint    NOT NULL DEFAULT 7,       -- jam buka
    slot_end      smallint    NOT NULL DEFAULT 21,      -- jam mulai terakhir yang boleh dipesan
    active        boolean     NOT NULL DEFAULT true,
    sort_order    smallint    NOT NULL DEFAULT 0,
    created_at    timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT operating_rooms_jam_valid CHECK (slot_start < slot_end)
);

CREATE TABLE units (
    id            smallserial PRIMARY KEY,
    name          text        NOT NULL UNIQUE,          -- 'Poli Bedah Umum'
    kind          text        NOT NULL DEFAULT 'poli'
                  CHECK (kind IN ('poli','igd','ranap','icu','ok')),
    active        boolean     NOT NULL DEFAULT true,
    sort_order    smallint    NOT NULL DEFAULT 0
);

CREATE TABLE specialties (
    id            smallserial PRIMARY KEY,
    name          text        NOT NULL UNIQUE,          -- 'Bedah Ortopedi & Traumatologi'
    active        boolean     NOT NULL DEFAULT true,
    sort_order    smallint    NOT NULL DEFAULT 0
);

CREATE TABLE payers (
    id            smallserial PRIMARY KEY,
    name          text        NOT NULL UNIQUE,          -- 'BPJS Kesehatan'
    active        boolean     NOT NULL DEFAULT true,
    sort_order    smallint    NOT NULL DEFAULT 0
);

-- ---------------------------------------------------------------------------
-- 5.4 Tabel Pengguna
-- ---------------------------------------------------------------------------
CREATE TABLE users (
    id             uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
    email          citext      NOT NULL UNIQUE,
    password_hash  text        NOT NULL,                -- scrypt. JANGAN PERNAH teks polos.
    nama_petugas   text        NOT NULL,
    unit_id        smallint    NOT NULL REFERENCES units(id),
    role           user_role   NOT NULL DEFAULT 'unit',
    active         boolean     NOT NULL DEFAULT true,
    last_login_at  timestamptz,
    must_change_pw boolean     NOT NULL DEFAULT true,
    created_at     timestamptz NOT NULL DEFAULT now(),
    updated_at     timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT users_email_format CHECK (email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$')
);

CREATE INDEX users_unit_idx ON users (unit_id) WHERE active;

-- ---------------------------------------------------------------------------
-- Sesi login (cookie httpOnly menyimpan id sesi, bukan data pengguna)
-- Tidak ada di PRD; menggantikan penyimpanan sesi di localStorage.
-- ---------------------------------------------------------------------------
CREATE TABLE sessions (
    id            text        PRIMARY KEY,              -- token acak 32 byte (hex)
    user_id       uuid        NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at    timestamptz NOT NULL DEFAULT now(),
    expires_at    timestamptz NOT NULL,
    user_agent    text,
    ip_address    inet
);

CREATE INDEX sessions_user_idx    ON sessions (user_id);
CREATE INDEX sessions_expires_idx ON sessions (expires_at);

-- ---------------------------------------------------------------------------
-- 5.5 Tabel Master DPJP
-- ---------------------------------------------------------------------------
CREATE TABLE dpjp (
    id             uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
    nama           text        NOT NULL,
    specialty_id   smallint    REFERENCES specialties(id),
    kode_dokter    text,
    active         boolean     NOT NULL DEFAULT true,
    created_at     timestamptz NOT NULL DEFAULT now(),
    updated_at     timestamptz NOT NULL DEFAULT now()
);

-- AB-18: nama DPJP unik, tidak peka huruf besar/kecil
CREATE UNIQUE INDEX dpjp_nama_unik  ON dpjp (lower(trim(nama)));
CREATE INDEX        dpjp_active_idx ON dpjp (active, nama);

-- ---------------------------------------------------------------------------
-- 5.6 Tabel Booking (inti sistem)
-- ---------------------------------------------------------------------------
CREATE TABLE bookings (
    id                 uuid           PRIMARY KEY DEFAULT gen_random_uuid(),
    kode_booking       text           NOT NULL UNIQUE,  -- 'OK-2026-00042' dari sekuens

    -- === Penjadwalan ===
    tanggal            date           NOT NULL,
    room_id            text           NOT NULL REFERENCES operating_rooms(id),
    jam_mulai          smallint       NOT NULL,         -- 7..21
    durasi_jam         smallint       NOT NULL,         -- 1..8

    -- === Identitas pasien ===
    no_rm              text           NOT NULL,
    nama_pasien        text           NOT NULL,
    usia_tahun         smallint,                        -- numerik, bukan '46 Thn'
    usia_teks          text,                            -- teks asli bila tak baku ('3 Bln')

    -- === Klinis ===
    unit_asal_id       smallint       NOT NULL REFERENCES units(id),
    diagnosis          text,
    tindakan           text           NOT NULL,
    dpjp_id            uuid           REFERENCES dpjp(id) ON DELETE SET NULL,
    dpjp_nama_snapshot text           NOT NULL,         -- nama DPJP SAAT booking dibuat (audit)
    jenis              booking_jenis  NOT NULL DEFAULT 'Elektif',
    payer_id           smallint       NOT NULL REFERENCES payers(id),
    catatan            text,

    -- === Status ===
    status             booking_status NOT NULL DEFAULT 'Terjadwal',

    -- === Jejak audit penginput ===
    created_by         uuid           NOT NULL REFERENCES users(id),
    created_by_nama    text           NOT NULL,
    created_by_email   text           NOT NULL,
    created_by_unit    text           NOT NULL,
    created_at         timestamptz    NOT NULL DEFAULT now(),
    updated_at         timestamptz    NOT NULL DEFAULT now(),

    -- === Kolom turunan untuk anti-bentrok ===
    rentang_waktu      tsrange        GENERATED ALWAYS AS (
                           tsrange(
                               tanggal + (jam_mulai * interval '1 hour'),
                               tanggal + ((jam_mulai + durasi_jam) * interval '1 hour'),
                               '[)'                     -- AB-10: akhir eksklusif
                           )
                       ) STORED,

    -- === Batasan ===
    CONSTRAINT bookings_jam_mulai_valid
        CHECK (jam_mulai BETWEEN 7 AND 21),                         -- AB-02
    CONSTRAINT bookings_durasi_valid
        CHECK (durasi_jam BETWEEN 1 AND 8),                         -- AB-06
    CONSTRAINT bookings_selesai_dalam_jam_operasional
        CHECK (jam_mulai + durasi_jam <= 22),                       -- T-10
    CONSTRAINT bookings_usia_wajar
        CHECK (usia_tahun IS NULL OR usia_tahun BETWEEN 0 AND 130)
);

-- 5.6.1 Constraint anti-bentrok — bagian terpenting seluruh sistem.
-- Mencegah dua pasien terjadwal di kamar & waktu yang sama, berapa pun
-- jumlah proses aplikasi yang berjalan paralel. Menutup T-02 (race condition)
-- yang mustahil ditutup dari sisi aplikasi.
ALTER TABLE bookings
  ADD CONSTRAINT bookings_tidak_boleh_bentrok
  EXCLUDE USING gist (
      room_id       WITH =,     -- kamar sama
      rentang_waktu WITH &&     -- DAN waktunya tumpang-tindih
  )
  WHERE (status <> 'Dibatalkan');  -- AB-09: booking batal tidak memblokir slot

-- 5.6.2 Indeks
CREATE INDEX bookings_tanggal_room_idx ON bookings (tanggal, room_id)
                                       WHERE status <> 'Dibatalkan';
CREATE INDEX bookings_tanggal_idx      ON bookings (tanggal DESC);
CREATE INDEX bookings_status_idx       ON bookings (status);
CREATE INDEX bookings_dpjp_idx         ON bookings (dpjp_id);
CREATE INDEX bookings_unit_idx         ON bookings (unit_asal_id);
CREATE INDEX bookings_created_by_idx   ON bookings (created_by);
CREATE INDEX bookings_no_rm_idx        ON bookings (no_rm);

-- Pencarian bebas (nama pasien / no RM / tindakan / DPJP) — AB-20
CREATE INDEX bookings_search_idx ON bookings
    USING gin (to_tsvector('indonesian',
        coalesce(nama_pasien,'')        || ' ' ||
        coalesce(no_rm,'')             || ' ' ||
        coalesce(tindakan,'')          || ' ' ||
        coalesce(dpjp_nama_snapshot,'')));

-- ---------------------------------------------------------------------------
-- 5.7 Tabel Audit
-- ---------------------------------------------------------------------------
CREATE TABLE booking_status_history (
    id            bigserial      PRIMARY KEY,
    booking_id    uuid           NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
    status_lama   booking_status,
    status_baru   booking_status NOT NULL,
    changed_by    uuid           NOT NULL REFERENCES users(id),
    changed_at    timestamptz    NOT NULL DEFAULT now(),
    alasan        text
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

-- ---------------------------------------------------------------------------
-- 5.8 Sekuens Kode Booking & Trigger
-- ---------------------------------------------------------------------------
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

-- Catat setiap perubahan status secara otomatis.
-- app.current_user_id diisi backend lewat SET LOCAL sebelum UPDATE.
CREATE OR REPLACE FUNCTION log_status_change() RETURNS trigger AS $$
BEGIN
    IF TG_OP = 'UPDATE' AND NEW.status IS DISTINCT FROM OLD.status THEN
        INSERT INTO booking_status_history (booking_id, status_lama, status_baru, changed_by)
        VALUES (NEW.id, OLD.status, NEW.status,
                coalesce(nullif(current_setting('app.current_user_id', true), '')::uuid,
                         NEW.created_by));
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

-- Cegah admin aktif terakhir dinonaktifkan/dihapus (aturan 3.3)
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

-- ---------------------------------------------------------------------------
-- 5.9 View Bantu
-- ---------------------------------------------------------------------------
-- Dipakai GET /api/bookings: bentuk datar camelCase sesuai ekspektasi frontend.
CREATE VIEW v_bookings_api AS
SELECT
    b.kode_booking                            AS "id",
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

-- Okupansi harian per kamar (AB-05)
CREATE VIEW v_okupansi_harian AS
SELECT
    b.tanggal,
    b.room_id,
    count(*)                                   AS jumlah_operasi,
    sum(b.durasi_jam)                          AS slot_terpakai,
    (r.slot_end - r.slot_start + 1)            AS slot_kapasitas,
    least(100, round(sum(b.durasi_jam)::numeric
          / (r.slot_end - r.slot_start + 1) * 100)) AS okupansi_persen,
    count(*) FILTER (WHERE b.jenis = 'Cito')     AS jumlah_cito,
    count(*) FILTER (WHERE b.status = 'Selesai') AS jumlah_selesai
FROM bookings b
JOIN operating_rooms r ON r.id = b.room_id
WHERE b.status <> 'Dibatalkan'
GROUP BY b.tanggal, b.room_id, r.slot_start, r.slot_end;
