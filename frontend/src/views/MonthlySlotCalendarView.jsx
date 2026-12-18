// Kalender slot satu bulan penuh per kamar operasi.
import { useState, useMemo } from 'react';
import { ChevronLeft, ChevronRight, Grid } from 'lucide-react';
import { useReferensi } from '../lib/referensi.js';
import {
  getLocalTodayString,
  formatHour,
  getOccupiedSlotHours,
  formatDateIndo,
  getDaysInMonthList,
} from '../lib/waktu.js';

export default function MonthlySlotCalendarView({
  schedules,
  selectedMonth,
  onChangeMonth,
  onQuickBookSlot,
  onSelectDetail,
}) {
  const { rooms, slotHours } = useReferensi();
  const [selectedRoomId, setSelectedRoomId] = useState('OK-1');

  const daysInMonth = useMemo(() => getDaysInMonthList(selectedMonth), [selectedMonth]);

  const activeRoomObj = useMemo(
    () => rooms.find((r) => r.id === selectedRoomId) || rooms[0],
    [rooms, selectedRoomId]
  );

  // Peta indeks cepat: `${tanggal}_${hourInt}` -> schedule object
  const slotMap = useMemo(() => {
    const map = {};
    schedules.forEach((item) => {
      if (item.roomId !== selectedRoomId) return;
      if (item.status === 'Dibatalkan') return;
      if (!item.tanggal.startsWith(selectedMonth)) return;

      const occupiedHours = getOccupiedSlotHours(item);
      occupiedHours.forEach((h, idx) => {
        map[`${item.tanggal}_${h}`] = {
          schedule: item,
          isStart: idx === 0,
          slotIndex: idx + 1,
          totalSlots: occupiedHours.length,
        };
      });
    });
    return map;
  }, [schedules, selectedRoomId, selectedMonth]);

  // Statistik ringkas 1 bulan untuk kamar terpilih
  const monthSummary = useMemo(() => {
    const totalPossibleSlots = daysInMonth.length * slotHours.length;
    const filledSlots = Object.keys(slotMap).length;
    const emptySlots = Math.max(0, totalPossibleSlots - filledSlots);
    const utilizationPct =
      totalPossibleSlots > 0 ? Math.round((filledSlots / totalPossibleSlots) * 100) : 0;

    return {
      totalPossibleSlots,
      filledSlots,
      emptySlots,
      utilizationPct,
    };
  }, [daysInMonth, slotMap, slotHours.length]);

  const shiftMonth = (delta) => {
    const [y, m] = selectedMonth.split('-').map(Number);
    const dt = new Date(y, m - 1 + delta, 1);
    const nextStr = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`;
    onChangeMonth(nextStr);
  };

  const monthTitleIndo = useMemo(() => {
    const [y, m] = selectedMonth.split('-').map(Number);
    return new Date(y, m - 1, 1).toLocaleDateString('id-ID', {
      month: 'long',
      year: 'numeric',
    });
  }, [selectedMonth]);

  const todayStr = getLocalTodayString(0);

  return (
    <div className="space-y-5">
      {/* Header Kontrol Kalender 1 Bulan */}
      <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-teal-50 text-teal-800 border border-teal-200">
              <Grid className="w-3.5 h-3.5" />
              Matriks Ketersediaan Slot 1 Bulan
            </span>
            <span className="text-xs font-semibold text-slate-500">
              1 Slot = 1 Jam Operasional (07:00 – 22:00)
            </span>
          </div>
          <h2 className="text-xl sm:text-2xl font-bold text-slate-900 mt-1.5 capitalize">
            Jadwal Slot {activeRoomObj.name} — {monthTitleIndo}
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Pilihan Kamar Operasi */}
          <div className="flex items-center bg-slate-100 p-1 rounded-xl border border-slate-200">
            {rooms.map((room) => (
              <button
                key={room.id}
                onClick={() => setSelectedRoomId(room.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  selectedRoomId === room.id
                    ? `${room.accentBg} text-white shadow-xs`
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {room.shortName}
              </button>
            ))}
          </div>

          {/* Navigasi Bulan */}
          <div className="flex items-center bg-slate-100 p-1 rounded-xl border border-slate-200">
            <button
              onClick={() => shiftMonth(-1)}
              className="p-2 rounded-lg hover:bg-white text-slate-600 cursor-pointer"
              title="Bulan Sebelumnya"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <input
              type="month"
              value={selectedMonth}
              onChange={(e) => e.target.value && onChangeMonth(e.target.value)}
              className="bg-transparent px-2 py-1 text-xs sm:text-sm font-bold text-slate-800 focus:outline-none cursor-pointer"
            />
            <button
              onClick={() => shiftMonth(1)}
              className="p-2 rounded-lg hover:bg-white text-slate-600 cursor-pointer"
              title="Bulan Berikutnya"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Ringkasan Kapasitas Slot Bulan Ini & Legenda */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs">
          <p className="text-xs font-semibold text-slate-500">Total Kapasitas Slot ({activeRoomObj.shortName})</p>
          <p className="text-2xl font-bold text-slate-900 mt-1">
            {monthSummary.totalPossibleSlots} <span className="text-xs font-normal text-slate-500">slot/bulan</span>
          </p>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs">
          <p className="text-xs font-semibold text-slate-500">Slot Sudah Terisi</p>
          <p className="text-2xl font-bold text-rose-600 mt-1">
            {monthSummary.filledSlots} <span className="text-xs font-normal text-slate-500">slot ({monthSummary.utilizationPct}%)</span>
          </p>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs">
          <p className="text-xs font-semibold text-slate-500">Slot Masih Kosong</p>
          <p className="text-2xl font-bold text-emerald-600 mt-1">
            {monthSummary.emptySlots} <span className="text-xs font-normal text-slate-500">slot tersedia</span>
          </p>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs flex flex-col justify-center gap-2">
          <p className="text-xs font-bold text-slate-700">Keterangan Warna Slot:</p>
          <div className="flex flex-wrap items-center gap-3 text-xs">
            <span className="inline-flex items-center gap-1.5 font-medium text-emerald-700">
              <span className="w-3.5 h-3.5 rounded bg-emerald-100 border border-emerald-400 inline-block" />
              Kosong (Klik untuk Booking)
            </span>
            <span className="inline-flex items-center gap-1.5 font-medium text-rose-700">
              <span className="w-3.5 h-3.5 rounded bg-rose-600 inline-block" />
              Terisi (Klik lihat detail)
            </span>
          </div>
        </div>
      </div>

      {/* Tabel Matriks Tanggal (1-31) x Jam Slot (07:00 - 21:00) */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="overflow-x-auto max-h-[680px]">
          <table className="w-full text-xs border-collapse">
            <thead className="bg-slate-900 text-white sticky top-0 z-20">
              <tr>
                <th className="py-3 px-3 text-left font-bold sticky left-0 z-30 bg-slate-900 min-w-[130px] border-r border-slate-700">
                  Tanggal
                </th>
                {slotHours.map((h) => (
                  <th
                    key={h}
                    className="py-2.5 px-1.5 text-center font-semibold min-w-[76px] border-r border-slate-800"
                  >
                    <div>{formatHour(h)}</div>
                    <div className="text-[10px] font-normal text-slate-400">s/d {formatHour(h + 1)}</div>
                  </th>
                ))}
                <th className="py-2.5 px-3 text-center font-bold bg-slate-800 min-w-[86px]">
                  Sisa Slot
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {daysInMonth.map((day) => {
                let rowEmptyCount = 0;
                slotHours.forEach((h) => {
                  if (!slotMap[`${day.dateStr}_${h}`]) rowEmptyCount++;
                });
                const isToday = day.dateStr === todayStr;

                return (
                  <tr
                    key={day.dateStr}
                    className={`${
                      isToday
                        ? 'bg-amber-50/60'
                        : day.isWeekend
                        ? 'bg-slate-50/80'
                        : 'bg-white'
                    }`}
                  >
                    {/* Kolom Tanggal Sticky */}
                    <td
                      className={`py-2 px-3 font-semibold sticky left-0 z-10 border-r border-slate-200 whitespace-nowrap ${
                        isToday
                          ? 'bg-amber-100 text-amber-950'
                          : day.isWeekend
                          ? 'bg-slate-100 text-slate-600'
                          : 'bg-white text-slate-800'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span>
                          {String(day.dayNum).padStart(2, '0')} ({day.dayName})
                        </span>
                        {isToday && (
                          <span className="px-1.5 py-0.5 rounded bg-amber-600 text-white text-[9px] font-bold">
                            HARI INI
                          </span>
                        )}
                      </div>
                    </td>

                    {/* 15 Kolom Slot Jam */}
                    {slotHours.map((h) => {
                      const entry = slotMap[`${day.dateStr}_${h}`];

                      if (entry) {
                        const sch = entry.schedule;
                        const isCito = sch.jenis === 'Cito';
                        return (
                          <td
                            key={h}
                            className="p-1 border-r border-slate-200 align-middle"
                          >
                            <button
                              type="button"
                              onClick={() => onSelectDetail(sch)}
                              title={`TERISI (${sch.jamMulai}, ${sch.durasiJam} jam)\nPasien: ${sch.namaPasien}\nTindakan: ${sch.tindakan}\nDPJP: ${sch.dpjp}\nInput oleh: ${sch.inputBy} (${sch.inputEmail || sch.inputUnit})`}
                              className={`w-full h-9 px-1.5 rounded-lg text-left transition-all cursor-pointer flex flex-col justify-center overflow-hidden ${
                                isCito
                                  ? 'bg-rose-600 hover:bg-rose-700 text-white'
                                  : 'bg-teal-700 hover:bg-teal-800 text-white'
                              }`}
                            >
                              <span className="text-[10px] font-bold truncate leading-tight">
                                {entry.isStart ? sch.namaPasien : `↳ ${sch.namaPasien}`}
                              </span>
                              <span className="text-[9px] text-white/85 truncate leading-tight">
                                {entry.isStart
                                  ? `${sch.durasiJam}j • ${sch.dpjp.replace(/^dr\.\s*/i, '')}`
                                  : `Slot ${entry.slotIndex}/${entry.totalSlots}`}
                              </span>
                            </button>
                          </td>
                        );
                      }

                      return (
                        <td
                          key={h}
                          className="p-1 border-r border-slate-200 align-middle"
                        >
                          <button
                            type="button"
                            onClick={() => onQuickBookSlot(day.dateStr, selectedRoomId, h)}
                            title={`SLOT KOSONG: ${formatDateIndo(day.dateStr)} pukul ${formatHour(
                              h
                            )} di ${activeRoomObj.name}. Klik untuk booking!`}
                            className="w-full h-9 rounded-lg border border-emerald-200 bg-emerald-50/70 hover:bg-emerald-500 hover:text-white hover:border-emerald-600 text-emerald-700 font-semibold text-[10px] transition-all cursor-pointer flex items-center justify-center"
                          >
                            Kosong
                          </button>
                        </td>
                      );
                    })}

                    {/* Kolom Sisa Slot Hari Itu */}
                    <td className="py-2 px-2 text-center font-bold bg-slate-50">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[11px] ${
                          rowEmptyCount === 0
                            ? 'bg-rose-100 text-rose-700'
                            : rowEmptyCount <= 4
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-emerald-100 text-emerald-700'
                        }`}
                      >
                        {rowEmptyCount}/{slotHours.length}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
