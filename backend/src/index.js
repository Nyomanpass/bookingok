// ============================================================================
// SIM-OK BROS HOSPITAL — Server API
//
//   npm run server        jalankan backend saja
//   npm run dev:all       backend + frontend Vite bersamaan
// ============================================================================

import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import cookieParser from 'cookie-parser';
import express from 'express';
import { cekKoneksi, pool } from './db/index.js';
import { env, isProd } from './env.js';
import { ApiError } from './lib/errors.js';
import { bersihkanSesiKedaluwarsa } from './lib/session.js';
import { muatPengguna } from './middleware/auth.js';
import { authRouter } from './routes/auth.js';
import { bookingsRouter } from './routes/bookings.js';
import { dpjpRouter } from './routes/dpjp.js';
import { referensiRouter } from './routes/referensi.js';
import { usersRouter } from './routes/users.js';
import { masterRouter } from './routes/master.js';
import { displayRouter } from './routes/display.js';

// backend/src/ -> backend/ -> akar proyek
const akarProyek = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const app = express();

app.disable('x-powered-by');
app.set('trust proxy', true);
app.use(express.json({ limit: '256kb' }));
app.use(cookieParser());

// Data API selalu harus segar — jangan pernah disimpan browser atau proxy.
app.use('/api', (_req, res, next) => {
  res.set('Cache-Control', 'no-store');
  next();
});

// ---------------------------------------------------------------------------
// Rute API
// ---------------------------------------------------------------------------
app.get('/api/health', async (_req, res) => {
  try {
    const info = await cekKoneksi();
    res.json({ ok: true, database: info.db, versi: info.versi.split(' ')[1] });
  } catch (err) {
    res.status(503).json({ ok: false, error: `Database tidak dapat dihubungi: ${err.message}` });
  }
});

// muatPengguna membaca cookie sesi dan menempelkan req.user; harus terpasang
// sebelum router yang memakai requireAuth/requireAdmin.
app.use('/api', authRouter);
app.use('/api/referensi', muatPengguna, referensiRouter);
app.use('/api/bookings', muatPengguna, bookingsRouter);
app.use('/api/users', muatPengguna, usersRouter);
app.use('/api/dpjp', muatPengguna, dpjpRouter);
app.use('/api/master', muatPengguna, masterRouter);
// Display Acara OK (layar TV) — wajib login.
app.use('/api/display', muatPengguna, displayRouter);

// ---------------------------------------------------------------------------
// Frontend hasil build (produksi: satu origin dengan API).
//
// Saat pengembangan, frontend dilayani Vite di port tersendiri dan memanggil
// API lewat proxy (lihat frontend/vite.config.js). Di produksi cukup satu
// proses: backend ini sekaligus melayani hasil `npm run build`.
// ---------------------------------------------------------------------------
const dist = join(akarProyek, 'frontend', 'dist');
//
// Strategi cache agar setiap redeploy langsung dipakai semua petugas:
//   - /assets/*  nama berkasnya mengandung hash isi (index-a1b2c3.js), jadi
//                aman disimpan browser selamanya: versi baru = nama baru.
//   - index.html & version.json  TIDAK BOLEH disimpan. index.html-lah yang
//                menunjuk ke berkas /assets/ terbaru; bila ia tersimpan,
//                browser akan terus memuat JS/CSS lama setelah redeploy.
//   - berkas lain (favicon, ikon)  boleh dipakai sambil selalu dicek ulang.
const TANPA_CACHE = 'no-cache, no-store, must-revalidate';
if (isProd && existsSync(dist)) {
  app.use(
    express.static(dist, {
      index: false,
      setHeaders(res, path) {
        const nama = path.replace(/\\/g, '/');
        if (nama.includes('/assets/')) {
          res.set('Cache-Control', 'public, max-age=31536000, immutable');
        } else if (nama.endsWith('.html') || nama.endsWith('/version.json')) {
          res.set('Cache-Control', TANPA_CACHE);
        } else {
          res.set('Cache-Control', 'no-cache');
        }
      },
    })
  );
  app.get(/^(?!\/api\/).*/, (req, res) => {
    // Berkas /assets/ yang tidak ada (mis. hash versi lama sesudah redeploy)
    // harus 404, bukan index.html — kalau tidak, browser menjalankan HTML
    // sebagai JavaScript dan halaman menjadi putih.
    if (req.path.startsWith('/assets/')) return res.status(404).end();
    res.set('Cache-Control', TANPA_CACHE);
    res.sendFile(join(dist, 'index.html'));
  });
}

// ---------------------------------------------------------------------------
// Penanganan galat — WAJIB selalu membalas JSON.
//
// Bila backend membalas HTML (perilaku bawaan Express untuk 404/500), frontend
// akan menganggap server tidak ada. Lihat catatan kritis di PRD 6.1.
// ---------------------------------------------------------------------------
app.use((req, res, next) => {
  if (!req.path.startsWith('/api/')) return next();
  res.status(404).json({ error: 'Endpoint tidak ditemukan.' });
});

app.use((err, _req, res, _next) => {
  if (err instanceof ApiError) {
    return res.status(err.status).json({ error: err.publicMessage });
  }

  // Galat badan permintaan dari express.json()
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'Format JSON pada permintaan tidak sah.' });
  }

  console.error('[SIM-OK] Galat tak tertangani:', err);
  res.status(500).json({ error: 'Terjadi kesalahan server.' });
});

// ---------------------------------------------------------------------------
// Jalankan
// ---------------------------------------------------------------------------
const server = app.listen(env.port, async () => {
  try {
    const info = await cekKoneksi();
    console.log(
      `\n  SIM-OK API siap di http://localhost:${env.port}\n` +
        `  Database  : ${info.db}\n` +
        `  PostgreSQL: ${info.versi.split(' ')[1]}\n` +
        `  Zona waktu: ${env.timezone}\n` +
        `  Mode      : ${env.nodeEnv}\n`
    );
  } catch (err) {
    console.error(
      `\n  SIM-OK API berjalan di port ${env.port}, TETAPI database tidak dapat dihubungi:\n` +
        `  ${err.message}\n\n` +
        `  Periksa DATABASE_URL di .env dan pastikan PostgreSQL sedang berjalan.\n`
    );
  }
});

// Buang sesi kedaluwarsa setiap jam.
const pembersih = setInterval(() => {
  bersihkanSesiKedaluwarsa().catch((err) =>
    console.error('[SIM-OK] Gagal membersihkan sesi:', err.message)
  );
}, 60 * 60 * 1000);
pembersih.unref();

async function matikan(sinyal) {
  console.log(`\n[SIM-OK] ${sinyal} diterima, menutup server...`);
  server.close(async () => {
    await pool.end();
    process.exit(0);
  });
}

process.on('SIGINT', () => matikan('SIGINT'));
process.on('SIGTERM', () => matikan('SIGTERM'));
