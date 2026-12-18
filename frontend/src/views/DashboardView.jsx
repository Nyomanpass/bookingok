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
      <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 shadow-xs flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-teal-50 text-teal-700 border border-teal-200">
              <span className="w-2 h-2 rounded-full bg-teal-500 animate-pulse" />
              Papan Jadwal Kamar Operasi
            </span>
            {selectedDate === getLocalTodayString(0) && (
              <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-amber-100 text-amber-800">
                HARI INI
              </span>
            )}
          </div>
          <h2 className="text-xl sm:text-2xl font-bold text-slate-900 mt-1.5">
            {formatDateIndo(selectedDate)}
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Navigasi Tanggal */}
          <div className="flex items-center bg-slate-100 p-1 rounded-xl border border-slate-200">
            <button
              onClick={() => shiftDate(-1)}
              className="p-2 rounded-lg hover:bg-white text-slate-600 transition-colors cursor-pointer"
              title="Hari Sebelumnya"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => e.target.value && onChangeDate(e.target.value)}
              className="bg-transparent px-2 py-1 text-sm font-semibold text-slate-800 focus:outline-none cursor-pointer"
            />
            <button
              onClick={() => shiftDate(1)}
              className="p-2 rounded-lg hover:bg-white text-slate-600 transition-colors cursor-pointer"
              title="Hari Berikutnya"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <button
            onClick={() => onChangeDate(getLocalTodayString(0))}
            className="px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs sm:text-sm font-semibold text-slate-700 transition-colors cursor-pointer"
          >
            Hari Ini
          </button>

          <button
            onClick={onOpenMonthCalendar}
            className="flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-teal-200 bg-teal-50 hover:bg-teal-100 text-teal-800 text-xs sm:text-sm font-semibold transition-colors cursor-pointer"
          >
            <CalendarDays className="w-4 h-4" />
            <span>Lihat Slot 1 Bulan</span>
          </button>

          <button
            onClick={onOpenBooking}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs sm:text-sm font-semibold shadow-sm transition-all cursor-pointer"
          >
            <PlusCircle className="w-4 h-4" />
            <span>+ Booking Operasi</span>
          </button>
        </div>
      </div>

      {/* KPI Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Total Tindakan Aktif
            </p>
            <div className="p-2 rounded-xl bg-teal-50 text-teal-600">
              <Calendar className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl sm:text-3xl font-bold text-slate-900">{stats.total}</span>
            <span className="text-xs text-slate-500">({stats.cito} Cito)</span>
          </div>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Sedang Berlangsung
            </p>
            <div className="p-2 rounded-xl bg-emerald-50 text-emerald-600">
              <PlayCircle className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl sm:text-3xl font-bold text-emerald-600">{stats.ongoing}</span>
            <span className="text-xs text-slate-500">kamar aktif operasi</span>
          </div>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Tindakan Selesai
            </p>
            <div className="p-2 rounded-xl bg-sky-50 text-sky-600">
              <CheckCircle2 className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl sm:text-3xl font-bold text-sky-600">{stats.done}</span>
            <span className="text-xs text-slate-500">pasien ke RR / ruangan</span>
          </div>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Slot Terpakai (1 Slot = 1 Jam)
            </p>
            <div className="p-2 rounded-xl bg-amber-50 text-amber-600">
              <Activity className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl sm:text-3xl font-bold text-slate-900">
              {stats.totalSlotsUsed}/{stats.totalCapacitySlots}
            </span>
            <span className="text-xs text-slate-500">slot ({stats.occupancy}%)</span>
          </div>
        </div>
      </div>

      {/* Filter Cepat Status */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-xs font-semibold text-slate-500 mr-1">Filter Status:</span>
          {['ALL', 'Terjadwal', 'Berlangsung', 'Selesai', 'Dibatalkan'].map((st) => (
            <button
              key={st}
              onClick={() => setStatusFilter(st)}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer ${
                statusFilter === st
                  ? 'bg-slate-800 text-white shadow-xs'
                  : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
              }`}
            >
              {st === 'ALL' ? 'Semua Status' : st}
            </button>
          ))}
        </div>
        <p className="text-xs text-slate-500">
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
              className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden flex flex-col"
            >
              {/* Header Kolom Kamar Operasi */}
              <div className={`${room.accentBg} text-white p-4`}>
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-base font-bold">{room.name}</h3>
                    <p className="text-xs text-white/85 mt-0.5">{room.specialty}</p>
                  </div>
                  <div className="text-right">
                    <span className="inline-block px-2.5 py-1 rounded-lg bg-white/20 text-xs font-bold">
                      {activeRoomCount} Pasien
                    </span>
                    <p className="text-[11px] text-white/90 mt-1">
                      {usedSlots}/{slotHours.length} Slot Terisi
                    </p>
                  </div>
                </div>

                <div className="mt-3 pt-2.5 border-t border-white/20 flex items-center justify-between text-xs">
                  {ongoingItem ? (
                    <span className="flex items-center gap-1.5 font-semibold text-amber-200">
                      <span className="w-2 h-2 rounded-full bg-amber-300 animate-ping" />
                      Aktif: {ongoingItem.namaPasien}
                    </span>
                  ) : (
                    <span className="text-white/80">Status Kamar: Siap / Standby</span>
                  )}
                </div>
              </div>

              {/* Daftar Kartu Jadwal di Kamar Ini */}
              <div className="p-3.5 space-y-3 bg-slate-50/70 min-h-[320px]">
                {roomSchedules.length === 0 ? (
                  <div className="h-64 flex flex-col items-center justify-center text-center p-4 border-2 border-dashed border-slate-200 rounded-xl bg-white">
                    <Calendar className="w-8 h-8 text-slate-300 mb-2" />
                    <p className="text-sm font-semibold text-slate-500">
                      Belum ada jadwal tindakan
                    </p>
                    <p className="text-xs text-slate-400 mt-1">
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
                            ? 'border-emerald-400 ring-2 ring-emerald-100'
                            : item.status === 'Dibatalkan'
                            ? 'border-slate-200 opacity-65'
                            : 'border-slate-200'
                        }`}
                      >
                        {/* Baris Jam & Jenis */}
                        <div className="flex items-center justify-between gap-2 mb-2">
                          <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800 bg-slate-100 px-2.5 py-1 rounded-lg">
                            <Clock className="w-3.5 h-3.5 text-teal-600" />
                            <span>
                              {item.jamMulai} – {endJam}
                            </span>
                            <span className="text-teal-700 font-semibold">
                              ({item.durasiJam} Slot / {item.durasiJam} Jam)
                            </span>
                          </div>
                          <JenisBadge jenis={item.jenis} />
                        </div>

                        {/* Identitas Pasien */}
                        <div className="mb-2">
                          <div className="flex items-baseline justify-between gap-2">
                            <h4 className="font-bold text-sm text-slate-900 leading-snug">
                              {item.namaPasien}
                            </h4>
                            <span className="text-[11px] font-mono font-semibold text-slate-500 shrink-0">
                              RM: {item.noRM}
                            </span>
                          </div>
                          <p className="text-xs font-medium text-teal-700 mt-0.5">
                            {item.tindakan}
                          </p>
                          {item.diagnosis && (
                            <p className="text-[11px] text-slate-500 line-clamp-1 mt-0.5">
                              Dx: {item.diagnosis}
                            </p>
                          )}
                        </div>

                        {/* Info Unit Asal, DPJP & Petugas Penginput */}
                        <div className="space-y-1 text-xs text-slate-600 border-t border-slate-100 pt-2 mb-3">
                          <div className="flex items-center gap-1.5">
                            <Building2 className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                            <span className="truncate">Unit Asal: {item.unitAsal}</span>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <Stethoscope className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                            <span className="truncate font-medium text-slate-700">
                              DPJP: {item.dpjp}
                            </span>
                          </div>
                          <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
                            <UserCheck className="w-3.5 h-3.5 text-teal-600 shrink-0" />
                            <span className="truncate">
                              Input: <strong>{item.inputBy || 'Petugas Unit'}</strong>
                            </span>
                          </div>
                        </div>

                        {/* Footer Kartu: Status & Aksi */}
                        <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100">
                          <StatusBadge status={item.status} />

                          <div className="flex items-center gap-1">
                            {item.status === 'Terjadwal' && (
                              <button
                                onClick={() => onUpdateStatus(item.id, 'Berlangsung')}
                                title="Mulai Operasi"
                                className="px-2 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-semibold transition-colors cursor-pointer"
                              >
                                Mulai
                              </button>
                            )}
                            {item.status === 'Berlangsung' && (
                              <button
                                onClick={() => onUpdateStatus(item.id, 'Selesai')}
                                title="Selesaikan Operasi"
                                className="px-2 py-1 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-[11px] font-semibold transition-colors cursor-pointer"
                              >
                                Selesai
                              </button>
                            )}
                            <button
                              onClick={() => onSelectDetail(item)}
                              title="Lihat Detail Lengkap"
                              className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 text-slate-600 transition-colors cursor-pointer"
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
