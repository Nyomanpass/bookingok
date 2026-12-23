// ============================================================================
// SKEMA DRIZZLE ORM — cerminan dari server/db/sql/001_init.sql
//
// PENTING: berkas SQL adalah sumber kebenaran struktur database (ia memuat
// hal-hal yang tidak bisa diungkapkan Drizzle: EXCLUDE USING gist, generated
// column tsrange, trigger, dan view). Berkas ini ada agar query di backend
// ditulis dengan aman lewat Drizzle, bukan string SQL mentah.
// Bila menambah/mengubah kolom, ubah KEDUA berkas.
// ============================================================================

import {
  bigserial,
  boolean,
  customType,
  date,
  index,
  jsonb,
  numeric,
  pgEnum,
  pgTable,
  smallint,
  smallserial,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';

// Tipe PostgreSQL yang tidak punya padanan bawaan di Drizzle
const citext = customType({ dataType: () => 'citext' });
const inet = customType({ dataType: () => 'inet' });

// ---------------------------------------------------------------------------
// Enum (5.2) — nilai sengaja berbahasa Indonesia agar frontend tidak perlu
// lapisan penerjemah.
// ---------------------------------------------------------------------------
export const userRole = pgEnum('user_role', ['admin', 'unit']);
export const bookingStatus = pgEnum('booking_status', [
  'Terjadwal',
  'Berlangsung',
  'Selesai',
  'Dibatalkan',
]);
export const bookingJenis = pgEnum('booking_jenis', ['Elektif', 'Cito']);

export const STATUS_VALUES = bookingStatus.enumValues;
export const JENIS_VALUES = bookingJenis.enumValues;
export const ROLE_VALUES = userRole.enumValues;

// ---------------------------------------------------------------------------
// 5.3 Tabel referensi
// ---------------------------------------------------------------------------
export const operatingRooms = pgTable('operating_rooms', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  shortName: text('short_name').notNull(),
  specialty: text('specialty').notNull(),
  colorToken: text('color_token').notNull().default('teal'),
  slotStart: smallint('slot_start').notNull().default(7),
  slotEnd: smallint('slot_end').notNull().default(21),
  active: boolean('active').notNull().default(true),
  sortOrder: smallint('sort_order').notNull().default(0),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

export const units = pgTable('units', {
  id: smallserial('id').primaryKey(),
  name: text('name').notNull().unique(),
  kind: text('kind').notNull().default('poli'),
  active: boolean('active').notNull().default(true),
  sortOrder: smallint('sort_order').notNull().default(0),
});

export const specialties = pgTable('specialties', {
  id: smallserial('id').primaryKey(),
  name: text('name').notNull().unique(),
  active: boolean('active').notNull().default(true),
  sortOrder: smallint('sort_order').notNull().default(0),
});

export const payers = pgTable('payers', {
  id: smallserial('id').primaryKey(),
  name: text('name').notNull().unique(),
  active: boolean('active').notNull().default(true),
  sortOrder: smallint('sort_order').notNull().default(0),
});

// ---------------------------------------------------------------------------
// 5.4 Pengguna
// ---------------------------------------------------------------------------
export const users = pgTable(
  'users',
  {
    id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
    email: citext('email').notNull().unique(),
    passwordHash: text('password_hash').notNull(),
    namaPetugas: text('nama_petugas').notNull(),
    unitId: smallint('unit_id')
      .notNull()
      .references(() => units.id),
    role: userRole('role').notNull().default('unit'),
    active: boolean('active').notNull().default(true),
    lastLoginAt: timestamp('last_login_at', { withTimezone: true }),
    mustChangePw: boolean('must_change_pw').notNull().default(true),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('users_unit_idx').on(t.unitId).where(sql`active`)]
);

// Sesi login — menggantikan penyimpanan sesi di localStorage.
export const sessions = pgTable(
  'sessions',
  {
    id: text('id').primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    userAgent: text('user_agent'),
    ipAddress: inet('ip_address'),
  },
  (t) => [
    index('sessions_user_idx').on(t.userId),
    index('sessions_expires_idx').on(t.expiresAt),
  ]
);

// ---------------------------------------------------------------------------
// 5.5 Master DPJP
// ---------------------------------------------------------------------------
export const dpjp = pgTable(
  'dpjp',
  {
    id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
    nama: text('nama').notNull(),
    specialtyId: smallint('specialty_id').references(() => specialties.id),
    kodeDokter: text('kode_dokter'),
    active: boolean('active').notNull().default(true),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex('dpjp_nama_unik').on(sql`lower(trim(${t.nama}))`),
    index('dpjp_active_idx').on(t.active, t.nama),
  ]
);

// ---------------------------------------------------------------------------
// 5.6 Booking
//
// Catatan: kolom `rentang_waktu` (tsrange, GENERATED ALWAYS ... STORED) serta
// constraint `bookings_tidak_boleh_bentrok` (EXCLUDE USING gist) sengaja TIDAK
// didefinisikan di sini — keduanya dikelola penuh oleh 001_init.sql. Backend
// tidak pernah membaca atau menulis kolom itu; PostgreSQL yang mengurusnya.
// ---------------------------------------------------------------------------
export const bookings = pgTable(
  'bookings',
  {
    id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
    kodeBooking: text('kode_booking').notNull().unique(),

    tanggal: date('tanggal').notNull(),
    roomId: text('room_id')
      .notNull()
      .references(() => operatingRooms.id),
    jamMulai: smallint('jam_mulai').notNull(),
    durasiJam: smallint('durasi_jam').notNull(),

    noRm: text('no_rm').notNull(),
    namaPasien: text('nama_pasien').notNull(),
    usiaTahun: smallint('usia_tahun'),
    usiaTeks: text('usia_teks'),

    unitAsalId: smallint('unit_asal_id')
      .notNull()
      .references(() => units.id),
    diagnosis: text('diagnosis'),
    tindakan: text('tindakan').notNull(),
    dpjpId: uuid('dpjp_id').references(() => dpjp.id, { onDelete: 'set null' }),
    dpjpNamaSnapshot: text('dpjp_nama_snapshot').notNull(),
    jenis: bookingJenis('jenis').notNull().default('Elektif'),
    payerId: smallint('payer_id')
      .notNull()
      .references(() => payers.id),
    catatan: text('catatan'),

    // Data fisik & tim dokter pendamping (migrasi 006) — untuk Display Ruang Dokter.
    beratKg: numeric('berat_kg', { precision: 5, scale: 1 }),
    tinggiCm: numeric('tinggi_cm', { precision: 5, scale: 1 }),
    jenisKelamin: text('jenis_kelamin'),
    dokterAnak: text('dokter_anak'),
    dokterAnestesi: text('dokter_anestesi'),

    status: bookingStatus('status').notNull().default('Terjadwal'),

    createdBy: uuid('created_by')
      .notNull()
      .references(() => users.id),
    createdByNama: text('created_by_nama').notNull(),
    createdByEmail: text('created_by_email').notNull(),
    createdByUnit: text('created_by_unit').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index('bookings_tanggal_room_idx')
      .on(t.tanggal, t.roomId)
      .where(sql`status <> 'Dibatalkan'`),
    index('bookings_tanggal_idx').on(t.tanggal.desc()),
    index('bookings_status_idx').on(t.status),
    index('bookings_dpjp_idx').on(t.dpjpId),
    index('bookings_unit_idx').on(t.unitAsalId),
    index('bookings_created_by_idx').on(t.createdBy),
    index('bookings_no_rm_idx').on(t.noRm),
  ]
);

// ---------------------------------------------------------------------------
// 5.7 Audit
// ---------------------------------------------------------------------------
export const bookingStatusHistory = pgTable(
  'booking_status_history',
  {
    id: bigserial('id', { mode: 'number' }).primaryKey(),
    bookingId: uuid('booking_id')
      .notNull()
      .references(() => bookings.id, { onDelete: 'cascade' }),
    statusLama: bookingStatus('status_lama'),
    statusBaru: bookingStatus('status_baru').notNull(),
    changedBy: uuid('changed_by')
      .notNull()
      .references(() => users.id),
    changedAt: timestamp('changed_at', { withTimezone: true }).notNull().defaultNow(),
    alasan: text('alasan'),
  },
  (t) => [index('bsh_booking_idx').on(t.bookingId, t.changedAt.desc())]
);

export const auditLog = pgTable(
  'audit_log',
  {
    id: bigserial('id', { mode: 'number' }).primaryKey(),
    actorId: uuid('actor_id').references(() => users.id),
    actorEmail: text('actor_email'),
    action: text('action').notNull(),
    entity: text('entity').notNull(),
    entityId: text('entity_id'),
    payloadLama: jsonb('payload_lama'),
    payloadBaru: jsonb('payload_baru'),
    ipAddress: inet('ip_address'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index('audit_log_entity_idx').on(t.entity, t.entityId, t.createdAt.desc()),
    index('audit_log_actor_idx').on(t.actorId, t.createdAt.desc()),
  ]
);
