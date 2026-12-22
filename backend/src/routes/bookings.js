// ============================================================================
// PRD 6.4 — Booking
//   GET    /api/bookings
//   POST   /api/bookings
//   PATCH  /api/bookings/:id/status
//   PATCH  /api/bookings/:id/jadwal    (pindah jadwal)
//   DELETE /api/bookings/:id          (admin)
//
// Catatan: `:id` adalah kode_booking ('OK-2026-00042'), bukan uuid internal —
// itulah nilai `id` yang dikeluarkan view v_bookings_api ke frontend.
// ============================================================================

import { Router } from 'express';
import { z } from 'zod';
import { eq, sql } from 'drizzle-orm';
import { db } from '../db/index.js';
import { auditLog, bookings } from '../db/schema.js';
import {
  asyncHandler,
  conflict,
  dariZod,
  kodePg,
  notFound,
  pesanPg,
  unprocessable,
} from '../lib/errors.js';
import {
  angkaKeJam,
  cariDpjpByNama,
  cariPayerIdByNama,
  cariUnitIdByNama,
  jamKeAngka,
  pastikanKamarAda,
  uraiUsia,
} from '../lib/referensi.js';
import { requireAdmin, requireAuth } from '../middleware/auth.js';

export const bookingsRouter = Router();

const STATUS = ['Terjadwal', 'Berlangsung', 'Selesai', 'Dibatalkan'];

// Semua nilai STATUS dapat saling dikoreksi oleh petugas yang sudah login.
// Riwayat perubahan tetap dicatat oleh trigger database.

// Field yang WAJIB diabaikan dari body (PRD 6.4 / T-01 / T-06):
// id, status, inputBy, inputEmail, inputUnit, createdAt — semuanya ditentukan
// server dari sesi login dan sekuens database.
const skemaBooking = z.object({
  tanggal: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Format tanggal harus YYYY-MM-DD.'),
  roomId: z.string().min(1, 'Kamar operasi wajib dipilih.'),
  jamMulai: z.string().min(1, 'Jam mulai wajib dipilih.'),
  durasiJam: z.coerce
    .number()
    .int('Durasi harus bilangan bulat.')
    .min(1, 'Durasi minimal 1 jam.')
    .max(8, 'Durasi maksimal 8 jam.'),
  noRM: z.string().trim().min(1, 'No. Rekam Medis wajib diisi.'),
  namaPasien: z.string().trim().min(1, 'Nama pasien wajib diisi.'),
  usia: z.string().optional().default(''),
  unitAsal: z.string().trim().min(1, 'Unit asal wajib diisi.'),
  diagnosis: z.string().optional().default(''),
  tindakan: z.string().trim().min(1, 'Tindakan/prosedur wajib diisi.'),
  dpjp: z.string().trim().min(1, 'DPJP wajib dipilih.'),
  jenis: z.enum(['Elektif', 'Cito']).default('Elektif'),
  penjamin: z.string().trim().min(1, 'Penjamin wajib dipilih.'),
  catatan: z.string().optional().default(''),
});

const skemaStatus = z.object({
  status: z.enum(STATUS),
  alasan: z.string().optional(),
});

// ---------------------------------------------------------------------------
// GET /api/bookings — array datar sesuai bentuk yang dibaca frontend.
//
// Parameter penyaring bersifat opsional; tanpa parameter, seluruh booking
// dikembalikan persis seperti perilaku prototipe. Paginasi (T-12) tersedia
// lewat limit/offset tetapi belum dipakai frontend.
// ---------------------------------------------------------------------------
bookingsRouter.get(
  '/',
  requireAuth,
  asyncHandler(async (req, res) => {
    const { dateFrom, dateTo, roomId, status, unitAsal, dpjp, q, limit, offset } = req.query;

    const syarat = [sql`true`];
    if (dateFrom) syarat.push(sql`b."tanggal" >= ${dateFrom}`);
    if (dateTo) syarat.push(sql`b."tanggal" <= ${dateTo}`);
    if (roomId) syarat.push(sql`b."roomId" = ${roomId}`);
    if (status) syarat.push(sql`b."status" = ${status}`);
    if (unitAsal) syarat.push(sql`b."unitAsal" = ${unitAsal}`);
    if (dpjp) syarat.push(sql`b."dpjp" = ${dpjp}`);
    if (q) {
      const pola = `%${String(q).toLowerCase()}%`;
      syarat.push(sql`(
        lower(b."namaPasien") LIKE ${pola} OR
        lower(b."noRM")       LIKE ${pola} OR
        lower(b."tindakan")   LIKE ${pola} OR
        lower(b."dpjp")       LIKE ${pola}
      )`);
    }

    const batas = limit ? sql`LIMIT ${Number(limit)}` : sql``;
    const lewati = offset ? sql`OFFSET ${Number(offset)}` : sql``;

    const hasil = await db.execute(sql`
      SELECT b.* FROM v_bookings_api b
      WHERE ${sql.join(syarat, sql` AND `)}
      ORDER BY b."tanggal" DESC, b."jamMulai" ASC
      ${batas} ${lewati}
    `);

    res.json(hasil.rows);
  })
);

// ---------------------------------------------------------------------------
// POST /api/bookings
//
// Tidak ada SELECT pengecekan bentrok sebelum INSERT — pemeriksaan semacam itu
// tetap meninggalkan celah balapan. Kita langsung INSERT dan membiarkan
// constraint EXCLUDE memutuskan, baru mencari detail bentroknya setelah
// ditolak demi pesan error yang ramah. Lihat PRD 5.6.1 & T-02.
// ---------------------------------------------------------------------------
bookingsRouter.post(
  '/',
  requireAuth,
  asyncHandler(async (req, res) => {
    const hasil = skemaBooking.safeParse(req.body);
    if (!hasil.success) throw dariZod(hasil);
    const b = hasil.data;

    const jamMulai = jamKeAngka(b.jamMulai);
    if (jamMulai < 7 || jamMulai > 21) {
      throw unprocessable('Jam mulai harus antara 07:00 dan 21:00.');
    }
    if (jamMulai + b.durasiJam > 22) {
      throw unprocessable(
        `Operasi ${b.durasiJam} jam yang dimulai ${angkaKeJam(jamMulai)} ` +
          `berakhir di luar jam operasional (maksimal selesai 22:00).`
      );
    }

    await pastikanKamarAda(b.roomId, jamMulai);
    const unitAsalId = await cariUnitIdByNama(b.unitAsal);
    const payerId = await cariPayerIdByNama(b.penjamin);
    const dokter = await cariDpjpByNama(b.dpjp);
    const { usiaTahun, usiaTeks } = uraiUsia(b.usia);

    const user = req.user; // dari sesi login, BUKAN dari body

    let kodeBooking;
    try {
      const baris = await db
        .insert(bookings)
        .values({
          // kode_booking diisi trigger database (sekuens), bukan browser (T-01)
          kodeBooking: sql`NULL`,
          tanggal: b.tanggal,
          roomId: b.roomId,
          jamMulai,
          durasiJam: b.durasiJam,
          noRm: b.noRM,
          namaPasien: b.namaPasien,
          usiaTahun,
          usiaTeks,
          unitAsalId,
          diagnosis: b.diagnosis?.trim() || null,
          tindakan: b.tindakan,
          dpjpId: dokter.id,
          dpjpNamaSnapshot: dokter.nama,
          jenis: b.jenis,
          payerId,
          catatan: b.catatan?.trim() || null,
          // status default 'Terjadwal' (AB-11)
          createdBy: user.id,
          createdByNama: user.namaPetugas,
          createdByEmail: user.email,
          createdByUnit: user.unitAsal,
        })
        .returning({ kodeBooking: bookings.kodeBooking });

      kodeBooking = baris[0].kodeBooking;
    } catch (err) {
      const kode = kodePg(err);
      if (kode === '23P01') {
        // exclusion_violation = slot bentrok (PRD 5.6.1)
        throw conflict(await pesanBentrok(b.roomId, b.tanggal, jamMulai, b.durasiJam));
      }
      if (kode === '23514') {
        throw unprocessable(pesanPg(err) || 'Data booking melanggar aturan jadwal.');
      }
      throw err;
    }

    const lengkap = await ambilSatu(kodeBooking);
    res.status(201).json(lengkap);
  })
);

// ---------------------------------------------------------------------------
// PATCH /api/bookings/:id/status
// ---------------------------------------------------------------------------
bookingsRouter.patch(
  '/:id/status',
  requireAuth,
  asyncHandler(async (req, res) => {
    const hasil = skemaStatus.safeParse(req.body);
    if (!hasil.success) throw dariZod(hasil);
    const { status: statusBaru, alasan } = hasil.data;

    try {
      await db.transaction(async (tx) => {
        // Kunci baris agar perubahan bersamaan membaca status terakhir.
        const saatIni = await tx
          .select({ id: bookings.id, status: bookings.status })
          .from(bookings)
          .where(eq(bookings.kodeBooking, req.params.id))
          .limit(1)
          .for('update');

        if (!saatIni[0]) throw notFound(`Booking "${req.params.id}" tidak ditemukan.`);
        const statusLama = saatIni[0].status;

        if (statusLama === statusBaru) {
          return;
        }

        if (statusBaru === 'Dibatalkan' && !alasan?.trim()) {
          throw unprocessable('Alasan pembatalan wajib diisi.');
        }

        // Trigger log_status_change membaca app.current_user_id untuk mencatat
        // siapa yang mengubah status.
        await tx.execute(sql`SELECT set_config('app.current_user_id', ${req.user.id}, true)`);
        await tx
          .update(bookings)
          .set({ status: statusBaru })
          .where(eq(bookings.id, saatIni[0].id));

        // Trigger sudah menyisipkan baris riwayat; lengkapi alasannya.
        if (alasan?.trim()) {
          await tx.execute(sql`
            UPDATE booking_status_history
               SET alasan = ${alasan.trim()}
             WHERE id = (
               SELECT id FROM booking_status_history
                WHERE booking_id = ${saatIni[0].id}
                ORDER BY changed_at DESC, id DESC
                LIMIT 1
             )
          `);
        }
      });
    } catch (err) {
      if (kodePg(err) === '23P01') {
        throw conflict('Status tidak dapat diaktifkan kembali karena slot sudah dipakai booking lain. Pilih slot lain atau selesaikan benturan jadwal terlebih dahulu.');
      }
      if (kodePg(err) === '23514') {
        throw unprocessable(pesanPg(err) || 'Perubahan status melanggar aturan jadwal.');
      }
      throw err;
    }

    res.json({ id: req.params.id, status: statusBaru });
  })
);

// ---------------------------------------------------------------------------
// PATCH /api/bookings/:id/jadwal — pindah jadwal (reschedule).
//
// Mengubah tanggal, kamar, jam mulai, dan/atau durasi sebuah booking. Sama
// seperti POST, bentrok TIDAK dicek dengan SELECT lebih dulu: UPDATE langsung
// dijalankan dan constraint EXCLUDE yang memutuskan, sehingga dua petugas yang
// memindahkan jadwal ke slot yang sama secara bersamaan tidak mungkin lolos
// berdua. Baris booking itu sendiri tidak dianggap bentrok dengan dirinya.
//
// Hanya booking berstatus "Terjadwal" yang boleh dipindah — tindakan yang
// sedang berlangsung, sudah selesai, atau dibatalkan tidak lagi punya slot
// rencana yang masuk akal untuk digeser.
// ---------------------------------------------------------------------------
const STATUS_BOLEH_PINDAH = ['Terjadwal'];

const skemaPindahJadwal = z.object({
  tanggal: skemaBooking.shape.tanggal,
  roomId: skemaBooking.shape.roomId,
  jamMulai: skemaBooking.shape.jamMulai,
  durasiJam: skemaBooking.shape.durasiJam,
  alasan: z.string().optional().default(''),
});

bookingsRouter.patch(
  '/:id/jadwal',
  requireAuth,
  asyncHandler(async (req, res) => {
    const hasil = skemaPindahJadwal.safeParse(req.body);
    if (!hasil.success) throw dariZod(hasil);
    const b = hasil.data;

    const jamMulai = jamKeAngka(b.jamMulai);
    if (jamMulai < 7 || jamMulai > 21) {
      throw unprocessable('Jam mulai harus antara 07:00 dan 21:00.');
    }
    if (jamMulai + b.durasiJam > 22) {
      throw unprocessable(
        `Operasi ${b.durasiJam} jam yang dimulai ${angkaKeJam(jamMulai)} ` +
          `berakhir di luar jam operasional (maksimal selesai 22:00).`
      );
    }
    await pastikanKamarAda(b.roomId, jamMulai);

    let bookingId;
    try {
      await db.transaction(async (tx) => {
        const saatIni = await tx.execute(sql`
          SELECT id, status, to_char(tanggal, 'YYYY-MM-DD') AS tanggal,
                 room_id, jam_mulai, durasi_jam
            FROM bookings
           WHERE kode_booking = ${req.params.id}
           FOR UPDATE
        `);
        const lama = saatIni.rows[0];
        if (!lama) throw notFound(`Booking "${req.params.id}" tidak ditemukan.`);
        bookingId = lama.id;

        if (!STATUS_BOLEH_PINDAH.includes(lama.status)) {
          throw unprocessable(
            `Jadwal berstatus "${lama.status}" tidak dapat dipindah. ` +
              `Hanya jadwal berstatus "Terjadwal" yang bisa dipindah.`
          );
        }

        const tidakBerubah =
          lama.tanggal === b.tanggal &&
          lama.room_id === b.roomId &&
          Number(lama.jam_mulai) === jamMulai &&
          Number(lama.durasi_jam) === b.durasiJam;
        if (tidakBerubah) {
          throw unprocessable('Jadwal baru sama dengan jadwal saat ini. Pilih slot yang berbeda.');
        }

        await tx
          .update(bookings)
          .set({ tanggal: b.tanggal, roomId: b.roomId, jamMulai, durasiJam: b.durasiJam })
          .where(eq(bookings.id, lama.id));

        await tx.insert(auditLog).values({
          actorId: req.user.id,
          actorEmail: req.user.email,
          action: 'booking.reschedule',
          entity: 'bookings',
          entityId: req.params.id,
          payloadLama: {
            tanggal: lama.tanggal,
            roomId: lama.room_id,
            jamMulai: angkaKeJam(lama.jam_mulai),
            durasiJam: Number(lama.durasi_jam),
          },
          payloadBaru: {
            tanggal: b.tanggal,
            roomId: b.roomId,
            jamMulai: angkaKeJam(jamMulai),
            durasiJam: b.durasiJam,
            alasan: b.alasan.trim() || null,
          },
        });
      });
    } catch (err) {
      const kode = kodePg(err);
      if (kode === '23P01') {
        throw conflict(
          await pesanBentrok(b.roomId, b.tanggal, jamMulai, b.durasiJam, bookingId)
        );
      }
      if (kode === '23514') {
        throw unprocessable(pesanPg(err) || 'Jadwal baru melanggar aturan jadwal.');
      }
      throw err;
    }

    res.json(await ambilSatu(req.params.id));
  })
);

// ---------------------------------------------------------------------------
// DELETE /api/bookings/:id — dibatasi Admin (T-05).
//
// PRD menyarankan penghapusan lunak demi jejak audit rekam medis. Penghapusan
// keras tetap dipertahankan agar alur UI prototipe tidak berubah, tetapi
// seluruh isi baris disalin ke audit_log lebih dulu sehingga jejaknya tidak
// hilang permanen.
// ---------------------------------------------------------------------------
bookingsRouter.delete(
  '/:id',
  requireAdmin,
  asyncHandler(async (req, res) => {
    const sebelum = await db.execute(sql`
      SELECT * FROM bookings WHERE kode_booking = ${req.params.id}
    `);
    if (!sebelum.rows[0]) throw notFound(`Booking "${req.params.id}" tidak ditemukan.`);

    const terhapus = await db.transaction(async (tx) => {
      await tx.insert(auditLog).values({
        actorId: req.user.id,
        actorEmail: req.user.email,
        action: 'booking.delete',
        entity: 'bookings',
        entityId: req.params.id,
        payloadLama: sebelum.rows[0],
        payloadBaru: null,
      });
      return tx
        .delete(bookings)
        .where(eq(bookings.kodeBooking, req.params.id))
        .returning({ id: bookings.id });
    });

    // Jangan melaporkan keberhasilan tanpa bukti baris yang terhapus — trigger
    // BEFORE DELETE bisa membatalkan operasi tanpa melempar galat.
    if (terhapus.length === 0) {
      throw conflict(`Booking "${req.params.id}" tidak dapat dihapus oleh aturan database.`);
    }

    res.json({ ok: true });
  })
);

// --- Pembantu ---------------------------------------------------------------

async function ambilSatu(kodeBooking) {
  const hasil = await db.execute(sql`
    SELECT * FROM v_bookings_api WHERE "id" = ${kodeBooking}
  `);
  return hasil.rows[0];
}

// Mencari booking yang menabrak slot, hanya untuk menyusun pesan error.
// Formatnya meniru pesan lokal prototipe agar pengalaman pengguna seragam.
// `kecualiId` (uuid internal) dipakai saat pindah jadwal agar booking yang
// sedang dipindah tidak dilaporkan bentrok dengan dirinya sendiri.
async function pesanBentrok(roomId, tanggal, jamMulai, durasiJam, kecualiId = null) {
  const hasil = await db.execute(sql`
    SELECT nama_pasien, jam_mulai, durasi_jam
      FROM bookings
     WHERE room_id = ${roomId}
       AND status <> 'Dibatalkan'
       AND (${kecualiId}::uuid IS NULL OR id <> ${kecualiId}::uuid)
       AND rentang_waktu && tsrange(
             ${tanggal}::date + (${jamMulai} * interval '1 hour'),
             ${tanggal}::date + (${jamMulai + durasiJam} * interval '1 hour'),
             '[)')
     LIMIT 1
  `);

  const bentrok = hasil.rows[0];
  if (!bentrok) {
    return `Slot di ${roomId} pada ${tanggal} sudah terisi booking lain.`;
  }

  return (
    `Slot bentrok di ${roomId} dengan ${bentrok.nama_pasien} ` +
    `(${angkaKeJam(bentrok.jam_mulai)} - ${angkaKeJam(bentrok.jam_mulai + bentrok.durasi_jam)}).`
  );
}
