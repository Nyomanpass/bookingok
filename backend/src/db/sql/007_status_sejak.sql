-- ============================================================================
-- "statusSejak": kapan status booking terakhir kali diubah ke nilai saat ini.
--
-- Dipakai Display per kamar (Acara OK): bila lebih dari satu pasien di kamar
-- yang sama berstatus "Berlangsung" (petugas lupa menandai pasien sebelumnya
-- "Selesai"), yang ditampilkan adalah pasien yang PALING AKHIR diubah menjadi
-- Berlangsung. Sumbernya tabel riwayat yang diisi trigger log_status_change.
-- ============================================================================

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
    coalesce(b.dokter_anestesi, '')           AS "dokterAnestesi",
    to_char(
        coalesce(
            (SELECT max(h.changed_at)
               FROM booking_status_history h
              WHERE h.booking_id = b.id AND h.status_baru = b.status),
            b.updated_at
        ) AT TIME ZONE 'Asia/Makassar',
        'YYYY-MM-DD"T"HH24:MI:SS')            AS "statusSejak"
FROM bookings b
JOIN units  u ON u.id = b.unit_asal_id
JOIN payers p ON p.id = b.payer_id;
