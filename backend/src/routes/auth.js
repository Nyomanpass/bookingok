// ============================================================================
// PRD 6.3 — Autentikasi
//   POST /api/login     publik
//   POST /api/logout    (tambahan, PRD 6.7)
//   POST /api/akun/password  ganti password akun sendiri (semua peran)
//   GET  /api/session   (tambahan) — memulihkan sesi saat halaman dimuat ulang,
//                        menggantikan pembacaan user dari localStorage
// ============================================================================

import { Router } from 'express';
import { z } from 'zod';
import { and, eq, ne } from 'drizzle-orm';
import { db } from '../db/index.js';
import { auditLog, sessions, units, users } from '../db/schema.js';
import { asyncHandler, dariZod, forbidden, unauthorized } from '../lib/errors.js';
import { hashPassword, verifikasiPassword } from '../lib/password.js';
import {
  buatSesi,
  hapusCookieSesi,
  hapusSesi,
  pasangCookieSesi,
} from '../lib/session.js';
import { muatPengguna, requireAuth } from '../middleware/auth.js';
import { env } from '../env.js';

export const authRouter = Router();

const skemaLogin = z.object({
  email: z.string().min(1, 'Email unit wajib diisi.'),
  password: z.string().min(1, 'Password wajib diisi.'),
});

// --- Pembatasan percobaan login (PRD 6.3: 5 kali gagal per email / 15 menit) ---
// Disimpan di memori proses. Bila nanti backend dijalankan lebih dari satu
// proses (PM2 cluster / beberapa kontainer), pindahkan ke Redis atau tabel
// database agar hitungannya berlaku lintas proses.
const JENDELA_MS = 15 * 60 * 1000;
const MAKS_GAGAL = 5;
const percobaan = new Map();

function sisaPercobaan(email) {
  const catatan = percobaan.get(email);
  if (!catatan || Date.now() - catatan.mulai > JENDELA_MS) return MAKS_GAGAL;
  return Math.max(0, MAKS_GAGAL - catatan.gagal);
}

function catatGagal(email) {
  const catatan = percobaan.get(email);
  if (!catatan || Date.now() - catatan.mulai > JENDELA_MS) {
    percobaan.set(email, { mulai: Date.now(), gagal: 1 });
  } else {
    catatan.gagal += 1;
  }
}

function resetPercobaan(email) {
  percobaan.delete(email);
}

// Hash pembanding agar email yang tidak terdaftar memakan waktu kira-kira sama
// dengan email yang terdaftar (menutup timing attack — PRD 6.3).
const HASH_UMPAN =
  'scrypt$65536$8$1$AAAAAAAAAAAAAAAAAAAAAA==$' +
  'ZGVjb3lkZWNveWRlY295ZGVjb3lkZWNveWRlY295ZGVjb3lkZWNveWRlY295ZGVjb3lkZWNveQ==';

function bentukUser(baris) {
  return {
    id: baris.id,
    email: baris.email,
    namaPetugas: baris.namaPetugas,
    unitAsal: baris.unitAsal,
    role: baris.role,
  };
}

authRouter.post(
  '/login',
  asyncHandler(async (req, res) => {
    const hasil = skemaLogin.safeParse(req.body);
    if (!hasil.success) throw dariZod(hasil);

    const email = hasil.data.email.trim().toLowerCase();

    if (sisaPercobaan(email) === 0) {
      throw forbidden(
        'Terlalu banyak percobaan login gagal. Coba lagi dalam 15 menit atau hubungi Admin.'
      );
    }

    const baris = await db
      .select({
        id: users.id,
        email: users.email,
        passwordHash: users.passwordHash,
        namaPetugas: users.namaPetugas,
        unitAsal: units.name,
        role: users.role,
        active: users.active,
      })
      .from(users)
      .innerJoin(units, eq(units.id, users.unitId))
      .where(eq(users.email, email))
      .limit(1);

    const kandidat = baris[0];
    const cocok = await verifikasiPassword(
      hasil.data.password,
      kandidat ? kandidat.passwordHash : HASH_UMPAN
    );

    if (!kandidat || !cocok) {
      catatGagal(email);
      throw unauthorized('Email unit atau password tidak sesuai.');
    }

    if (!kandidat.active) {
      throw forbidden('Akun email unit ini sedang dinonaktifkan oleh Admin.');
    }

    resetPercobaan(email);

    const sesi = await buatSesi(kandidat.id, req);
    pasangCookieSesi(res, sesi);

    await db
      .update(users)
      .set({ lastLoginAt: new Date() })
      .where(eq(users.id, kandidat.id));

    res.json({ user: bentukUser(kandidat) });
  })
);

authRouter.post(
  '/logout',
  muatPengguna,
  asyncHandler(async (req, res) => {
    await hapusSesi(req.sessionId);
    hapusCookieSesi(res);
    res.json({ ok: true });
  })
);

// Dipanggil frontend sekali saat aplikasi dimuat. Mengembalikan user: null bila
// belum login — bukan 401 — supaya halaman login bisa langsung ditampilkan
// tanpa dianggap galat.
authRouter.get(
  '/session',
  muatPengguna,
  asyncHandler(async (req, res) => {
    res.json({ user: req.user ? bentukUser(req.user) : null });
  })
);

// ---------------------------------------------------------------------------
// POST /api/akun/password — setiap akun yang login boleh mengganti password-
// nya sendiri cukup dengan password baru + konfirmasi.
// Sesi lain milik akun ini (perangkat lain) dicabut; sesi yang sedang dipakai
// tetap hidup supaya petugas tidak terlempar ke halaman login.
// ---------------------------------------------------------------------------
const skemaGantiPassword = z
  .object({
    passwordBaru: z
      .string()
      .min(env.minPasswordLength, `Password minimal ${env.minPasswordLength} karakter.`),
    konfirmasi: z.string().min(1, 'Konfirmasi password wajib diisi.'),
  })
  .refine((d) => d.passwordBaru === d.konfirmasi, {
    message: 'Konfirmasi password tidak sama dengan password baru.',
    path: ['konfirmasi'],
  });

authRouter.post(
  '/akun/password',
  muatPengguna,
  requireAuth,
  asyncHandler(async (req, res) => {
    const hasil = skemaGantiPassword.safeParse(req.body);
    if (!hasil.success) throw dariZod(hasil);

    await db
      .update(users)
      .set({ passwordHash: await hashPassword(hasil.data.passwordBaru), mustChangePw: false })
      .where(eq(users.id, req.user.id));

    await db
      .delete(sessions)
      .where(and(eq(sessions.userId, req.user.id), ne(sessions.id, req.sessionId)));

    await db.insert(auditLog).values({
      actorId: req.user.id,
      actorEmail: req.user.email,
      action: 'user.change_password',
      entity: 'users',
      entityId: req.user.id,
    });

    res.json({ ok: true });
  })
);
