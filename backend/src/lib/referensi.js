// ============================================================================
// Penerjemah antara nilai teks yang dikirim frontend (nama unit, nama penjamin,
// nama DPJP) dan id tabel referensi di database.
//
// Frontend prototipe mengirim teks, bukan id. Kontrak API di PRD 6.4
// mempertahankan bentuk itu, jadi penerjemahan terjadi di sini — bukan dengan
// menyimpan teks di tabel bookings (lihat T-08).
// ============================================================================

import { eq, sql } from 'drizzle-orm';
import { db } from '../db/index.js';
import { dpjp, operatingRooms, payers, specialties, units } from '../db/schema.js';
import { badRequest } from './errors.js';

export async function cariUnitIdByNama(nama) {
  const baris = await db
    .select({ id: units.id, active: units.active })
    .from(units)
    .where(eq(units.name, nama))
    .limit(1);
  if (!baris[0]) {
    throw badRequest(`Unit asal "${nama}" tidak terdaftar pada data referensi.`);
  }
  if (!baris[0].active) throw badRequest(`Unit asal "${nama}" sedang tidak aktif.`);
  return baris[0].id;
}

export async function cariPayerIdByNama(nama) {
  const baris = await db
    .select({ id: payers.id, active: payers.active })
    .from(payers)
    .where(eq(payers.name, nama))
    .limit(1);
  if (!baris[0]) {
    throw badRequest(`Penjamin "${nama}" tidak terdaftar pada data referensi.`);
  }
  if (!baris[0].active) throw badRequest(`Penjamin "${nama}" sedang tidak aktif.`);
  return baris[0].id;
}

export async function cariSpecialtyIdByNama(nama) {
  if (!nama) return null;
  const baris = await db
    .select({ id: specialties.id, active: specialties.active })
    .from(specialties)
    .where(eq(specialties.name, nama))
    .limit(1);
  if (!baris[0] || !baris[0].active) throw badRequest(`Spesialisasi "${nama}" tidak tersedia atau sedang tidak aktif.`);
  return baris[0].id;
}

// Mengembalikan { id, nama } DPJP berdasarkan namanya. `id` dipakai sebagai FK,
// `nama` disimpan sebagai snapshot audit di kolom dpjp_nama_snapshot.
export async function cariDpjpByNama(nama) {
  const baris = await db
    .select({ id: dpjp.id, nama: dpjp.nama, active: dpjp.active })
    .from(dpjp)
    .where(sql`lower(trim(${dpjp.nama})) = lower(trim(${nama}))`)
    .limit(1);

  if (!baris[0]) {
    throw badRequest(`DPJP "${nama}" tidak ada di daftar master dokter.`);
  }
  if (!baris[0].active) {
    throw badRequest(`DPJP "${baris[0].nama}" sedang dinonaktifkan dan tidak bisa dipilih.`);
  }
  return baris[0];
}

export async function pastikanKamarAda(roomId, jamMulai) {
  const baris = await db
    .select({ id: operatingRooms.id, active: operatingRooms.active, slotStart: operatingRooms.slotStart, slotEnd: operatingRooms.slotEnd })
    .from(operatingRooms)
    .where(eq(operatingRooms.id, roomId))
    .limit(1);

  if (!baris[0]) throw badRequest(`Kamar operasi "${roomId}" tidak dikenal.`);
  if (!baris[0].active) throw badRequest(`Kamar operasi "${roomId}" sedang tidak aktif.`);
  if (jamMulai !== undefined && (jamMulai < baris[0].slotStart || jamMulai > baris[0].slotEnd)) {
    throw badRequest(`Jam mulai untuk kamar "${roomId}" harus antara ${baris[0].slotStart}:00 dan ${baris[0].slotEnd}:00.`);
  }
  return baris[0].id;
}

// --- Konversi usia -----------------------------------------------------------
// Frontend mengirim teks bebas ('46 Thn', '3 Bln'). Database menyimpan angka
// bila bisa diurai, dan menyimpan teks aslinya bila tidak (lihat T-09).
export function uraiUsia(usiaTeks) {
  const teks = String(usiaTeks ?? '').trim();
  if (!teks) return { usiaTahun: null, usiaTeks: null };

  const cocok = teks.match(/^(\d{1,3})\s*(thn|tahun|th|y|yr)?\.?$/i);
  if (cocok) {
    const tahun = Number(cocok[1]);
    if (tahun >= 0 && tahun <= 130) {
      // Simpan teks asli juga supaya tampilan tidak berubah bentuk.
      return { usiaTahun: tahun, usiaTeks: teks };
    }
  }
  // Bentuk tak baku seperti '3 Bln' — simpan apa adanya.
  return { usiaTahun: null, usiaTeks: teks };
}

// --- Konversi jam ------------------------------------------------------------
// API memakai 'HH:00' (string), database memakai smallint.
export function jamKeAngka(jamMulai) {
  const cocok = String(jamMulai ?? '').match(/^(\d{1,2}):(\d{2})$/);
  if (!cocok) throw badRequest(`Format jam mulai "${jamMulai}" tidak sah. Gunakan "HH:00".`);
  if (cocok[2] !== '00') throw badRequest('Jam mulai harus pada menit ke-00 (slot per jam).');
  return Number(cocok[1]);
}

export function angkaKeJam(jam) {
  return `${String(jam).padStart(2, '0')}:00`;
}
