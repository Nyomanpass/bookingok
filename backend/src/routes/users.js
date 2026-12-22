// ============================================================================
// PRD 6.5 — Akun Unit (seluruhnya khusus Admin)
//   GET    /api/users
//   POST   /api/users
//   PUT    /api/users/:id                 edit nama, email, unit, peran
//   POST   /api/users/:id/reset-password  setel password baru oleh Admin
//   PATCH  /api/users/:id/toggle
//   DELETE /api/users/:id
//
// Nama field pada response (`namaPetugas`, `aktif`) sengaja mengikuti bentuk
// yang diprioritaskan frontend — lihat catatan di PRD 6.5.
// ============================================================================

import { Router } from 'express';
import { z } from 'zod';
import { and, count, eq, ne } from 'drizzle-orm';
import { db } from '../db/index.js';
import { auditLog, bookings, units, users } from '../db/schema.js';
import { asyncHandler, conflict, dariZod, kodePg, notFound } from '../lib/errors.js';
import { hashPassword } from '../lib/password.js';
import { hapusSesiPengguna } from '../lib/session.js';
import { cariUnitIdByNama } from '../lib/referensi.js';
import { env } from '../env.js';
import { requireAdmin } from '../middleware/auth.js';

export const usersRouter = Router();

usersRouter.use(requireAdmin);

const skemaUserBaru = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[^@\s]+@[^@\s]+\.[^@\s]+$/, 'Format email tidak sah.'),
  namaPetugas: z.string().trim().min(1, 'Nama petugas wajib diisi.'),
  unitAsal: z.string().trim().min(1, 'Unit asal wajib dipilih.'),
  role: z.enum(['admin', 'unit']).default('unit'),
  password: z
    .string()
    .min(
      env.minPasswordLength,
      `Password minimal ${env.minPasswordLength} karakter.`
    ),
});

const skemaUbahUser = skemaUserBaru.omit({ password: true }).extend({
  role: z.enum(['admin', 'unit']),
});

const skemaResetPassword = z.object({
  password: skemaUserBaru.shape.password,
});

// Jangan pernah mengembalikan password_hash (PRD 6.5).
const kolomTampil = {
  id: users.id,
  email: users.email,
  namaPetugas: users.namaPetugas,
  unitAsal: units.name,
  role: users.role,
  aktif: users.active,
};

usersRouter.get(
  '/',
  asyncHandler(async (_req, res) => {
    const daftar = await db
      .select(kolomTampil)
      .from(users)
      .innerJoin(units, eq(units.id, users.unitId))
      .orderBy(users.email);
    res.json(daftar);
  })
);

usersRouter.post(
  '/',
  asyncHandler(async (req, res) => {
    const hasil = skemaUserBaru.safeParse(req.body);
    if (!hasil.success) throw dariZod(hasil);
    const data = hasil.data;

    const unitId = await cariUnitIdByNama(data.unitAsal);
    const passwordHash = await hashPassword(data.password);

    let baru;
    try {
      const baris = await db
        .insert(users)
        .values({
          email: data.email,
          passwordHash,
          namaPetugas: data.namaPetugas,
          unitId,
          role: data.role,
          active: true,
          mustChangePw: true,
        })
        .returning({ id: users.id, email: users.email, role: users.role });
      baru = baris[0];
    } catch (err) {
      if (kodePg(err) === '23505') {
        throw conflict(`Email "${data.email}" sudah terdaftar.`);
      }
      throw err;
    }

    await db.insert(auditLog).values({
      actorId: req.user.id,
      actorEmail: req.user.email,
      action: 'user.create',
      entity: 'users',
      entityId: baru.id,
      payloadBaru: { email: baru.email, role: baru.role, unitAsal: data.unitAsal },
    });

    res.status(201).json({
      id: baru.id,
      email: baru.email,
      namaPetugas: data.namaPetugas,
      unitAsal: data.unitAsal,
      role: baru.role,
      aktif: true,
    });
  })
);

usersRouter.put(
  '/:id',
  asyncHandler(async (req, res) => {
    const target = await ambilUser(req.params.id);
    const hasil = skemaUbahUser.safeParse(req.body);
    if (!hasil.success) throw dariZod(hasil);
    const data = hasil.data;

    // Admin tidak boleh menurunkan perannya sendiri: ia akan langsung
    // kehilangan akses ke halaman ini di tengah sesi.
    if (target.id === req.user.id && data.role !== target.role) {
      throw conflict('Tidak dapat mengubah peran akun yang sedang Anda gunakan login.');
    }

    const unitId = await cariUnitIdByNama(data.unitAsal);
    try {
      await db
        .update(users)
        .set({ email: data.email, namaPetugas: data.namaPetugas, unitId, role: data.role })
        .where(eq(users.id, target.id));
    } catch (err) {
      if (kodePg(err) === '23505') throw conflict(`Email "${data.email}" sudah dipakai akun lain.`);
      if (kodePg(err) === '23514') throw conflict('Minimal satu akun Admin aktif harus tersedia.');
      throw err;
    }

    // Perubahan peran harus langsung berlaku, jadi sesi lama dicabut.
    if (target.id !== req.user.id && data.role !== target.role) {
      await hapusSesiPengguna(target.id);
    }

    await db.insert(auditLog).values({
      actorId: req.user.id,
      actorEmail: req.user.email,
      action: 'user.update',
      entity: 'users',
      entityId: target.id,
      payloadLama: {
        email: target.email,
        namaPetugas: target.namaPetugas,
        unitAsal: target.unitAsal,
        role: target.role,
      },
      payloadBaru: {
        email: data.email,
        namaPetugas: data.namaPetugas,
        unitAsal: data.unitAsal,
        role: data.role,
      },
    });

    res.json(await ambilUser(target.id));
  })
);

usersRouter.post(
  '/:id/reset-password',
  asyncHandler(async (req, res) => {
    const target = await ambilUser(req.params.id);
    const hasil = skemaResetPassword.safeParse(req.body);
    if (!hasil.success) throw dariZod(hasil);

    // Pemilik akun wajib mengganti password ini sendiri setelah login.
    await db
      .update(users)
      .set({ passwordHash: await hashPassword(hasil.data.password), mustChangePw: true })
      .where(eq(users.id, target.id));

    // Paksa login ulang dengan password baru di semua perangkat — kecuali
    // admin yang mereset password akunnya sendiri dari sesi ini.
    if (target.id !== req.user.id) await hapusSesiPengguna(target.id);

    // Password tidak pernah ditulis ke audit_log.
    await db.insert(auditLog).values({
      actorId: req.user.id,
      actorEmail: req.user.email,
      action: 'user.reset_password',
      entity: 'users',
      entityId: target.id,
      payloadBaru: { email: target.email },
    });

    res.json({ ok: true });
  })
);

usersRouter.patch(
  '/:id/toggle',
  asyncHandler(async (req, res) => {
    const target = await ambilUser(req.params.id);

    // Aturan 3.3 — tidak boleh menonaktifkan akun sendiri.
    if (target.id === req.user.id) {
      throw conflict('Tidak dapat menonaktifkan akun yang sedang Anda gunakan login.');
    }

    const aktifBaru = !target.aktif;
    try {
      await db.update(users).set({ active: aktifBaru }).where(eq(users.id, target.id));
    } catch (err) {
      // Trigger jaga_admin_terakhir melempar check_violation.
      if (kodePg(err) === '23514') {
        throw conflict('Minimal satu akun Admin aktif harus tersedia.');
      }
      throw err;
    }

    // Akun yang dinonaktifkan harus langsung kehilangan sesi aktifnya.
    if (!aktifBaru) await hapusSesiPengguna(target.id);

    await db.insert(auditLog).values({
      actorId: req.user.id,
      actorEmail: req.user.email,
      action: aktifBaru ? 'user.activate' : 'user.deactivate',
      entity: 'users',
      entityId: target.id,
      payloadLama: { aktif: target.aktif },
      payloadBaru: { aktif: aktifBaru },
    });

    res.json({ id: target.id, aktif: aktifBaru });
  })
);

usersRouter.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    const target = await ambilUser(req.params.id);

    if (target.id === req.user.id) {
      throw conflict('Tidak dapat menghapus akun yang sedang aktif dipakai.');
    }

    // FK bookings.created_by: akun yang pernah membuat booking tidak boleh
    // dihapus karena akan memutus jejak audit. Nonaktifkan saja.
    const [{ jumlah }] = await db
      .select({ jumlah: count() })
      .from(bookings)
      .where(eq(bookings.createdBy, target.id));

    if (jumlah > 0) {
      throw conflict(
        `Akun "${target.email}" sudah pernah membuat ${jumlah} booking sehingga ` +
          `tidak dapat dihapus. Nonaktifkan akun ini sebagai gantinya.`
      );
    }

    let terhapus;
    try {
      terhapus = await db
        .delete(users)
        .where(eq(users.id, target.id))
        .returning({ id: users.id });
    } catch (err) {
      if (kodePg(err) === '23514') {
        throw conflict('Minimal satu akun Admin aktif harus tersedia.');
      }
      if (kodePg(err) === '23503') {
        throw conflict(
          `Akun "${target.email}" masih dirujuk data lain (jejak audit). ` +
            `Nonaktifkan akun ini sebagai gantinya.`
        );
      }
      throw err;
    }

    // Trigger BEFORE DELETE bisa membatalkan penghapusan tanpa melempar galat
    // (lihat migrasi 002). Jangan pernah melaporkan "berhasil" tanpa bukti
    // baris yang benar-benar terhapus.
    if (terhapus.length === 0) {
      throw conflict(
        `Akun "${target.email}" tidak dapat dihapus oleh aturan database. ` +
          `Nonaktifkan akun ini sebagai gantinya.`
      );
    }

    await db.insert(auditLog).values({
      actorId: req.user.id,
      actorEmail: req.user.email,
      action: 'user.delete',
      entity: 'users',
      entityId: target.id,
      payloadLama: { email: target.email, role: target.role },
    });

    res.json({ ok: true });
  })
);

async function ambilUser(id) {
  // id dari URL harus berbentuk uuid; bila tidak, PostgreSQL melempar 22P02.
  if (!/^[0-9a-f-]{36}$/i.test(id)) throw notFound('Akun unit tidak ditemukan.');

  const baris = await db
    .select(kolomTampil)
    .from(users)
    .innerJoin(units, eq(units.id, users.unitId))
    .where(eq(users.id, id))
    .limit(1);

  if (!baris[0]) throw notFound('Akun unit tidak ditemukan.');
  return baris[0];
}

// Diekspor untuk dipakai pemeriksaan "admin aktif terakhir" di tempat lain
// bila nanti dibutuhkan.
export async function jumlahAdminAktifSelain(id) {
  const [{ jumlah }] = await db
    .select({ jumlah: count() })
    .from(users)
    .where(and(eq(users.role, 'admin'), eq(users.active, true), ne(users.id, id)));
  return jumlah;
}
