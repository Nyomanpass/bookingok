// ============================================================================
// PRD 6.6 — Master DPJP
//   GET    /api/dpjp            semua peran (dipakai formulir booking)
//   POST   /api/dpjp            admin
//   PUT    /api/dpjp/:id        admin
//   PATCH  /api/dpjp/:id/toggle admin
//   DELETE /api/dpjp/:id        admin
// ============================================================================

import { Router } from 'express';
import { z } from 'zod';
import { count, eq } from 'drizzle-orm';
import { db } from '../db/index.js';
import { auditLog, bookings, dpjp, specialties } from '../db/schema.js';
import { asyncHandler, conflict, dariZod, kodePg, notFound } from '../lib/errors.js';
import { cariSpecialtyIdByNama } from '../lib/referensi.js';
import { requireAdmin, requireAuth } from '../middleware/auth.js';

export const dpjpRouter = Router();

const kolomTampil = {
  id: dpjp.id,
  nama: dpjp.nama,
  spesialisasi: specialties.name,
  kodeDokter: dpjp.kodeDokter,
  aktif: dpjp.active,
};

const skemaDpjp = z.object({
  nama: z.string().trim().min(1, 'Nama DPJP wajib diisi.'),
  spesialisasi: z.string().trim().min(1, 'Spesialisasi wajib dipilih.'),
  kodeDokter: z.string().trim().optional().default(''),
});

// Frontend mengirim `id` buatannya sendiri pada POST — diabaikan di sini,
// id sebenarnya dibuat database (PRD 6.6).

dpjpRouter.get(
  '/',
  requireAuth,
  asyncHandler(async (_req, res) => {
    const daftar = await db
      .select(kolomTampil)
      .from(dpjp)
      .leftJoin(specialties, eq(specialties.id, dpjp.specialtyId))
      .orderBy(dpjp.nama);

    res.json(
      daftar.map((d) => ({
        ...d,
        spesialisasi: d.spesialisasi ?? '',
        kodeDokter: d.kodeDokter ?? '',
      }))
    );
  })
);

dpjpRouter.post(
  '/',
  requireAdmin,
  asyncHandler(async (req, res) => {
    const hasil = skemaDpjp.safeParse(req.body);
    if (!hasil.success) throw dariZod(hasil);
    const data = hasil.data;

    const specialtyId = await cariSpecialtyIdByNama(data.spesialisasi);

    let baru;
    try {
      const baris = await db
        .insert(dpjp)
        .values({
          nama: data.nama,
          specialtyId,
          kodeDokter: data.kodeDokter || null,
          active: true,
        })
        .returning({ id: dpjp.id });
      baru = baris[0];
    } catch (err) {
      // dpjp_nama_unik — AB-18
      if (kodePg(err) === '23505') {
        throw conflict(`Nama DPJP "${data.nama}" sudah ada di daftar master.`);
      }
      throw err;
    }

    await catatAudit(req, 'dpjp.create', baru.id, null, data);

    res.status(201).json({
      id: baru.id,
      nama: data.nama,
      spesialisasi: data.spesialisasi,
      kodeDokter: data.kodeDokter,
      aktif: true,
    });
  })
);

dpjpRouter.put(
  '/:id',
  requireAdmin,
  asyncHandler(async (req, res) => {
    const hasil = skemaDpjp.safeParse(req.body);
    if (!hasil.success) throw dariZod(hasil);
    const data = hasil.data;

    const lama = await ambilDpjp(req.params.id);
    const specialtyId = await cariSpecialtyIdByNama(data.spesialisasi);

    try {
      // `active` sengaja tidak ikut diubah — status aktif hanya lewat /toggle.
      await db
        .update(dpjp)
        .set({
          nama: data.nama,
          specialtyId,
          kodeDokter: data.kodeDokter || null,
        })
        .where(eq(dpjp.id, lama.id));
    } catch (err) {
      if (kodePg(err) === '23505') {
        throw conflict(`Nama DPJP "${data.nama}" sudah digunakan.`);
      }
      throw err;
    }

    await catatAudit(req, 'dpjp.update', lama.id, lama, data);

    res.json({
      id: lama.id,
      nama: data.nama,
      spesialisasi: data.spesialisasi,
      kodeDokter: data.kodeDokter,
      aktif: lama.aktif,
    });
  })
);

dpjpRouter.patch(
  '/:id/toggle',
  requireAdmin,
  asyncHandler(async (req, res) => {
    const target = await ambilDpjp(req.params.id);
    const aktifBaru = !target.aktif;

    await db.update(dpjp).set({ active: aktifBaru }).where(eq(dpjp.id, target.id));
    await catatAudit(req, aktifBaru ? 'dpjp.activate' : 'dpjp.deactivate', target.id, {
      aktif: target.aktif,
    }, { aktif: aktifBaru });

    res.json({ id: target.id, aktif: aktifBaru });
  })
);

dpjpRouter.delete(
  '/:id',
  requireAdmin,
  asyncHandler(async (req, res) => {
    const target = await ambilDpjp(req.params.id);

    // bookings.dpjp_id memakai ON DELETE SET NULL dan nama DPJP sudah
    // di-snapshot, jadi riwayat booking tetap utuh. Tetap beri peringatan agar
    // Admin memilih nonaktifkan bila dokter masih punya jadwal.
    const [{ jumlah }] = await db
      .select({ jumlah: count() })
      .from(bookings)
      .where(eq(bookings.dpjpId, target.id));

    await db.delete(dpjp).where(eq(dpjp.id, target.id));
    await catatAudit(req, 'dpjp.delete', target.id, { ...target, jumlahBooking: jumlah }, null);

    res.json({ ok: true });
  })
);

async function ambilDpjp(id) {
  if (!/^[0-9a-f-]{36}$/i.test(id)) throw notFound('Data DPJP tidak ditemukan.');

  const baris = await db
    .select(kolomTampil)
    .from(dpjp)
    .leftJoin(specialties, eq(specialties.id, dpjp.specialtyId))
    .where(eq(dpjp.id, id))
    .limit(1);

  if (!baris[0]) throw notFound('Data DPJP tidak ditemukan.');
  return baris[0];
}

function catatAudit(req, action, entityId, lama, baru) {
  return db.insert(auditLog).values({
    actorId: req.user.id,
    actorEmail: req.user.email,
    action,
    entity: 'dpjp',
    entityId,
    payloadLama: lama,
    payloadBaru: baru,
  });
}
