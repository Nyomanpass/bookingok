// ============================================================================
// Pengelolaan akun & role akses dari baris perintah.
//
// Antarmuka web hanya bisa mengelola akun bila Anda sudah login sebagai Admin.
// Berkas ini adalah jalan masuk untuk keadaan di luar itu: memasang akun Admin
// pertama di server RS, atau memulihkan akses ketika password Admin hilang.
//
//   npm run akun -- list
//   npm run akun -- tambah igd2@gmail.com --nama "Ns. Budi" --unit "IGD (Instalasi Gawat Darurat)"
//   npm run akun -- tambah kepala.ok@gmail.com --nama "dr. Sari" --unit "Instalasi Bedah Sentral (OK)" --role admin
//   npm run akun -- password admin@gmail.com
//   npm run akun -- role poli.bedah@gmail.com admin
//   npm run akun -- nonaktifkan igd@gmail.com
//   npm run akun -- unit
//
// Password tidak pernah diminta lewat argumen kecuali Anda memaksanya dengan
// --password; secara bawaan skrip membuat password acak kuat lalu mencetaknya
// SATU KALI.
// ============================================================================

import { asc, eq, sql } from 'drizzle-orm';
import { db, pool } from './index.js';
import { units, users } from './schema.js';
import { buatPasswordAcak, hashPassword } from '../lib/password.js';
import { kodePg, pesanPg } from '../lib/errors.js';
import { env } from '../env.js';

// --- Penguraian argumen -----------------------------------------------------
const argv = process.argv.slice(2);
const perintah = argv[0];
const posisi = argv.slice(1).filter((a) => !a.startsWith('--'));
const opsi = {};
for (let i = 1; i < argv.length; i += 1) {
  if (!argv[i].startsWith('--')) continue;
  const kunci = argv[i].slice(2);
  const nilai = argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[i + 1] : true;
  opsi[kunci] = nilai;
}

const BANTUAN = `
Pengelolaan akun & role akses SIM-OK

  npm run akun -- list
      Tampilkan seluruh akun beserta unit dan rolenya.

  npm run akun -- unit
      Tampilkan daftar unit asal yang sah (dipakai pada --unit).

  npm run akun -- tambah <email> --nama "<nama petugas>" --unit "<unit asal>"
                         [--role unit|admin] [--password <password>]
      Buat akun baru. Tanpa --password, password acak dibuat & dicetak sekali.

  npm run akun -- password <email> [--password <password baru>]
      Setel ulang password sebuah akun. Seluruh sesi login akun itu dicabut.

  npm run akun -- role <email> <unit|admin>
      Ubah peran akun.

  npm run akun -- nonaktifkan <email>
  npm run akun -- aktifkan <email>
      Nyalakan / matikan akses sebuah akun tanpa menghapusnya.
`;

// --- Pembantu ---------------------------------------------------------------
async function cariAkun(email) {
  const baris = await db
    .select({
      id: users.id,
      email: users.email,
      namaPetugas: users.namaPetugas,
      unitAsal: units.name,
      role: users.role,
      active: users.active,
    })
    .from(users)
    .innerJoin(units, eq(units.id, users.unitId))
    .where(eq(users.email, String(email).trim().toLowerCase()))
    .limit(1);

  if (!baris[0]) {
    throw new Error(
      `Akun "${email}" tidak ditemukan. Jalankan "npm run akun -- list" untuk melihat daftarnya.`
    );
  }
  return baris[0];
}

async function cariUnitId(nama) {
  const baris = await db
    .select({ id: units.id })
    .from(units)
    .where(eq(units.name, nama))
    .limit(1);

  if (!baris[0]) {
    throw new Error(
      `Unit "${nama}" tidak terdaftar.\n` +
        `Jalankan "npm run akun -- unit" untuk melihat pilihan yang sah.`
    );
  }
  return baris[0].id;
}

function cetakPassword(email, password) {
  const lebar = 68;
  console.log('\n' + '='.repeat(lebar));
  console.log('  PASSWORD DICETAK SEKALI — SALIN SEKARANG');
  console.log('='.repeat(lebar));
  console.log(`  Akun     : ${email}`);
  console.log(`  Password : ${password}`);
  console.log('='.repeat(lebar));
  console.log(
    '  Password hanya tersimpan sebagai hash di database dan tidak bisa\n' +
      '  ditampilkan ulang. Serahkan ke petugas, lalu minta segera diganti.\n'
  );
}

// Trigger jaga_admin_terakhir melempar check_violation (23514).
function terjemahkanGalat(err) {
  if (kodePg(err) === '23514') {
    return new Error(pesanPg(err) || 'Minimal satu akun Admin aktif harus tersedia.');
  }
  if (kodePg(err) === '23505') {
    return new Error('Email tersebut sudah terdaftar.');
  }
  return err;
}

// --- Perintah ---------------------------------------------------------------
async function cmdList() {
  const daftar = await db
    .select({
      email: users.email,
      namaPetugas: users.namaPetugas,
      unitAsal: units.name,
      role: users.role,
      active: users.active,
      lastLoginAt: users.lastLoginAt,
      mustChangePw: users.mustChangePw,
    })
    .from(users)
    .innerJoin(units, eq(units.id, users.unitId))
    .orderBy(asc(users.role), asc(users.email));

  if (daftar.length === 0) {
    console.log('\nBelum ada akun sama sekali. Jalankan "npm run db:seed" lebih dulu.\n');
    return;
  }

  console.log(`\n${daftar.length} akun terdaftar:\n`);
  console.log(
    '  ' +
      'EMAIL'.padEnd(24) +
      'PERAN'.padEnd(8) +
      'STATUS'.padEnd(12) +
      'UNIT ASAL'.padEnd(32) +
      'LOGIN TERAKHIR'
  );
  console.log('  ' + '-'.repeat(104));

  for (const u of daftar) {
    const login = u.lastLoginAt
      ? new Date(u.lastLoginAt).toLocaleString('id-ID', { dateStyle: 'short', timeStyle: 'short' })
      : 'belum pernah';
    const status = u.active ? 'aktif' : 'NONAKTIF';
    console.log(
      '  ' +
        u.email.padEnd(24) +
        u.role.padEnd(8) +
        status.padEnd(12) +
        u.unitAsal.slice(0, 31).padEnd(32) +
        login +
        (u.mustChangePw ? '  (wajib ganti pw)' : '')
    );
  }

  const adminAktif = daftar.filter((u) => u.role === 'admin' && u.active).length;
  console.log(`\n  Admin aktif: ${adminAktif}`);
  if (adminAktif === 0) {
    console.log('  PERINGATAN: tidak ada Admin aktif — pengelolaan lewat web tidak mungkin.');
  }
  console.log();
}

async function cmdUnit() {
  const daftar = await db
    .select({ name: units.name, kind: units.kind, active: units.active })
    .from(units)
    .orderBy(asc(units.sortOrder));

  console.log(`\n${daftar.length} unit asal terdaftar (pakai persis seperti tertulis):\n`);
  for (const u of daftar) {
    console.log(`  ${u.active ? ' ' : '×'} ${u.name.padEnd(34)} [${u.kind}]`);
  }
  console.log();
}

async function cmdTambah() {
  const email = String(posisi[0] || '').trim().toLowerCase();
  const nama = opsi.nama;
  const unit = opsi.unit;
  const role = opsi.role || 'unit';

  if (!email) throw new Error('Email wajib diisi. Contoh: npm run akun -- tambah poli.mata@gmail.com ...');
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw new Error(`Format email "${email}" tidak sah.`);
  if (typeof nama !== 'string' || !nama.trim()) throw new Error('--nama wajib diisi.');
  if (typeof unit !== 'string' || !unit.trim()) {
    throw new Error('--unit wajib diisi. Lihat pilihannya: npm run akun -- unit');
  }
  if (!['unit', 'admin'].includes(role)) throw new Error('--role hanya boleh "unit" atau "admin".');

  const password = typeof opsi.password === 'string' ? opsi.password : buatPasswordAcak(16);
  if (password.length < env.minPasswordLength) {
    throw new Error(`Password minimal ${env.minPasswordLength} karakter.`);
  }

  const unitId = await cariUnitId(unit.trim());
  const passwordHash = await hashPassword(password);

  try {
    await db.insert(users).values({
      email,
      passwordHash,
      namaPetugas: nama.trim(),
      unitId,
      role,
      active: true,
      mustChangePw: true,
    });
  } catch (err) {
    throw terjemahkanGalat(err);
  }

  console.log(`\nAkun dibuat: ${email}  (peran: ${role}, unit: ${unit.trim()})`);
  cetakPassword(email, password);
}

async function cmdPassword() {
  const akun = await cariAkun(posisi[0]);
  const password = typeof opsi.password === 'string' ? opsi.password : buatPasswordAcak(16);
  if (password.length < env.minPasswordLength) {
    throw new Error(`Password minimal ${env.minPasswordLength} karakter.`);
  }

  await db
    .update(users)
    .set({ passwordHash: await hashPassword(password), mustChangePw: true })
    .where(eq(users.id, akun.id));

  // Password berganti -> seluruh sesi lama harus dicabut.
  const dicabut = await db.execute(
    sql`DELETE FROM sessions WHERE user_id = ${akun.id} RETURNING id`
  );

  console.log(
    `\nPassword ${akun.email} berhasil disetel ulang.` +
      (dicabut.rows.length ? ` ${dicabut.rows.length} sesi login aktif dicabut.` : '')
  );
  cetakPassword(akun.email, password);
}

async function cmdRole() {
  const akun = await cariAkun(posisi[0]);
  const roleBaru = String(posisi[1] || '').toLowerCase();
  if (!['unit', 'admin'].includes(roleBaru)) {
    throw new Error('Peran hanya boleh "unit" atau "admin". Contoh: npm run akun -- role a@gmail.com admin');
  }
  if (akun.role === roleBaru) {
    console.log(`\nPeran ${akun.email} memang sudah "${roleBaru}". Tidak ada perubahan.\n`);
    return;
  }

  try {
    await db.update(users).set({ role: roleBaru }).where(eq(users.id, akun.id));
  } catch (err) {
    throw terjemahkanGalat(err);
  }
  console.log(`\nPeran ${akun.email}: ${akun.role} -> ${roleBaru}\n`);
}

async function cmdAktif(aktifkan) {
  const akun = await cariAkun(posisi[0]);
  if (akun.active === aktifkan) {
    console.log(`\n${akun.email} memang sudah ${aktifkan ? 'aktif' : 'nonaktif'}.\n`);
    return;
  }

  try {
    await db.update(users).set({ active: aktifkan }).where(eq(users.id, akun.id));
  } catch (err) {
    throw terjemahkanGalat(err);
  }

  if (!aktifkan) {
    await db.execute(sql`DELETE FROM sessions WHERE user_id = ${akun.id}`);
  }
  console.log(`\n${akun.email} kini ${aktifkan ? 'AKTIF' : 'NONAKTIF'}.\n`);
}

// --- Jalankan ---------------------------------------------------------------
const peta = {
  list: cmdList,
  unit: cmdUnit,
  tambah: cmdTambah,
  password: cmdPassword,
  role: cmdRole,
  aktifkan: () => cmdAktif(true),
  nonaktifkan: () => cmdAktif(false),
};

const jalankan = peta[perintah];

if (!jalankan) {
  console.log(BANTUAN);
  await pool.end();
  process.exit(perintah ? 1 : 0);
}

try {
  await jalankan();
} catch (err) {
  console.error(`\n[SIM-OK] ${err.message}\n`);
  process.exitCode = 1;
} finally {
  await pool.end();
}
