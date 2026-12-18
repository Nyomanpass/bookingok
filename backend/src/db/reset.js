// ============================================================================
// MENGHAPUS SELURUH ISI DATABASE lalu menjalankan ulang migrasi dari nol.
//
//   npm run db:reset -- --yes
//
// Hanya untuk pengembangan. Di server RS, data jadwal operasi adalah bagian
// rekam medis — gunakan pg_dump/pg_restore, bukan berkas ini.
// ============================================================================

import { pool } from './index.js';
import { env, isProd } from '../env.js';

if (isProd) {
  console.error('\n[SIM-OK] db:reset ditolak: NODE_ENV=production.\n');
  process.exit(1);
}

if (!process.argv.includes('--yes')) {
  console.log(
    `\nPerintah ini akan MENGHAPUS SELURUH TABEL & DATA pada database:\n` +
      `  ${env.databaseUrl.replace(/:[^:@/]*@/, ':****@')}\n\n` +
      `Jalankan ulang dengan --yes bila yakin:\n` +
      `  npm run db:reset -- --yes\n`
  );
  process.exit(1);
}

const client = await pool.connect();
try {
  console.log('\nMenghapus schema public...');
  await client.query('DROP SCHEMA public CASCADE');
  await client.query('CREATE SCHEMA public');
  console.log('Selesai. Jalankan berikutnya:\n  npm run db:migrate\n  npm run db:seed -- --demo\n');
} catch (err) {
  console.error('[SIM-OK] Reset gagal:', err.message);
  process.exitCode = 1;
} finally {
  client.release();
  await pool.end();
}
