// Konfigurasi terpusat. Semua nilai diambil dari variabel lingkungan.
import { config } from 'dotenv';

// Selalu membaca backend/.env, berapa pun dalamnya folder tempat perintah
// dijalankan. Tanpa penunjukan jalur eksplisit, dotenv hanya melihat direktori
// kerja — sehingga `npm run db:migrate` dari akar proyek tidak akan menemukannya.
config({ path: new URL('../.env', import.meta.url) });

function wajib(nama, fallback) {
  const nilai = process.env[nama] ?? fallback;
  if (!nilai) {
    console.error(
      `\n[SIM-OK] Variabel lingkungan ${nama} belum disetel.\n` +
        `Salin .env.example menjadi .env lalu isi nilainya.\n`
    );
    process.exit(1);
  }
  return nilai;
}

export const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: Number(process.env.PORT || 3001),
  databaseUrl: wajib('DATABASE_URL'),

  // Zona waktu RS (Bali → WITA). Lihat PRD 5.10.
  timezone: process.env.TZ_APP || 'Asia/Makassar',

  // Sesi: 8 jam = 1 sif kerja (PRD 6.3)
  sessionCookieName: process.env.SESSION_COOKIE_NAME || 'simok_sid',
  sessionTtlSeconds: Number(process.env.SESSION_TTL_SECONDS || 8 * 60 * 60),

  // Panjang minimum password akun unit baru
  minPasswordLength: Number(process.env.MIN_PASSWORD_LENGTH || 8),
};

export const isProd = env.nodeEnv === 'production';
