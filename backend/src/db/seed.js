// ============================================================================
// Seed data referensi, akun unit, dan master DPJP.
// Seluruh nilai diambil dari PRD Bagian 11 (Lampiran: Data Referensi).
//
//   npm run db:seed                 seed referensi + akun + DPJP
//   npm run db:seed -- --demo       sekalian 12 jadwal operasi contoh
//   npm run db:seed -- --force      timpa walau database sudah berisi
//
// Password akun dibuat acak dan dicetak SEKALI di akhir proses untuk
// diserahkan ke masing-masing unit (PRD 11.6). Untuk pengembangan, setel
// SEED_PASSWORD di .env agar semua akun memakai password yang sama.
// ============================================================================

import { count, sql } from 'drizzle-orm';
import { db, pool } from './index.js';
import {
  bookings,
  dpjp,
  operatingRooms,
  payers,
  specialties,
  units,
  users,
} from './schema.js';
import { buatPasswordAcak, hashPassword } from '../lib/password.js';
import { kodePg } from '../lib/errors.js';

const argumen = process.argv.slice(2);
const pakaiDemo = argumen.includes('--demo');
const paksa = argumen.includes('--force');

// ---------------------------------------------------------------------------
// PRD 11.1 — Kamar Operasi
// ---------------------------------------------------------------------------
const KAMAR = [
  ['OK-1', 'Kamar Operasi 1 (OK 1)', 'OK 1', 'Bedah Umum & Digestif', 'green', 1],
  ['OK-2', 'Kamar Operasi 2 (OK 2)', 'OK 2', 'Bedah Ortopedi & Saraf', 'blue', 2],
  ['OK-3', 'Kamar Operasi 3 (OK 3)', 'OK 3', 'Obsgyn & Bedah Anak', 'maroon', 3],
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

// ---------------------------------------------------------------------------
// 12 jadwal contoh, salinan createInitialSchedules() dari prototipe.
// `hari` adalah offset dari hari ini.
//
// Catatan: data asli prototipe memakai penjamin 'Jasa Raharja / BPJS' yang
// tidak ada di daftar penjamin resmi (PRD 11.4). Dipetakan ke
// 'Jasa Raharja / Perusahaan' seperti arahan PRD.
// ---------------------------------------------------------------------------
const DEMO = [
  [0, 'OK-1', 8, 2, '00-48-21-90', 'Tn. Ahmad Fauzi', '46 Thn', 'Poli Bedah Umum', 'Kolelitiasis Simptomatik', 'Laparoskopi Kolesistektomi', 'dr. Hendra Wijaya, Sp.B', 'Elektif', 'BPJS Kesehatan', 'Selesai', 'Puasa 6 jam pre-op, lab darah lengkap & EKG terlampir.', 'poli.bedah@gmail.com'],
  [0, 'OK-1', 10, 2, '00-51-09-14', 'Ny. Siti Rahmawati', '34 Thn', 'Poli Bedah Umum', 'Hernia Inguinalis Lateralis Dextra', 'Hernioraphy + Mesh', 'dr. Hendra Wijaya, Sp.B', 'Elektif', 'BPJS Kesehatan', 'Berlangsung', 'Siapkan mesh ukuran standar 7.5 x 15 cm.', 'poli.bedah@gmail.com'],
  [0, 'OK-1', 14, 2, '00-52-33-08', 'Tn. Bambang Sudjatmiko', '58 Thn', 'IGD (Instalasi Gawat Darurat)', 'Apendisitis Akut Perforasi', 'Laparotomi Eksplorasi & Apendektomi', 'dr. Hendra Wijaya, Sp.B', 'Cito', 'BPJS Kesehatan', 'Terjadwal', 'Pasien CITO dari IGD, antibiotik profilaksis sudah masuk.', 'igd@gmail.com'],
  [0, 'OK-2', 8, 3, '00-49-88-12', 'Tn. Rizky Ramadhan', '29 Thn', 'Poli Bedah Ortopedi', 'Fraktur Tertutup Femur Dextra 1/3 Tengah', 'ORIF Locking Plate Femur Dextra', 'dr. Bima Pratama, Sp.OT', 'Elektif', 'Jasa Raharja / Perusahaan', 'Berlangsung', 'C-Arm standby di OK 2, siapkan implan femur.', 'admin@gmail.com'],
  [0, 'OK-2', 13, 2, '00-50-12-45', 'Ny. Endang Sulistyowati', '62 Thn', 'Poli Bedah Ortopedi', 'Carpal Tunnel Syndrome Bilateral', 'Release Carpal Tunnel Dextra', 'dr. Bima Pratama, Sp.OT', 'Elektif', 'Asuransi Swasta', 'Terjadwal', 'Tourniquet lengan atas siap.', 'rawat.inap@gmail.com'],
  [0, 'OK-3', 9, 2, '00-53-77-01', 'Ny. Dewi Kartika', '28 Thn', 'Poli Obsgyn', 'G2P1A0 Hamil 39 Minggu + Riwayat SC 1x', 'Sectio Caesarea (SC) + IUD', 'dr. Ratna Kusuma, Sp.OG', 'Elektif', 'BPJS Kesehatan', 'Selesai', 'Tim perinatologi & infant warmer standby.', 'poli.obgyn@gmail.com'],
  [0, 'OK-3', 12, 2, '00-53-81-19', 'Ny. Nabila Putri', '31 Thn', 'IGD (Instalasi Gawat Darurat)', 'G1P0A0 Hamil 38 Minggu + Gawat Janin', 'Sectio Caesarea (SC) Cito', 'dr. Ratna Kusuma, Sp.OG', 'Cito', 'BPJS Kesehatan', 'Terjadwal', 'Prioritas CITO obstetri.', 'igd@gmail.com'],
  [0, 'OK-4', 8, 2, '00-47-66-33', 'An. Rafa Alfarizi', '9 Thn', 'Poli THT-KL', 'Tonsilitis Kronis Hipertrofi (T3-T3)', 'Tonsilektomi', 'dr. Suryani Putri, Sp.THT-KL', 'Elektif', 'BPJS Kesehatan', 'Selesai', 'Didampingi orang tua hingga ruang induksi.', 'admin@gmail.com'],
  [1, 'OK-1', 8, 3, '00-54-10-22', 'Ny. Hartini', '51 Thn', 'Poli Bedah Umum', 'Struma Nodosa Non Toksik', 'Isthmolobektomi Tiroid Dextra', 'dr. Hendra Wijaya, Sp.B', 'Elektif', 'BPJS Kesehatan', 'Terjadwal', 'Hasil TSH/FT4 normal, izin tindakan ditandatangani.', 'poli.bedah@gmail.com'],
  [1, 'OK-3', 9, 2, '00-54-18-77', 'Ny. Maya Anggraini', '42 Thn', 'Poli Obsgyn', 'Mioma Uteri Intramural', 'Miomektomi', 'dr. Ratna Kusuma, Sp.OG', 'Elektif', 'Umum / Pribadi', 'Terjadwal', 'Crossmatch PRC 2 kantong siap di Bank Darah.', 'poli.obgyn@gmail.com'],
  [2, 'OK-2', 8, 4, '00-55-02-91', 'Tn. Made Suardana', '49 Thn', 'Poli Bedah Saraf', 'HNP Lumbal L4-L5', 'Microdiscectomy L4-L5', 'dr. Arif Nugroho, Sp.BS', 'Elektif', 'BPJS Kesehatan', 'Terjadwal', 'Mikroskop bedah & C-Arm disiapkan H-1.', 'admin@gmail.com'],
  [4, 'OK-4', 9, 1, '00-55-40-18', 'Ny. Ni Luh Sukerti', '66 Thn', 'Poli Mata', 'Katarak Senilis Matur OD', 'Phacoemulsification + IOL OD', 'dr. Maya Sari, Sp.M', 'Elektif', 'BPJS Kesehatan', 'Terjadwal', 'Biometri & ukuran lensa IOL terlampir di rekam medis.', 'rawat.inap@gmail.com'],
];

async function jalankan() {
  // --- Pengaman: jangan menimpa data nyata tanpa disengaja ------------------
  const [{ jumlah: jumlahUser }] = await db.select({ jumlah: count() }).from(users);
  if (jumlahUser > 0 && !paksa) {
    console.log(
      `\nDatabase sudah berisi ${jumlahUser} akun. Seed dibatalkan.\n` +
        `Jalankan dengan --force bila memang ingin menambah/menimpa.\n`
    );
    return;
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
  const petaPenjamin = new Map((await db.select().from(payers)).map((p) => [p.name, p.id]));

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

  // --- Jadwal contoh -------------------------------------------------------
  if (pakaiDemo) {
    console.log('Menanam 12 jadwal operasi contoh...');

    const petaUser = new Map(
      (
        await db
          .select({ id: users.id, email: users.email, nama: users.namaPetugas, unitId: users.unitId })
          .from(users)
      ).map((u) => [u.email, u])
    );
    const petaNamaUnit = new Map((await db.select().from(units)).map((u) => [u.id, u.name]));
    const petaDpjp = new Map((await db.select().from(dpjp)).map((d) => [d.nama, d.id]));

    const { rows } = await pool.query(
      `SELECT to_char(current_date + (i || ' day')::interval, 'YYYY-MM-DD') AS tgl, i
         FROM generate_series(0, 4) AS i`
    );
    const tanggalKe = new Map(rows.map((r) => [Number(r.i), r.tgl]));

    let berhasil = 0;
    for (const d of DEMO) {
      const [
        hari, roomId, jamMulai, durasiJam, noRm, namaPasien, usia, unitAsal,
        diagnosis, tindakan, namaDpjp, jenis, penjamin, status, catatan, emailInput,
      ] = d;

      const pembuat = petaUser.get(emailInput);
      if (!pembuat) continue;

      try {
        await db.insert(bookings).values({
          kodeBooking: sql`NULL`, // diisi trigger generate_kode_booking
          tanggal: tanggalKe.get(hari),
          roomId,
          jamMulai,
          durasiJam,
          noRm,
          namaPasien,
          usiaTahun: Number(usia.replace(/\D/g, '')) || null,
          usiaTeks: usia,
          unitAsalId: petaUnit.get(unitAsal),
          diagnosis,
          tindakan,
          dpjpId: petaDpjp.get(namaDpjp) ?? null,
          dpjpNamaSnapshot: namaDpjp,
          jenis,
          payerId: petaPenjamin.get(penjamin),
          catatan,
          status,
          createdBy: pembuat.id,
          createdByNama: pembuat.nama,
          createdByEmail: pembuat.email,
          createdByUnit: petaNamaUnit.get(pembuat.unitId),
        });
        berhasil += 1;
      } catch (err) {
        if (kodePg(err) === '23P01') {
          console.log(`  ! ${namaPasien} dilewati — slot ${roomId} sudah terisi`);
        } else {
          throw err;
        }
      }
    }
    console.log(`  ${berhasil} jadwal tertanam`);
  }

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
