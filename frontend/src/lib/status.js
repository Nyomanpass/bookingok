// Semua status dapat dikoreksi. Backend memvalidasi nilai status,
// mencatat riwayat, dan menolak pengaktifan kembali pada slot bentrok.

export const STATUS_VALUES = ['Terjadwal', 'Berlangsung', 'Selesai', 'Dibatalkan'];

export const TRANSISI_SAH = {
  Terjadwal: ['Berlangsung', 'Selesai', 'Dibatalkan'],
  Berlangsung: ['Terjadwal', 'Selesai', 'Dibatalkan'],
  Selesai: ['Terjadwal', 'Berlangsung', 'Dibatalkan'],
  Dibatalkan: ['Terjadwal', 'Berlangsung', 'Selesai'],
};

export function bolehPindah(dari, ke) {
  return STATUS_VALUES.includes(dari) && STATUS_VALUES.includes(ke) && dari !== ke;
}

// Penjelasan singkat mengapa sebuah tombol status dinonaktifkan.
export function alasanTidakBoleh(dari, ke) {
  if (dari === ke) return `Status saat ini memang "${ke}".`;
  return `Tidak dapat langsung berpindah dari "${dari}" ke "${ke}".`;
}
