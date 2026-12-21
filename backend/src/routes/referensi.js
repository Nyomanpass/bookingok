// ============================================================================
// GET /api/referensi — data referensi sistem dalam satu panggilan.
//
// Menggantikan konstanta JavaScript di App.jsx (OPERATING_ROOMS,
// UNIT_ASAL_LIST, SPESIALISASI_DPJP_LIST, daftar penjamin, SLOT_HOURS).
// Prinsip PRD 5.1: data referensi jadi tabel agar RS bisa menambah OK 5 atau
// poli baru tanpa deploy ulang aplikasi.
//
// `hariIni` dikirim server (PRD T-13) agar "hari ini" tidak bergantung pada
// zona waktu komputer masing-masing petugas.
// ============================================================================

import { Router } from 'express';
import { asc, eq, sql } from 'drizzle-orm';
import { db } from '../db/index.js';
import { operatingRooms, payers, specialties, units } from '../db/schema.js';
import { asyncHandler } from '../lib/errors.js';
import { requireAuth } from '../middleware/auth.js';

export const referensiRouter = Router();

referensiRouter.get(
  '/',
  requireAuth,
  asyncHandler(async (_req, res) => {
    const [kamar, daftarUnit, daftarSpesialisasi, daftarPenjamin, tanggal] = await Promise.all([
      db
        .select({
          id: operatingRooms.id,
          name: operatingRooms.name,
          shortName: operatingRooms.shortName,
          specialty: operatingRooms.specialty,
          colorToken: operatingRooms.colorToken,
          slotStart: operatingRooms.slotStart,
          slotEnd: operatingRooms.slotEnd,
          active: operatingRooms.active,
        })
        .from(operatingRooms)
        .orderBy(asc(operatingRooms.sortOrder)),

      db
        .select({ name: units.name })
        .from(units)
        .where(eq(units.active, true))
        .orderBy(asc(units.sortOrder)),

      db
        .select({ name: specialties.name })
        .from(specialties)
        .where(eq(specialties.active, true))
        .orderBy(asc(specialties.sortOrder)),

      db
        .select({ name: payers.name })
        .from(payers)
        .where(eq(payers.active, true))
        .orderBy(asc(payers.sortOrder)),

      db.execute(sql`SELECT to_char(current_date, 'YYYY-MM-DD') AS hari_ini`),
    ]);

    // Rentang slot diambil dari kamar paling longgar agar pilihan jam di
    // formulir tetap satu daftar (model slot prototipe memang per-sistem).
    const mulai = Math.min(...kamar.map((k) => k.slotStart), 7);
    const akhir = Math.max(...kamar.map((k) => k.slotEnd), 21);
    const slotHours = [];
    for (let j = mulai; j <= akhir; j += 1) slotHours.push(j);

    res.json({
      rooms: kamar.filter(k => k.active),
      allRooms: kamar,
      units: daftarUnit.map((u) => u.name),
      specialties: daftarSpesialisasi.map((s) => s.name),
      payers: daftarPenjamin.map((p) => p.name),
      slotHours,
      durationOptions: [1, 2, 3, 4, 5, 6, 7, 8],
      hariIni: tanggal.rows[0].hari_ini,
    });
  })
);
