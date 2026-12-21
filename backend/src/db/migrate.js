// ============================================================================
// Pelari migrasi SQL.
//
// Menjalankan setiap berkas di server/db/sql/ secara berurutan (berdasarkan
// nama berkas) dan mencatatnya di tabel _migrations agar tidak dijalankan dua
// kali. Setiap berkas dibungkus satu transaksi — bila ada satu pernyataan
// gagal, seluruh berkas dibatalkan.
//
//   npm run db:migrate
// ============================================================================

import { readdir, readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { pool } from './index.js';

const sqlDir = join(dirname(fileURLToPath(import.meta.url)), 'sql');

async function jalankan() {
  const client = await pool.connect();
  try {
    // Serialkan inisialisasi saat beberapa container mulai bersamaan.
    await client.query('SELECT pg_advisory_lock(734021, 1)');
    await client.query(`
      CREATE TABLE IF NOT EXISTS _migrations (
        nama        text PRIMARY KEY,
        checksum    text        NOT NULL,
        applied_at  timestamptz NOT NULL DEFAULT now()
      )
    `);

    const berkas = (await readdir(sqlDir)).filter((f) => f.endsWith('.sql')).sort();
    const { rows } = await client.query('SELECT nama, checksum FROM _migrations');
    const sudah = new Map(rows.map((r) => [r.nama, r.checksum]));

    let jumlahBaru = 0;

    for (const nama of berkas) {
      const isi = await readFile(join(sqlDir, nama), 'utf8');
      const checksum = createHash('sha256').update(isi).digest('hex').slice(0, 16);

      if (sudah.has(nama)) {
        if (sudah.get(nama) !== checksum) {
          console.warn(
            `  ! ${nama} sudah pernah dijalankan tetapi isinya berubah.\n` +
              `    Migrasi yang sudah diterapkan tidak boleh diedit — buat berkas baru.`
          );
        } else {
          console.log(`  · ${nama} (sudah diterapkan)`);
        }
        continue;
      }

      process.stdout.write(`  → ${nama} ... `);
      try {
        await client.query('BEGIN');
        await client.query(isi);
        await client.query('INSERT INTO _migrations (nama, checksum) VALUES ($1, $2)', [
          nama,
          checksum,
        ]);
        await client.query('COMMIT');
        console.log('berhasil');
        jumlahBaru += 1;
      } catch (err) {
        await client.query('ROLLBACK');
        console.log('GAGAL');
        throw err;
      }
    }

    console.log(
      jumlahBaru === 0
        ? '\nDatabase sudah mutakhir — tidak ada migrasi baru.'
        : `\n${jumlahBaru} migrasi berhasil diterapkan.`
    );
  } finally {
    try {
      await client.query('SELECT pg_advisory_unlock(734021, 1)');
    } finally {
      client.release();
    }
  }
}

jalankan()
  .then(() => pool.end())
  .catch(async (err) => {
    console.error('\n[SIM-OK] Migrasi gagal:', err.message);
    if (err.detail) console.error('        Detail:', err.detail);
    if (err.hint) console.error('        Petunjuk:', err.hint);
    await pool.end();
    process.exit(1);
  });
