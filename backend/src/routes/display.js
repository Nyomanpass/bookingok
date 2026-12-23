// ============================================================================
// Data layar display Acara OK (TV ruangan).
//
//   GET /api/display/data/:kode?tanggal=YYYY-MM-DD     WAJIB login
//
// Minimisasi data:
//   - Display umum "ruang-tunggu" & "info-pasien" TIDAK menerima nama pasien,
//     No. RM, maupun data klinis — field itu tidak pernah keluar dari server.
//   - Hanya jadwal satu tanggal yang dikirim; booking Dibatalkan tidak ikut.
// ============================================================================

import { Router } from 'express';
import { sql } from 'drizzle-orm';
import { db } from '../db/index.js';
import { asyncHandler, badRequest, notFound } from '../lib/errors.js';
import { requireAuth } from '../middleware/auth.js';

export const displayRouter = Router();

// Display umum. `ringkas` = tanpa nama & data klinis pasien.
// `pilihTanggal` = boleh meminta tanggal selain hari ini.
const DISPLAY_UMUM = {
  'ruang-dokter': { ringkas: false, pilihTanggal: false },
  'ruang-tunggu': { ringkas: true, pilihTanggal: false },
  'info-pasien': { ringkas: true, pilihTanggal: true },
};

// Field yang boleh dikirim ke display ringkas (tanpa identitas & klinis).
const FIELD_RINGKAS = [
  'id', 'tanggal', 'roomId', 'jamMulai', 'durasiJam', 'tindakan', 'dpjp',
  'jenis', 'status', 'catatan', 'statusSejak',
];

displayRouter.get(
  '/data/:kode',
  requireAuth,
  asyncHandler(async (req, res) => {
    const kode = String(req.params.kode);
    const kamarQ = await db.execute(sql`
      SELECT id, name, short_name AS "shortName", specialty, color_token AS "colorToken",
             slot_start AS "slotStart", slot_end AS "slotEnd", active
        FROM operating_rooms ORDER BY sort_order
    `);
    const semuaKamar = kamarQ.rows;

    const umum = DISPLAY_UMUM[kode];
    const kamar = umum ? null : semuaKamar.find((k) => k.id === kode);
    if (!umum && !kamar) throw notFound(`Display "${kode}" tidak dikenal.`);

    const hariIniQ = await db.execute(sql`SELECT to_char(current_date, 'YYYY-MM-DD') AS hari_ini`);
    const hariIni = hariIniQ.rows[0].hari_ini;

    let tanggal = hariIni;
    if (req.query.tanggal && umum?.pilihTanggal) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(String(req.query.tanggal))) {
        throw badRequest('Format tanggal harus YYYY-MM-DD.');
      }
      tanggal = String(req.query.tanggal);
    }

    const jadwalQ = await db.execute(sql`
      SELECT * FROM v_bookings_api
       WHERE "tanggal" = ${tanggal}
         AND "status" <> 'Dibatalkan'
         ${kamar ? sql`AND "roomId" = ${kamar.id}` : sql``}
       ORDER BY "jamMulai" ASC
    `);

    const ringkas = Boolean(umum?.ringkas);
    const bookings = ringkas
      ? jadwalQ.rows.map((b) => Object.fromEntries(FIELD_RINGKAS.map((f) => [f, b[f]])))
      : jadwalQ.rows.map(({ inputBy: _a, inputEmail: _b, inputUnit: _c, createdAt: _d, ...b }) => b);

    res.json({
      hariIni,
      tanggal,
      rooms: semuaKamar.filter((k) => k.active),
      allRooms: semuaKamar,
      bookings,
    });
  })
);
