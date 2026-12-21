// ============================================================================
// Seed data referensi, akun unit, dan master DPJP.
// Seluruh nilai diambil dari PRD Bagian 11 (Lampiran: Data Referensi).
//
//   npm run db:seed                 seed referensi + akun + DPJP
// Booking dan riwayat status tidak diisi; jadwal awal kosong.
//   npm run db:seed -- --force      timpa walau database sudah berisi
//
// Password akun dibuat acak dan dicetak SEKALI di akhir proses untuk
// diserahkan ke masing-masing unit (PRD 11.6). Untuk pengembangan, setel
// SEED_PASSWORD di .env agar semua akun memakai password yang sama.
// ============================================================================

import { count, sql } from 'drizzle-orm';
import { db, pool } from './index.js';
import {
  dpjp,
  operatingRooms,
  payers,
  specialties,
  units,
  users,
} from './schema.js';
import { buatPasswordAcak, hashPassword } from '../lib/password.js';

const argumen = process.argv.slice(2);
const paksa = argumen.includes('--force');

// ---------------------------------------------------------------------------
// PRD 11.1 — Kamar Operasi
// ---------------------------------------------------------------------------
const KAMAR = [
  ['OK-1', 'Kamar Operasi 1 (OK 1)', 'OK 1', 'Bedah Umum & Digestif', 'green', 1],
  ['OK-2', 'Kamar Operasi 2 (OK 2)', 'OK 2', 'Bedah Ortopedi & Saraf', 'blue', 2],
  ['OK-3', 'Kamar Operasi 3 (OK 3)', 'OK 3', 'Obsgyn & Bedah Anak', 'plum', 3],
  ['OK-4', 'Kamar Operasi 4 (OK 4)', 'OK 4', 'THT, Mata & Bedah Cito', 'gold', 4],
];

// ---------------------------------------------------------------------------
// PRD 11.2 — Unit Asal
// Baris terakhir tidak ada di UNIT_ASAL_LIST prototipe, tetapi dipakai sebagai
// unitAsal akun admin — wajib ikut di-seed agar FK users.unit_id tidak gagal.
// ---------------------------------------------------------------------------
const UNIT = [
  ['Poli Bedah Umum', 'poli', 1],
  ['Poli Bedah Ortopedi', 'poli', 2],
  ['Poli Obsgyn', 'poli', 3],
  ['Poli Bedah Saraf', 'poli', 4],
  ['Poli THT-KL', 'poli', 5],
  ['Poli Mata', 'poli', 6],
  ['Poli Urologi', 'poli', 7],
  ['Poli Bedah Anak', 'poli', 8],
  ['IGD (Instalasi Gawat Darurat)', 'igd', 9],
  ['Rawat Inap / Bangsal', 'ranap', 10],
  ['ICU / HCU', 'icu', 11],
  ['Instalasi Bedah Sentral (OK)', 'ok', 12],
];

// PRD 11.3 — Spesialisasi DPJP
const SPESIALISASI = [
  'Bedah Umum',
  'Bedah Digestif',
  'Bedah Ortopedi & Traumatologi',
  'Obstetri & Ginekologi (Obsgyn)',
  'Bedah Saraf',
  'THT-KL',
  'Ilmu Kesehatan Mata',
  'Urologi',
  'Bedah Anak',
  'Bedah Plastik & Rekonstruksi',
  'Bedah Toraks Kardiovaskular',
];

// PRD 11.4 — Penjamin
const PENJAMIN = [
  'BPJS Kesehatan',
  'Umum / Pribadi',
  'Asuransi Swasta',
  'Jasa Raharja / Perusahaan',
];

// PRD 11.5 — Master DPJP awal
const DPJP_AWAL = [
  ['dr. Hendra Wijaya, Sp.B', 'Bedah Umum', 'SIP-440/012/B'],
  ['dr. Ratna Kusuma, Sp.OG', 'Obstetri & Ginekologi (Obsgyn)', 'SIP-440/045/OG'],
  ['dr. Bima Pratama, Sp.OT', 'Bedah Ortopedi & Traumatologi', 'SIP-440/078/OT'],
  ['dr. Suryani Putri, Sp.THT-KL', 'THT-KL', 'SIP-440/091/THT'],
  ['dr. Arif Nugroho, Sp.BS', 'Bedah Saraf', 'SIP-440/104/BS'],
  ['dr. Maya Sari, Sp.M', 'Ilmu Kesehatan Mata', 'SIP-440/119/M'],
  ['dr. Denny Kurniawan, Sp.U', 'Urologi', 'SIP-440/133/U'],
  ['dr. Laksmi Dewi, Sp.BA', 'Bedah Anak', 'SIP-440/152/BA'],
];

// PRD 11.6 — Akun awal
const AKUN_AWAL = [
  ['admin@gmail.com', 'Ns. Komang Sari, S.Kep', 'Instalasi Bedah Sentral (OK)', 'admin'],
  ['poli.bedah@gmail.com', 'Ns. Made Ayu, A.Md.Kep', 'Poli Bedah Umum', 'unit'],
  ['poli.obgyn@gmail.com', 'Bd. Luh Putu, S.Tr.Keb', 'Poli Obsgyn', 'unit'],
  ['igd@gmail.com', 'Ns. Wayan Darma, S.Kep', 'IGD (Instalasi Gawat Darurat)', 'unit'],
  ['rawat.inap@gmail.com', 'Ns. Kadek Adi, S.Kep', 'Rawat Inap / Bangsal', 'unit'],
];

async function tanam(db) {
  // Lock yang sama dengan migrasi; pengecekan akun dilakukan setelah lock.
  // Transaksi membatalkan seluruh seed jika salah satu langkah gagal.
  await db.execute(sql`SELECT pg_advisory_xact_lock(734021, 1)`);
  // --- Pengaman: jangan menimpa data nyata tanpa disengaja ------------------
  const [{ jumlah: jumlahUser }] = await db.select({ jumlah: count() }).from(users);
  if (jumlahUser > 0 && !paksa) {
    console.log(
      `\nDatabase sudah berisi ${jumlahUser} akun. Seed dilewati; data tetap dipertahankan.\n`
    );
    return [];
  }

  console.log('\nMenanam data referensi...');

  // --- Data referensi (aman dijalankan berulang) ---------------------------
  await db
    .insert(operatingRooms)
    .values(
      KAMAR.map(([id, name, shortName, specialty, colorToken, sortOrder]) => ({
        id,
        name,
        shortName,
        specialty,
        colorToken,
        sortOrder,
      }))
    )
    .onConflictDoNothing();

  await db
    .insert(units)
    .values(UNIT.map(([name, kind, sortOrder]) => ({ name, kind, sortOrder })))
    .onConflictDoNothing();

  await db
    .insert(specialties)
    .values(SPESIALISASI.map((name, i) => ({ name, sortOrder: i + 1 })))
    .onConflictDoNothing();

  await db
    .insert(payers)
    .values(PENJAMIN.map((name, i) => ({ name, sortOrder: i + 1 })))
    .onConflictDoNothing();

  console.log(
    `  ${KAMAR.length} kamar operasi, ${UNIT.length} unit, ` +
      `${SPESIALISASI.length} spesialisasi, ${PENJAMIN.length} penjamin`
  );

  // --- Peta nama → id ------------------------------------------------------
  const petaUnit = new Map((await db.select().from(units)).map((u) => [u.name, u.id]));
  const petaSpesialisasi = new Map(
    (await db.select().from(specialties)).map((s) => [s.name, s.id])
  );

  // --- Master DPJP ---------------------------------------------------------
  console.log('Menanam master DPJP...');
  await db
    .insert(dpjp)
    .values(
      DPJP_AWAL.map(([nama, spesialisasi, kodeDokter]) => ({
        nama,
        specialtyId: petaSpesialisasi.get(spesialisasi) ?? null,
        kodeDokter,
        active: true,
      }))
    )
    .onConflictDoNothing();
  console.log(`  ${DPJP_AWAL.length} DPJP`);

  // --- Akun unit -----------------------------------------------------------
  console.log('Membuat akun unit...');
  const kredensial = [];

  for (const [email, namaPetugas, unitAsal, role] of AKUN_AWAL) {
    const unitId = petaUnit.get(unitAsal);
    if (!unitId) throw new Error(`Unit "${unitAsal}" tidak ada di tabel units.`);

    // Password dev bisa diseragamkan lewat SEED_PASSWORD; di luar itu acak.
    const password = process.env.SEED_PASSWORD || buatPasswordAcak(16);
    const passwordHash = await hashPassword(password);

    const baris = await db
      .insert(users)
      .values({
        email,
        passwordHash,
        namaPetugas,
        unitId,
        role,
        active: true,
        mustChangePw: true,
      })
      .onConflictDoNothing()
      .returning({ id: users.id });

    if (baris[0]) kredensial.push({ email, role, password });
    else console.log(`  · ${email} sudah ada, dilewati`);
  }

  return kredensial;
}

async function jalankan() {
  const kredensial = await db.transaction((tx) => tanam(tx));
  // Cetak password hanya setelah seluruh data berhasil di-commit.
  // --- Cetak kredensial ----------------------------------------------------
  if (kredensial.length > 0) {
    const lebar = 74;
    console.log('\n' + '='.repeat(lebar));
    console.log('  KREDENSIAL AKUN AWAL — DICETAK SEKALI, SIMPAN SEKARANG');
    console.log('='.repeat(lebar));
    for (const k of kredensial) {
      console.log(
        `  ${k.email.padEnd(24)} ${k.password.padEnd(18)} ${k.role === 'admin' ? '[ADMIN]' : ''}`
      );
    }
    console.log('='.repeat(lebar));
    console.log(
      '  Password di atas TIDAK tersimpan dalam bentuk terbaca di database.\n' +
        '  Serahkan ke masing-masing unit, lalu minta mereka menggantinya.\n' +
        (process.env.SEED_PASSWORD
          ? '  (SEED_PASSWORD terpasang — jangan dipakai di lingkungan produksi.)\n'
          : '')
    );
  }

  console.log('Seed selesai.\n');
}

jalankan()
  .then(() => pool.end())
  .catch(async (err) => {
    console.error('\n[SIM-OK] Seed gagal:', err.message);
    if (err.detail) console.error('        Detail:', err.detail);
    await pool.end();
    process.exit(1);
  });
