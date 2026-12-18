// Dashboard harian seluruh kamar operasi beserta metrik okupansi (PRD 4.8).
import { useState, useMemo } from 'react';
import {
  Calendar,
  Activity,
  CheckCircle2,
  PlayCircle,
  ChevronLeft,
  ChevronRight,
  Eye,
} from 'lucide-react';
import { useReferensi } from '../lib/referensi.js';
import {
  getLocalTodayString,
  formatHour,
  getEndHour,
  formatDateIndo,
} from '../lib/waktu.js';
import StatusBadge from '../components/StatusBadge.jsx';
import JenisBadge from '../components/JenisBadge.jsx';

export default function DashboardView({
  schedules,
  selectedDate,
  onChangeDate,
  onUpdateStatus,
  onSelectDetail,
}) {
  const { rooms, slotHours } = useReferensi();
  const [statusFilter, setStatusFilter] = useState('ALL');

  const daySchedules = useMemo(() => {
    return schedules
      .filter((s) => s.tanggal === selectedDate)
      .filter((s) => (statusFilter === 'ALL' ? true : s.status === statusFilter))
      .sort((a, b) => a.jamMulai.localeCompare(b.jamMulai));
  }, [schedules, selectedDate, statusFilter]);

  const allDaySchedules = useMemo(
    () => schedules.filter((s) => s.tanggal === selectedDate),
    [schedules, selectedDate]
  );

  const stats = useMemo(() => {
    const active = allDaySchedules.filter((s) => s.status !== 'Dibatalkan');
    const ongoing = allDaySchedules.filter((s) => s.status === 'Berlangsung');
    const done = allDaySchedules.filter((s) => s.status === 'Selesai');
    const cito = active.filter((s) => s.jenis === 'Cito');
    const totalSlotsUsed = active.reduce((acc, s) => acc + (Number(s.durasiJam) || 1), 0);
    const totalCapacitySlots = rooms.length * slotHours.length;
    const occupancy = Math.min(100, Math.round((totalSlotsUsed / totalCapacitySlots) * 100));

    return {
      total: active.length,
      ongoing: ongoing.length,
      done: done.length,
      cito: cito.length,
      totalSlotsUsed,
      totalCapacitySlots,
      occupancy,
    };
  }, [allDaySchedules, rooms.length, slotHours.length]);

  const shiftDate = (days) => {
    const [y, m, d] = selectedDate.split('-').map(Number);
    const dt = new Date(y, m - 1, d);
    dt.setDate(dt.getDate() + days);
    const nextStr = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(
      dt.getDate()
    ).padStart(2, '0')}`;
    onChangeDate(nextStr);
  };

  return (
    <div className="space-y-6">
      {/* Control Bar Tanggal & Aksi */}
      <div className="bg-white p-4 sm:p-5 rounded-2xl border border-ink-200 shadow-xs flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h2 className="text-xl font-bold text-ink-900">{formatDateIndo(selectedDate)}</h2>
            {selectedDate === getLocalTodayString(0) && (
              <span className="px-2.5 py-1 rounded-full text-xs font-bold uppercase tracking-wide bg-gold-100 text-gold-800 border border-gold-200">
                Hari ini
              </span>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Navigasi Tanggal */}
          <div className="flex items-center bg-ink-100 p-1 rounded-xl border border-ink-200">
            <button
              onClick={() => shiftDate(-1)}
              className="p-2 rounded-lg hover:bg-white text-ink-600 transition-colors cursor-pointer"
              title="Hari Sebelumnya"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => e.target.value && onChangeDate(e.target.value)}
              className="bg-transparent px-2 py-1 text-sm font-semibold text-ink-800 focus:outline-none cursor-pointer"
            />
            <button
              onClick={() => shiftDate(1)}
              className="p-2 rounded-lg hover:bg-white text-ink-600 transition-colors cursor-pointer"
              title="Hari Berikutnya"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <button
            onClick={() => onChangeDate(getLocalTodayString(0))}
            className="px-3.5 py-2.5 rounded-xl border border-ink-200 bg-white hover:bg-ink-50 text-sm sm:text-sm font-semibold text-ink-700 transition-colors cursor-pointer"
          >
            Hari Ini
          </button>
        </div>
      </div>

      {/* Kartu metrik harian — rumus pada PRD 4.8 */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
        <KartuMetrik
          label="Total tindakan aktif"
          nilai={stats.total}
          keterangan={`${stats.cito} di antaranya kasus Cito`}
          ikon={Calendar}
          warna="maroon"
        />
        <KartuMetrik
          label="Sedang berlangsung"
          nilai={stats.ongoing}
          keterangan="Kamar operasi sedang dipakai"
          ikon={PlayCircle}
          warna="green"
        />
        <KartuMetrik
          label="Tindakan selesai"
          nilai={stats.done}
          keterangan="Pasien menuju RR / ruangan"
          ikon={CheckCircle2}
          warna="ink"
        />
        <KartuMetrik
          label="Okupansi kamar"
          nilai={`${stats.occupancy}%`}
          keterangan={`${stats.totalSlotsUsed} dari ${stats.totalCapacitySlots} slot terpakai`}
          ikon={Activity}
          warna="gold"
        />
      </div>

      {/* Filter Cepat Status */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-sm font-semibold text-ink-500 mr-1">Filter Status:</span>
          {['ALL', 'Terjadwal', 'Berlangsung', 'Selesai', 'Dibatalkan'].map((st) => (
            <button
              key={st}
              onClick={() => setStatusFilter(st)}
              className={`px-3 py-1.5 rounded-full text-sm font-semibold transition-all cursor-pointer ${
                statusFilter === st
                  ? 'bg-ink-800 text-white shadow-xs'
                  : 'bg-white text-ink-600 border border-ink-200 hover:bg-ink-100'
              }`}
            >
              {st === 'ALL' ? 'Semua Status' : st}
            </button>
          ))}
        </div>
        <p className="text-sm text-ink-500">
          Menampilkan <strong>{daySchedules.length}</strong> jadwal pada tanggal terpilih
        </p>
      </div>

      {/* Papan jadwal per kamar operasi */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-5 items-start">
        {rooms.map((room) => {
          const roomSchedules = daySchedules.filter((s) => s.roomId === room.id);
          const aktif = roomSchedules.filter((s) => s.status !== 'Dibatalkan');
          const usedSlots = aktif.reduce((acc, s) => acc + (Number(s.durasiJam) || 1), 0);
          const ongoingItem = roomSchedules.find((s) => s.status === 'Berlangsung');
          const persen = Math.min(100, Math.round((usedSlots / slotHours.length) * 100));

          return (
            <div
              key={room.id}
              className={`bg-white rounded-2xl shadow-card overflow-hidden flex flex-col border ${room.accentBorder}`}
            >
              {/* Kepala kolom — latar putih dengan garis warna tipis sebagai
                  penanda kamar. Blok warna penuh sebelumnya terlalu ramai dan
                  membuat judulnya patah di layar sempit. */}
              <div className={`h-2 ${room.accentBg}`} />

              <div className={`px-4 pt-4 pb-3.5 border-b ${room.accentBorder} ${room.accentTint}`}>
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className={`text-lg font-extrabold leading-tight ${room.accentText}`}>
                      {room.shortName}
                    </h3>
                    <p className="text-sm text-ink-500 truncate mt-0.5">{room.specialty}</p>
                  </div>
                  <span
                    className={`shrink-0 px-2.5 py-1 rounded-lg text-sm font-bold border ${room.badgeClass}`}
                  >
                    {aktif.length}
                  </span>
                </div>

                {/* Pemakaian slot ditampilkan sebagai batang, bukan deretan angka */}
                <div className="mt-3.5">
                  <div className="flex items-center justify-between text-sm mb-1.5">
                    <span className="text-ink-500">
                      {usedSlots}/{slotHours.length} slot
                    </span>
                    {ongoingItem ? (
                      <span className="inline-flex items-center gap-1.5 font-semibold text-green-700">
                        <span className="w-1.5 h-1.5 rounded-full bg-green-600 animate-pulse" />
                        Berlangsung
                      </span>
                    ) : (
                      <span className="text-ink-400">Standby</span>
                    )}
                  </div>
                  <div className="h-2 rounded-full bg-white/70 overflow-hidden">
                    <div
                      className={`h-full rounded-full ${room.accentBg}`}
                      style={{ width: `${persen}%` }}
                    />
                  </div>
                </div>
              </div>

              {/* Kartu jadwal di kamar ini */}
              <div className={`p-3 space-y-2.5 flex-1 min-h-[260px] ${room.accentSoft}`}>
                {roomSchedules.length === 0 ? (
                  <div className="h-52 flex flex-col items-center justify-center text-center px-4 rounded-xl border border-dashed border-ink-200 bg-white">
                    <Calendar className="w-7 h-7 text-ink-300 mb-2.5" />
                    <p className="text-sm font-semibold text-ink-500">Belum ada jadwal</p>
                    <p className="text-sm text-ink-400 mt-1">Seluruh slot masih kosong</p>
                  </div>
                ) : (
                  roomSchedules.map((item) => {
                    const endJam = formatHour(getEndHour(item.jamMulai, item.durasiJam));
                    const berlangsung = item.status === 'Berlangsung';
                    const batal = item.status === 'Dibatalkan';

                    return (
                      <div
                        key={item.id}
                        className={`bg-white rounded-xl border p-3.5 shadow-card transition-shadow hover:shadow-lift ${
                          berlangsung
                            ? 'border-green-300 ring-1 ring-green-200'
                            : batal
                              ? 'border-ink-200 opacity-60'
                              : 'border-ink-200'
                        }`}
                      >
                        {/* Jam — satu baris, tidak boleh patah */}
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-baseline gap-1.5 whitespace-nowrap">
                            <span className="angka text-base font-bold text-ink-900">
                              {item.jamMulai}–{endJam}
                            </span>
                            <span className="text-sm text-ink-400">{item.durasiJam} jam</span>
                          </span>
                          {/* Hanya Cito yang diberi penanda; Elektif adalah keadaan
                              biasa sehingga tidak perlu label. */}
                          {item.jenis === 'Cito' && <JenisBadge jenis={item.jenis} />}
                        </div>

                        {/* Pasien & tindakan */}
                        <p className="mt-2.5 text-base font-bold text-ink-900 leading-snug">
                          {item.namaPasien}
                        </p>
                        <p className="angka text-sm text-ink-400">{item.noRM}</p>

                        <p className="mt-2 text-sm font-semibold text-maroon-700 leading-snug">
                          {item.tindakan}
                        </p>
                        <p className="text-sm text-ink-500 truncate mt-0.5">{item.dpjp}</p>

                        {/* Status & aksi */}
                        <div className="flex items-center justify-between gap-2 mt-3 pt-3 border-t border-ink-100">
                          <StatusBadge status={item.status} />

                          <div className="flex items-center gap-1.5 shrink-0">
                            {item.status === 'Terjadwal' && (
                              <button
                                type="button"
                                onClick={() => onUpdateStatus(item.id, 'Berlangsung')}
                                className="px-3 py-1.5 rounded-lg bg-green-700 hover:bg-green-800 text-white text-sm font-semibold transition-colors cursor-pointer"
                              >
                                Mulai
                              </button>
                            )}
                            {item.status === 'Berlangsung' && (
                              <button
                                type="button"
                                onClick={() => onUpdateStatus(item.id, 'Selesai')}
                                className="px-3 py-1.5 rounded-lg bg-ink-800 hover:bg-ink-900 text-white text-sm font-semibold transition-colors cursor-pointer"
                              >
                                Selesai
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => onSelectDetail(item)}
                              title="Lihat detail lengkap — termasuk unit asal, penjamin & petugas penginput"
                              className="p-2 rounded-lg border border-ink-200 hover:bg-ink-100 text-ink-500 transition-colors cursor-pointer"
                            >
                              <Eye className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Kartu metrik: label di atas, angka besar, keterangan singkat di bawah.
// ---------------------------------------------------------------------------
const WARNA_METRIK = {
  maroon: { kotak: 'bg-maroon-50 text-maroon-700', angka: 'text-ink-900' },
  green: { kotak: 'bg-green-50 text-green-700', angka: 'text-green-700' },
  gold: { kotak: 'bg-gold-50 text-gold-700', angka: 'text-ink-900' },
  ink: { kotak: 'bg-ink-100 text-ink-700', angka: 'text-ink-900' },
};

function KartuMetrik({ label, nilai, keterangan, ikon: Ikon, warna = 'ink' }) {
  const gaya = WARNA_METRIK[warna] || WARNA_METRIK.ink;

  return (
    <div className="kartu p-6">
      <div className="flex items-start justify-between gap-4">
        <p className="text-sm font-semibold text-ink-500 leading-snug">{label}</p>
        <div className={`p-2.5 rounded-xl shrink-0 ${gaya.kotak}`}>
          <Ikon className="w-5 h-5" />
        </div>
      </div>
      <p className={`angka mt-5 text-4xl font-extrabold ${gaya.angka}`}>{nilai}</p>
      <p className="mt-2 text-sm text-ink-400">{keterangan}</p>
    </div>
  );
}
