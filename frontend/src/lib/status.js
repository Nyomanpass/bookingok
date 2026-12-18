// ============================================================================
// Siklus hidup status tindakan operasi (PRD 4.4).
//
//   Terjadwal ──> Berlangsung ──> Selesai
//       │              │
//       └──────────────┴────────> Dibatalkan
//
// Status `Selesai` dan `Dibatalkan` bersifat final.
//
// PENTING: aturan yang mengikat ada di backend
// (backend/src/routes/bookings.js → TRANSISI_SAH); salinan di sini hanya untuk
// menonaktifkan tombol yang pasti ditolak, supaya petugas tidak menekan sesuatu
// yang selalu gagal. Jangan mengandalkan berkas ini sebagai pengaman.
// ============================================================================

export const STATUS_VALUES = ['Terjadwal', 'Berlangsung', 'Selesai', 'Dibatalkan'];

export const TRANSISI_SAH = {
  Terjadwal: ['Berlangsung', 'Dibatalkan'],
  Berlangsung: ['Selesai', 'Dibatalkan'],
  Selesai: [],
  Dibatalkan: [],
};

export function bolehPindah(dari, ke) {
  return (TRANSISI_SAH[dari] || []).includes(ke);
}

// Penjelasan singkat mengapa sebuah tombol status dinonaktifkan.
export function alasanTidakBoleh(dari, ke) {
  if (dari === ke) return `Status saat ini memang "${ke}".`;
  if (dari === 'Selesai') return 'Operasi yang sudah selesai tidak dapat diubah lagi.';
  if (dari === 'Dibatalkan') return 'Booking yang sudah dibatalkan tidak dapat diubah lagi.';
  return `Tidak dapat langsung berpindah dari "${dari}" ke "${ke}".`;
}
