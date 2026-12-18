// Dashboard harian seluruh kamar operasi beserta metrik okupansi (PRD 4.8).
import { useState, useMemo } from 'react';
import {
  Calendar,
  Clock,
  PlusCircle,
  Activity,
  CheckCircle2,
  PlayCircle,
  Stethoscope,
  Building2,
  ChevronLeft,
  ChevronRight,
  Eye,
  UserCheck,
  CalendarDays,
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
  onOpenBooking,
  onOpenMonthCalendar,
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
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-sm font-semibold bg-maroon-50 text-maroon-700 border border-maroon-200">
              <span className="w-2 h-2 rounded-full bg-maroon-500 animate-pulse" />
              Papan Jadwal Kamar Operasi
            </span>
            {selectedDate === getLocalTodayString(0) && (
              <span className="px-2.5 py-1 rounded-full text-sm font-bold bg-gold-100 text-gold-800">
                HARI INI
              </span>
            )}
          </div>
          <h2 className="text-xl sm:text-2xl font-bold text-ink-900 mt-1.5">
            {formatDateIndo(selectedDate)}
          </h2>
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

          <button
            onClick={onOpenMonthCalendar}
            className="flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-maroon-200 bg-maroon-50 hover:bg-maroon-100 text-maroon-800 text-sm sm:text-sm font-semibold transition-colors cursor-pointer"
          >
            <CalendarDays className="w-4 h-4" />
            <span>Lihat Slot 1 Bulan</span>
          </button>

          <button
            onClick={onOpenBooking}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-maroon-600 hover:bg-maroon-700 text-white text-sm sm:text-sm font-semibold shadow-sm transition-all cursor-pointer"
          >
            <PlusCircle className="w-4 h-4" />
            <span>+ Booking Operasi</span>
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

      {/* Grid 4 Kamar Operasi (OK 1 - OK 4) */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-5 items-start">
        {rooms.map((room) => {
          const roomSchedules = daySchedules.filter((s) => s.roomId === room.id);
          const activeRoomCount = roomSchedules.filter((s) => s.status !== 'Dibatalkan').length;
          const usedSlots = roomSchedules
            .filter((s) => s.status !== 'Dibatalkan')
            .reduce((acc, s) => acc + (Number(s.durasiJam) || 1), 0);
          const ongoingItem = roomSchedules.find((s) => s.status === 'Berlangsung');

          return (
            <div
              key={room.id}
              className="bg-white rounded-2xl border border-ink-200 shadow-xs overflow-hidden flex flex-col"
            >
              {/* Header Kolom Kamar Operasi */}
              <div className={`${room.accentBg} text-white p-4`}>
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-base font-bold">{room.name}</h3>
                    <p className="text-sm text-white/85 mt-0.5">{room.specialty}</p>
                  </div>
                  <div className="text-right">
                    <span className="inline-block px-2.5 py-1 rounded-lg bg-white/20 text-sm font-bold">
                      {activeRoomCount} Pasien
                    </span>
                    <p className="text-sm text-white/90 mt-1">
                      {usedSlots}/{slotHours.length} Slot Terisi
                    </p>
                  </div>
                </div>

                <div className="mt-3 pt-2.5 border-t border-white/20 flex items-center justify-between text-sm">
                  {ongoingItem ? (
                    <span className="flex items-center gap-1.5 font-semibold text-gold-200">
                      <span className="w-2 h-2 rounded-full bg-gold-300 animate-ping" />
                      Aktif: {ongoingItem.namaPasien}
                    </span>
                  ) : (
                    <span className="text-white/80">Status Kamar: Siap / Standby</span>
                  )}
                </div>
              </div>

              {/* Daftar Kartu Jadwal di Kamar Ini */}
              <div className="p-3.5 space-y-3 bg-ink-50/70 min-h-[320px]">
                {roomSchedules.length === 0 ? (
                  <div className="h-64 flex flex-col items-center justify-center text-center p-4 border-2 border-dashed border-ink-200 rounded-xl bg-white">
                    <Calendar className="w-8 h-8 text-ink-300 mb-2" />
                    <p className="text-sm font-semibold text-ink-500">
                      Belum ada jadwal tindakan
                    </p>
                    <p className="text-sm text-ink-400 mt-1">
                      Seluruh {slotHours.length} slot (07:00–22:00) masih kosong.
                    </p>
                  </div>
                ) : (
                  roomSchedules.map((item) => {
                    const endJam = formatHour(getEndHour(item.jamMulai, item.durasiJam));
                    return (
                      <div
                        key={item.id}
                        className={`bg-white rounded-xl border p-3.5 shadow-2xs transition-all hover:shadow-md ${
                          item.status === 'Berlangsung'
                            ? 'border-green-400 ring-2 ring-green-100'
                            : item.status === 'Dibatalkan'
                            ? 'border-ink-200 opacity-65'
                            : 'border-ink-200'
                        }`}
                      >
                        {/* Baris Jam & Jenis */}
                        <div className="flex items-center justify-between gap-2 mb-2">
                          <div className="flex items-center gap-1.5 text-sm font-bold text-ink-800 bg-ink-100 px-2.5 py-1 rounded-lg">
                            <Clock className="w-3.5 h-3.5 text-maroon-600" />
                            <span>
                              {item.jamMulai} – {endJam}
                            </span>
                            <span className="text-maroon-700 font-semibold">
                              ({item.durasiJam} Slot / {item.durasiJam} Jam)
                            </span>
                          </div>
                          <JenisBadge jenis={item.jenis} />
                        </div>

                        {/* Identitas Pasien */}
                        <div className="mb-2">
                          <div className="flex items-baseline justify-between gap-2">
                            <h4 className="font-bold text-sm text-ink-900 leading-snug">
                              {item.namaPasien}
                            </h4>
                            <span className="text-sm font-mono font-semibold text-ink-500 shrink-0">
                              RM: {item.noRM}
                            </span>
                          </div>
                          <p className="text-sm font-medium text-maroon-700 mt-0.5">
                            {item.tindakan}
                          </p>
                          {item.diagnosis && (
                            <p className="text-sm text-ink-500 line-clamp-1 mt-0.5">
                              Dx: {item.diagnosis}
                            </p>
                          )}
                        </div>

                        {/* Info Unit Asal, DPJP & Petugas Penginput */}
                        <div className="space-y-1 text-sm text-ink-600 border-t border-ink-100 pt-2 mb-3">
                          <div className="flex items-center gap-1.5">
                            <Building2 className="w-3.5 h-3.5 text-ink-400 shrink-0" />
                            <span className="truncate">Unit Asal: {item.unitAsal}</span>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <Stethoscope className="w-3.5 h-3.5 text-ink-400 shrink-0" />
                            <span className="truncate font-medium text-ink-700">
                              DPJP: {item.dpjp}
                            </span>
                          </div>
                          <div className="flex items-center gap-1.5 text-sm text-ink-500">
                            <UserCheck className="w-3.5 h-3.5 text-maroon-600 shrink-0" />
                            <span className="truncate">
                              Input: <strong>{item.inputBy || 'Petugas Unit'}</strong>
                            </span>
                          </div>
                        </div>

                        {/* Footer Kartu: Status & Aksi */}
                        <div className="flex items-center justify-between gap-2 pt-2 border-t border-ink-100">
                          <StatusBadge status={item.status} />

                          <div className="flex items-center gap-1">
                            {item.status === 'Terjadwal' && (
                              <button
                                onClick={() => onUpdateStatus(item.id, 'Berlangsung')}
                                title="Mulai Operasi"
                                className="px-2 py-1 rounded-lg bg-green-600 hover:bg-green-700 text-white text-sm font-semibold transition-colors cursor-pointer"
                              >
                                Mulai
                              </button>
                            )}
                            {item.status === 'Berlangsung' && (
                              <button
                                onClick={() => onUpdateStatus(item.id, 'Selesai')}
                                title="Selesaikan Operasi"
                                className="px-2 py-1 rounded-lg bg-gold-600 hover:bg-gold-700 text-white text-sm font-semibold transition-colors cursor-pointer"
                              >
                                Selesai
                              </button>
                            )}
                            <button
                              onClick={() => onSelectDetail(item)}
                              title="Lihat Detail Lengkap"
                              className="p-1.5 rounded-lg border border-ink-200 hover:bg-ink-100 text-ink-600 transition-colors cursor-pointer"
                            >
                              <Eye className="w-3.5 h-3.5" />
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
