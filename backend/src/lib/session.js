// ============================================================================
// Sesi login berbasis cookie httpOnly + tabel `sessions`.
//
// Cookie hanya berisi token acak; seluruh data pengguna tetap di database.
// Pendekatan ini bisa dicabut sewaktu-waktu (hapus baris sesi) — berbeda
// dengan JWT yang berlaku sampai kedaluwarsa.
// ============================================================================

import { randomBytes } from 'node:crypto';
import { and, eq, gt, lt } from 'drizzle-orm';
import { db } from '../db/index.js';
import { sessions, units, users } from '../db/schema.js';
import { env, isProd } from '../env.js';

export async function buatSesi(userId, req) {
  const id = randomBytes(32).toString('hex');
  const expiresAt = new Date(Date.now() + env.sessionTtlSeconds * 1000);

  await db.insert(sessions).values({
    id,
    userId,
    expiresAt,
    userAgent: req.get('user-agent')?.slice(0, 300) ?? null,
    ipAddress: alamatIp(req),
  });

  return { id, expiresAt };
}

// Mengembalikan pengguna pemilik sesi, atau null bila sesi tidak ada/kedaluwarsa
// atau akunnya sudah dinonaktifkan Admin.
export async function ambilPenggunaDariSesi(sessionId) {
  if (!sessionId) return null;

  const baris = await db
    .select({
      id: users.id,
      email: users.email,
      namaPetugas: users.namaPetugas,
      unitAsal: units.name,
      unitId: users.unitId,
      role: users.role,
      active: users.active,
      mustChangePw: users.mustChangePw,
    })
    .from(sessions)
    .innerJoin(users, eq(users.id, sessions.userId))
    .innerJoin(units, eq(units.id, users.unitId))
    .where(and(eq(sessions.id, sessionId), gt(sessions.expiresAt, new Date())))
    .limit(1);

  const pengguna = baris[0];
  if (!pengguna || !pengguna.active) return null;
  return pengguna;
}

export async function hapusSesi(sessionId) {
  if (!sessionId) return;
  await db.delete(sessions).where(eq(sessions.id, sessionId));
}

export async function hapusSesiPengguna(userId) {
  await db.delete(sessions).where(eq(sessions.userId, userId));
}

// Dipanggil berkala oleh server untuk membuang sesi yang sudah lewat waktu.
export async function bersihkanSesiKedaluwarsa() {
  await db.delete(sessions).where(lt(sessions.expiresAt, new Date()));
}

export function pasangCookieSesi(res, sesi) {
  res.cookie(env.sessionCookieName, sesi.id, {
    httpOnly: true,
    sameSite: 'strict',
    secure: isProd, // di produksi wajib HTTPS
    expires: sesi.expiresAt,
    path: '/',
  });
}

export function hapusCookieSesi(res) {
  res.clearCookie(env.sessionCookieName, {
    httpOnly: true,
    sameSite: 'strict',
    secure: isProd,
    path: '/',
  });
}

function alamatIp(req) {
  const ip = req.ip || req.socket?.remoteAddress || '';
  // Express mengembalikan '::ffff:127.0.0.1' untuk IPv4 lewat soket IPv6;
  // tipe `inet` PostgreSQL menolak bentuk itu.
  const bersih = ip.startsWith('::ffff:') ? ip.slice(7) : ip;
  return bersih || null;
}
