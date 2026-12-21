import { Router } from 'express';
import { z } from 'zod';
import { asc, eq, sql } from 'drizzle-orm';
import { db } from '../db/index.js';
import { auditLog, operatingRooms, payers, specialties, units } from '../db/schema.js';
import { asyncHandler, conflict, dariZod, kodePg, notFound } from '../lib/errors.js';
import { requireAdmin } from '../middleware/auth.js';

const nama = z.string().trim().min(1, 'Wajib diisi.').max(200);
const dasar = z.object({ name: nama, sortOrder: z.number().int().min(0).max(32767) });
export const skemaMaster = {
  units: dasar.extend({ kind: z.enum(['poli', 'igd', 'ranap', 'icu', 'ok']) }),
  specialties: dasar,
  payers: dasar,
  'operating-rooms': dasar.extend({
    shortName: nama.max(50),
    specialty: nama,
    colorToken: z.enum(['green', 'blue', 'plum', 'gold', 'maroon', 'ink', 'teal', 'indigo', 'amber', 'slate']),
    // Batas jadwal mengikuti constraint bookings pada database.
    slotStart: z.number().int().min(7).max(20),
    slotEnd: z.number().int().min(8).max(21),
  }).refine(d => d.slotStart < d.slotEnd, { message: 'Jam buka harus sebelum jam mulai terakhir.', path: ['slotEnd'] }),
};
const tabel = { units, specialties, payers, 'operating-rooms': operatingRooms };
const kodeKamar = z.string().trim().min(1).max(40).regex(/^[A-Za-z0-9_-]+$/, 'Kode hanya boleh berisi huruf, angka, tanda hubung, dan garis bawah.');

export const masterRouter = Router();
masterRouter.use(requireAdmin);
masterRouter.use('/:jenis', (req, _res, next) => {
  if (!Object.hasOwn(tabel, req.params.jenis)) return next(notFound('Jenis master tidak ditemukan.'));
  req.master = { table: tabel[req.params.jenis], jenis: req.params.jenis };
  next();
});

function idTarget(req) {
  const hasil = req.master.jenis === 'operating-rooms'
    ? kodeKamar.safeParse(req.params.id)
    : z.coerce.number().int().positive().max(32767).safeParse(req.params.id);
  if (!hasil.success) throw notFound();
  return hasil.data;
}

async function transaksi(req, aksi) {
  try {
    return await db.transaction(async tx => {
      const { lama, baru } = await aksi(tx);
      await tx.insert(auditLog).values({
        actorId: req.user.id, actorEmail: req.user.email,
        action: `master.${req.method.toLowerCase()}`, entity: req.master.jenis,
        entityId: String((baru || lama).id), payloadLama: lama, payloadBaru: baru,
      });
      return baru;
    });
  } catch (err) {
    if (kodePg(err) === '23505') throw conflict('Nama atau kode tersebut sudah digunakan.');
    if (kodePg(err) === '23503') throw conflict('Data masih digunakan oleh booking, akun, atau DPJP. Silakan nonaktifkan data ini.');
    throw err;
  }
}

masterRouter.get('/:jenis', asyncHandler(async (req, res) => {
  const { table } = req.master;
  res.json(await db.select().from(table).orderBy(asc(table.sortOrder), asc(table.name)));
}));

masterRouter.post('/:jenis', asyncHandler(async (req, res) => {
  const { table, jenis } = req.master;
  const hasil = skemaMaster[jenis].safeParse(req.body);
  if (!hasil.success) throw dariZod(hasil);
  const data = hasil.data;
  if (jenis === 'operating-rooms') {
    const kode = kodeKamar.safeParse(req.body.id);
    if (!kode.success) throw dariZod(kode);
    data.id = kode.data;
  }
  const baru = await transaksi(req, async tx => {
    const [row] = await tx.insert(table).values({ ...data, active: true }).returning();
    return { lama: null, baru: row };
  });
  res.status(201).json(baru);
}));

async function ambil(tx, table, id) {
  const [row] = await tx.select().from(table).where(eq(table.id, id)).for('update');
  if (!row) throw notFound();
  return row;
}

masterRouter.put('/:jenis/:id', asyncHandler(async (req, res) => {
  const { table, jenis } = req.master;
  const id = idTarget(req);
  const hasil = skemaMaster[jenis].safeParse(req.body);
  if (!hasil.success) throw dariZod(hasil);
  res.json(await transaksi(req, async tx => {
    const lama = await ambil(tx, table, id);
    const [baru] = await tx.update(table).set(hasil.data).where(eq(table.id, id)).returning();
    return { lama, baru };
  }));
}));

masterRouter.patch('/:jenis/:id/toggle', asyncHandler(async (req, res) => {
  const { table } = req.master;
  const id = idTarget(req);
  res.json(await transaksi(req, async tx => {
    const lama = await ambil(tx, table, id);
    const [baru] = await tx.update(table).set({ active: sql`NOT ${table.active}` }).where(eq(table.id, id)).returning();
    return { lama, baru };
  }));
}));

masterRouter.delete('/:jenis/:id', asyncHandler(async (req, res) => {
  const { table } = req.master;
  const id = idTarget(req);
  await transaksi(req, async tx => {
    const lama = await ambil(tx, table, id);
    await tx.delete(table).where(eq(table.id, id));
    return { lama, baru: null };
  });
  res.json({ ok: true });
}));
