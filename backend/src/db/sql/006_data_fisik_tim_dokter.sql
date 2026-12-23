-- ============================================================================
-- Data fisik pasien & tim dokter pendamping untuk Display Ruang Dokter
-- (Acara OK): Berat, Tinggi, Gender, Dr. Anak, dan Anestesiolog.
--
-- Semua kolom opsional (NULL) supaya booking lama tetap sah dan petugas unit
-- tidak dipaksa mengisi data yang belum diketahui saat booking dibuat.
--
-- Dokter anak & anestesi disimpan sebagai teks (nama apa adanya), seperti
-- papan informasi OK yang lama — belum semua dokter anestesi/anak ada di
-- master DPJP.
-- ============================================================================

ALTER TABLE bookings
  ADD COLUMN berat_kg        numeric(5,1),
  ADD COLUMN tinggi_cm       numeric(5,1),
  ADD COLUMN jenis_kelamin   text,
  ADD COLUMN dokter_anak     text,
  ADD COLUMN dokter_anestesi text;

ALTER TABLE bookings
  ADD CONSTRAINT bookings_berat_wajar
      CHECK (berat_kg IS NULL OR berat_kg BETWEEN 0.3 AND 400),
  ADD CONSTRAINT bookings_tinggi_wajar
      CHECK (tinggi_cm IS NULL OR tinggi_cm BETWEEN 20 AND 250),
  ADD CONSTRAINT bookings_jenis_kelamin_dikenal
      CHECK (jenis_kelamin IS NULL OR jenis_kelamin IN ('Pria', 'Wanita'));

-- View API: kolom baru ditambahkan di akhir (syarat CREATE OR REPLACE VIEW).
-- Angka dikirim sebagai teks tanpa ".0" di belakang: 78.0 -> '78', 121.2 -> '121.2'.
CREATE OR REPLACE VIEW v_bookings_api AS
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
            'YYYY-MM-DD"T"HH24:MI:SS')        AS "createdAt",
    coalesce(rtrim(rtrim(b.berat_kg::text,  '0'), '.'), '') AS "beratKg",
    coalesce(rtrim(rtrim(b.tinggi_cm::text, '0'), '.'), '') AS "tinggiCm",
    coalesce(b.jenis_kelamin, '')             AS "gender",
    coalesce(b.dokter_anak, '')               AS "dokterAnak",
    coalesce(b.dokter_anestesi, '')           AS "dokterAnestesi"
FROM bookings b
JOIN units  u ON u.id = b.unit_asal_id
JOIN payers p ON p.id = b.payer_id;
