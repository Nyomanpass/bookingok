// ============================================================================
// Context data referensi sistem: kamar operasi, unit asal, spesialisasi DPJP,
// penjamin, dan daftar jam slot.
//
// Sebelumnya nilai-nilai ini adalah konstanta JavaScript di App.jsx. Sekarang
// semuanya datang dari tabel referensi di PostgreSQL (GET /api/referensi),
// sehingga RS bisa menambah kamar OK 5 atau poli baru lewat database tanpa
// mengubah dan men-deploy ulang aplikasi — prinsip PRD 5.1.
//
// Komponen penyedianya ada di components/ReferensiProvider.jsx; berkas ini
// sengaja bebas JSX agar hook di bawah bisa diimpor tanpa memutus fast refresh.
// ============================================================================

import { createContext, useContext } from 'react';

// Kelas Tailwind harus muncul sebagai teks utuh di berkas sumber agar ikut
// ter-compile. Karena itu database hanya menyimpan token warnanya
// ('green'|'blue'|'plum'|'gold'|'ink') dan pemetaan ke kelas dilakukan di sini.
export const TOKEN_WARNA = {
  green: {
    accentBg: 'bg-green-700',
    accentHeader: 'bg-green-800',
    accentSoft: 'bg-green-50',
    accentTint: 'bg-green-100',
    accentBorder: 'border-green-200',
    accentText: 'text-green-800',
    accentDot: 'bg-green-600',
    badgeClass: 'bg-green-100 text-green-800 border-green-200',
  },
  maroon: {
    accentBg: 'bg-maroon-700',
    accentHeader: 'bg-maroon-800',
    accentSoft: 'bg-maroon-50',
    accentTint: 'bg-maroon-100',
    accentBorder: 'border-maroon-200',
    accentText: 'text-maroon-800',
    accentDot: 'bg-maroon-600',
    badgeClass: 'bg-maroon-100 text-maroon-800 border-maroon-200',
  },
  gold: {
    accentBg: 'bg-gold-600',
    accentHeader: 'bg-gold-800',
    accentSoft: 'bg-gold-50',
    accentTint: 'bg-gold-100',
    accentBorder: 'border-gold-200',
    accentText: 'text-gold-800',
    accentDot: 'bg-gold-500',
    badgeClass: 'bg-gold-100 text-gold-800 border-gold-200',
  },
  blue: {
    accentBg: 'bg-blue-600',
    accentHeader: 'bg-blue-800',
    accentSoft: 'bg-blue-50',
    accentTint: 'bg-blue-100',
    accentBorder: 'border-blue-200',
    accentText: 'text-blue-800',
    accentDot: 'bg-blue-600',
    badgeClass: 'bg-blue-100 text-blue-800 border-blue-200',
  },
  plum: {
    accentBg: 'bg-plum-600',
    accentHeader: 'bg-plum-800',
    accentSoft: 'bg-plum-50',
    accentTint: 'bg-plum-100',
    accentBorder: 'border-plum-200',
    accentText: 'text-plum-800',
    accentDot: 'bg-plum-600',
    badgeClass: 'bg-plum-100 text-plum-800 border-plum-200',
  },
  ink: {
    accentBg: 'bg-ink-800',
    accentHeader: 'bg-ink-800',
    accentSoft: 'bg-ink-50',
    accentTint: 'bg-ink-100',
    accentBorder: 'border-ink-300',
    accentText: 'text-ink-800',
    accentDot: 'bg-ink-700',
    badgeClass: 'bg-ink-100 text-ink-800 border-ink-300',
  },
};

// Token lama dari pemasangan sebelum perubahan tampilan. Dipetakan ke palet
// BROS agar database yang sudah berjalan tidak perlu dimigrasi ulang.
const ALIAS_TOKEN = {
  teal: 'green',
  indigo: 'maroon',
  amber: 'gold',
  slate: 'ink',
};

export const REFERENSI_KOSONG = {
  rooms: [],
  allRooms: [],
  units: [],
  specialties: [],
  payers: [],
  slotHours: [],
  durationOptions: [1, 2, 3, 4, 5, 6, 7, 8],
  hariIni: null,
};

export const ReferensiContext = createContext(REFERENSI_KOSONG);

// Melengkapi setiap kamar dengan kelas Tailwind sesuai token warnanya.
export function lengkapiReferensi(nilai) {
  if (!nilai) return REFERENSI_KOSONG;
  return {
    ...REFERENSI_KOSONG,
    ...nilai,
    rooms: (nilai.rooms || []).map((room) => {
      const token = ALIAS_TOKEN[room.colorToken] || room.colorToken;
      return { ...room, ...(TOKEN_WARNA[token] || TOKEN_WARNA.ink) };
    }),
    allRooms: (nilai.allRooms || nilai.rooms || []).map((room) => {
      const token = ALIAS_TOKEN[room.colorToken] || room.colorToken;
      return { ...room, ...(TOKEN_WARNA[token] || TOKEN_WARNA.ink) };
    }),
  };
}

export function useReferensi() {
  return useContext(ReferensiContext);
}
