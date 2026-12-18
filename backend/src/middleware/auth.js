// Middleware autentikasi & otorisasi. Matriks hak akses: PRD 3.2.
import { env } from '../env.js';
import { asyncHandler, forbidden, unauthorized } from '../lib/errors.js';
import { ambilPenggunaDariSesi } from '../lib/session.js';

// Membaca cookie sesi dan menempelkan req.user bila valid. Tidak menolak —
// dipakai endpoint yang boleh diakses tanpa login (mis. GET /api/session).
export const muatPengguna = asyncHandler(async (req, _res, next) => {
  req.sessionId = req.cookies?.[env.sessionCookieName] || null;
  req.user = await ambilPenggunaDariSesi(req.sessionId);
  next();
});

export const requireAuth = (req, _res, next) => {
  if (!req.user) return next(unauthorized());
  next();
};

export const requireAdmin = (req, _res, next) => {
  if (!req.user) return next(unauthorized());
  if (req.user.role !== 'admin') {
    return next(forbidden('Akses ditolak: hanya Admin yang dapat melakukan tindakan ini.'));
  }
  next();
};
