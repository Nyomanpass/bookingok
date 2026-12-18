// ============================================================================
// Hash password memakai scrypt bawaan Node (node:crypto).
//
// PRD 5.4 menyebut Argon2id. scrypt dipilih di sini karena sama-sama
// memory-hard, sudah tersedia di Node tanpa dependensi native yang perlu
// dikompilasi, dan format hash di bawah menyimpan parameternya sendiri
// sehingga bisa diganti ke Argon2id belakangan tanpa migrasi database:
// cukup tambahkan cabang baru di `verifikasiPassword`.
//
// Format tersimpan:  scrypt$N$r$p$<salt base64>$<hash base64>
// ============================================================================

import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

const scryptAsync = promisify(scrypt);

// N=2^16 (~64 MB memori per hash) — cukup berat untuk menghambat serangan
// kamus, masih di bawah 200 ms pada perangkat kelas server.
const PARAM = { N: 65536, r: 8, p: 1, keylen: 64 };

export async function hashPassword(password) {
  const salt = randomBytes(16);
  const hash = await scryptAsync(password.normalize('NFKC'), salt, PARAM.keylen, {
    N: PARAM.N,
    r: PARAM.r,
    p: PARAM.p,
    maxmem: 256 * 1024 * 1024,
  });
  return [
    'scrypt',
    PARAM.N,
    PARAM.r,
    PARAM.p,
    salt.toString('base64'),
    hash.toString('base64'),
  ].join('$');
}

export async function verifikasiPassword(password, tersimpan) {
  if (typeof tersimpan !== 'string') return false;
  const bagian = tersimpan.split('$');
  if (bagian.length !== 6 || bagian[0] !== 'scrypt') return false;

  const [, N, r, p, saltB64, hashB64] = bagian;
  const salt = Buffer.from(saltB64, 'base64');
  const diharapkan = Buffer.from(hashB64, 'base64');

  let dihitung;
  try {
    dihitung = await scryptAsync(password.normalize('NFKC'), salt, diharapkan.length, {
      N: Number(N),
      r: Number(r),
      p: Number(p),
      maxmem: 256 * 1024 * 1024,
    });
  } catch {
    return false;
  }

  if (dihitung.length !== diharapkan.length) return false;
  return timingSafeEqual(dihitung, diharapkan);
}

// Dipakai skrip seed untuk membuat password awal yang kuat per akun.
export function buatPasswordAcak(panjang = 16) {
  // Tanpa karakter yang mudah tertukar saat dibacakan ke petugas (0/O, 1/l/I).
  const abjad = 'abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = randomBytes(panjang);
  let hasil = '';
  for (let i = 0; i < panjang; i += 1) hasil += abjad[bytes[i] % abjad.length];
  return hasil;
}
