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
// ('teal'|'blue'|'indigo'|'amber') dan pemetaan ke kelas dilakukan di sini.
export const TOKEN_WARNA = {
  teal: {
    accentBg: 'bg-teal-600',
    accentLight: 'bg-teal-50',
    accentBorder: 'border-teal-200',
    accentText: 'text-teal-700',
    badgeClass: 'bg-teal-100 text-teal-800 border-teal-200',
  },
  blue: {
    accentBg: 'bg-blue-600',
    accentLight: 'bg-blue-50',
    accentBorder: 'border-blue-200',
    accentText: 'text-blue-700',
    badgeClass: 'bg-blue-100 text-blue-800 border-blue-200',
  },
  indigo: {
    accentBg: 'bg-indigo-600',
    accentLight: 'bg-indigo-50',
    accentBorder: 'border-indigo-200',
    accentText: 'text-indigo-700',
    badgeClass: 'bg-indigo-100 text-indigo-800 border-indigo-200',
  },
  amber: {
    accentBg: 'bg-amber-600',
    accentLight: 'bg-amber-50',
    accentBorder: 'border-amber-200',
    accentText: 'text-amber-800',
    badgeClass: 'bg-amber-100 text-amber-800 border-amber-200',
  },
  // Dipakai bila RS menambah kamar dengan token warna yang belum dikenal.
  slate: {
    accentBg: 'bg-slate-600',
    accentLight: 'bg-slate-50',
    accentBorder: 'border-slate-200',
    accentText: 'text-slate-700',
    badgeClass: 'bg-slate-100 text-slate-800 border-slate-200',
  },
};

export const REFERENSI_KOSONG = {
  rooms: [],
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
    rooms: (nilai.rooms || []).map((room) => ({
      ...room,
      ...(TOKEN_WARNA[room.colorToken] || TOKEN_WARNA.slate),
    })),
  };
}

export function useReferensi() {
  return useContext(ReferensiContext);
}
