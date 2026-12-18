// ============================================================================
// Pembantu waktu, slot, dan tanggal untuk SIM-OK.
//
// Satu slot = satu jam. Jam disimpan sebagai bilangan bulat (7..21) dan
// ditampilkan sebagai 'HH:00'.
// ============================================================================

// Tanggal "hari ini" menurut server RS, bukan menurut jam komputer petugas.
// Prototipe membaca zona waktu browser sehingga komputer yang jamnya salah bisa
// meleset satu hari (PRD T-13). Nilai ini disetel sekali dari GET /api/referensi.
let HARI_INI_SERVER = null;

export function setHariIniServer(tanggal) {
  HARI_INI_SERVER = tanggal || null;
}

function tanggalAcuan() {
  // Pukul 12.00 dipilih supaya penambahan/pengurangan hari tidak pernah
  // menggeser tanggal akibat pergantian zona waktu.
  return HARI_INI_SERVER ? new Date(`${HARI_INI_SERVER}T12:00:00`) : new Date();
}

export function getLocalTodayString(offsetDays = 0) {
  const date = tanggalAcuan();
  date.setDate(date.getDate() + offsetDays);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getCurrentMonthString() {
  const date = tanggalAcuan();
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  return `${year}-${month}`;
}

export function formatHour(hourInt) {
  return `${String(hourInt).padStart(2, '0')}:00`;
}

export function parseStartHour(timeStr) {
  if (!timeStr) return 8;
  const h = parseInt(String(timeStr).split(':')[0], 10);
  return Number.isNaN(h) ? 8 : h;
}

export function getEndHour(startTime, durasiJam) {
  return parseStartHour(startTime) + Math.max(1, Number(durasiJam) || 1);
}

export function getOccupiedSlotHours(schedule) {
  const startH = parseStartHour(schedule.jamMulai);
  const dur = Math.max(1, Number(schedule.durasiJam) || 1);
  const hours = [];
  for (let i = 0; i < dur; i++) {
    hours.push(startH + i);
  }
  return hours;
}

export function formatDateIndo(dateStr) {
  if (!dateStr) return '-';
  const [y, m, d] = dateStr.split('-').map(Number);
  const dateObj = new Date(y, m - 1, d);
  return dateObj.toLocaleDateString('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

export function getDaysInMonthList(monthStr) {
  const [year, month] = monthStr.split('-').map(Number);
  const totalDays = new Date(year, month, 0).getDate();
  const days = [];
  const dayShortNames = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];

  for (let d = 1; d <= totalDays; d++) {
    const dateObj = new Date(year, month - 1, d);
    const dateStr = `${year}-${String(month).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    days.push({
      dateStr,
      dayNum: d,
      dayName: dayShortNames[dateObj.getDay()],
      isWeekend: dateObj.getDay() === 0 || dateObj.getDay() === 6,
    });
  }
  return days;
}
