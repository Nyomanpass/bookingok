// Galat yang aman ditampilkan ke pengguna. Lihat PRD 6.1 untuk makna tiap kode.
export class ApiError extends Error {
  constructor(status, publicMessage) {
    super(publicMessage);
    this.name = 'ApiError';
    this.status = status;
    this.publicMessage = publicMessage;
  }
}

export const badRequest = (pesan) => new ApiError(400, pesan);
export const unauthorized = (pesan = 'Sesi Anda telah berakhir. Silakan login kembali.') =>
  new ApiError(401, pesan);
export const forbidden = (pesan = 'Anda tidak berhak melakukan tindakan ini.') =>
  new ApiError(403, pesan);
export const notFound = (pesan = 'Data tidak ditemukan.') => new ApiError(404, pesan);
export const conflict = (pesan) => new ApiError(409, pesan);
export const unprocessable = (pesan) => new ApiError(422, pesan);

// Drizzle membungkus galat driver di dalam DrizzleQueryError, sehingga SQLSTATE
// aslinya ada di `err.cause` (kadang bertingkat). Pembantu ini menelusuri
// rantai cause untuk menemukan kode PostgreSQL yang sebenarnya — tanpa ini,
// penanganan 23P01 (bentrok slot) dan 23505 (duplikat) tidak pernah kena.
export function kodePg(err) {
  let kini = err;
  for (let i = 0; kini && i < 5; i += 1) {
    if (typeof kini.code === 'string' && /^[0-9A-Z]{5}$/.test(kini.code)) return kini.code;
    kini = kini.cause;
  }
  return null;
}

// Mengambil pesan galat asli dari PostgreSQL (dipakai untuk check_violation,
// yang pesannya sudah berbahasa Indonesia dari trigger).
export function pesanPg(err) {
  let kini = err;
  for (let i = 0; kini && i < 5; i += 1) {
    if (typeof kini.code === 'string' && /^[0-9A-Z]{5}$/.test(kini.code)) return kini.message;
    kini = kini.cause;
  }
  return err?.message ?? '';
}

// Pembungkus handler async agar galat yang dilempar masuk ke error handler
// Express, bukan menjadi unhandled rejection.
export const asyncHandler = (fn) => (req, res, next) =>
  Promise.resolve(fn(req, res, next)).catch(next);

// Mengubah galat validasi Zod menjadi pesan 400 berbahasa Indonesia.
export function dariZod(hasil) {
  const pesan = hasil.error.issues
    .map((i) => (i.path.length ? `${i.path.join('.')}: ${i.message}` : i.message))
    .join('; ');
  return badRequest(pesan || 'Data yang dikirim tidak valid.');
}
