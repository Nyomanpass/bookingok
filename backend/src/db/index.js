// Koneksi PostgreSQL + instance Drizzle ORM yang dipakai seluruh backend.
import pg from 'pg';
import { drizzle } from 'drizzle-orm/node-postgres';
import { env } from '../env.js';
import * as schema from './schema.js';

const { Pool, types } = pg;

// Kolom `date` (PRD 5.10: tanggal kalender, bukan momen absolut) harus tetap
// berupa string 'YYYY-MM-DD'. Tanpa ini, node-postgres mengubahnya menjadi
// objek Date di zona waktu proses — sumber klasik bug "meleset satu hari".
types.setTypeParser(types.builtins.DATE, (v) => v);

// numeric/int8 dikembalikan sebagai string oleh pg; untuk agregat kecil di
// aplikasi ini aman dijadikan number.
types.setTypeParser(types.builtins.INT8, (v) => Number(v));

export const pool = new Pool({
  connectionString: env.databaseUrl,
  max: 10,
  idleTimeoutMillis: 30_000,
  // Zona waktu RS (PRD 5.10) disetel saat koneksi dibuka, bukan lewat query
  // tambahan — agar tidak bertabrakan dengan query pertama yang sedang jalan.
  options: `-c timezone=${env.timezone}`,
});

pool.on('error', (err) => {
  console.error('[SIM-OK] Kesalahan pada pool PostgreSQL:', err.message);
});

export const db = drizzle(pool, { schema });

export { schema };

export async function cekKoneksi() {
  const { rows } = await pool.query('select current_database() as db, version() as versi');
  return rows[0];
}
