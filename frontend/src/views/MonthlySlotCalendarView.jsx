// Kalender slot satu bulan penuh per kamar operasi.
import { useState, useMemo, useEffect, useRef } from 'react';
import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react';
import { useReferensi } from '../lib/referensi.js';
import { useGeserMendatar } from '../lib/geser.js';
import BilahGeser from '../components/BilahGeser.jsx';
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
  const geser = useGeserMendatar();
  const headerScroll = useRef(null);
  const stickyHeader = useRef(null);

  useEffect(() => {
    const body = geser.ref.current;
    const header = headerScroll.current;
    const topbar = document.getElementById('app-topbar');
    if (!body || !header || !topbar) return undefined;
    const syncHeader = () => { header.scrollLeft = body.scrollLeft; };
    const syncBody = () => { body.scrollLeft = header.scrollLeft; };
    const ukurHeader = () => {
      if (stickyHeader.current) stickyHeader.current.style.top = `${topbar.offsetHeight}px`;
    };
    const observer = new ResizeObserver(ukurHeader);
    observer.observe(topbar);
    ukurHeader();
    syncHeader();
    body.addEventListener('scroll', syncHeader, { passive: true });
    header.addEventListener('scroll', syncBody, { passive: true });
    return () => {
      observer.disconnect();
      body.removeEventListener('scroll', syncHeader);
      header.removeEventListener('scroll', syncBody);
    };
  }, [geser.ref, rooms.length]);
  const [roomChoice, setSelectedRoomId] = useState(rooms[0]?.id || '');
  const selectedRoomId = rooms.some(r => r.id === roomChoice) ? roomChoice : rooms[0]?.id || '';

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

  if (!activeRoomObj) return <p className="kartu p-6 text-ink-500">Belum ada kamar operasi aktif. Hubungi admin untuk menambah atau mengaktifkan kamar.</p>;

  return (
    <div className="space-y-5">
      {/* Header Kontrol Kalender 1 Bulan */}
      <div className="bg-white p-5 rounded-2xl border border-ink-200 shadow-xs flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          {/* Pil "Matriks Ketersediaan Slot" dihapus — mengulang judul halaman.
              Judul di sini cukup menyebut kamar & bulan yang sedang dilihat. */}
          <h2 className="text-xl font-bold text-ink-900 capitalize">
            {activeRoomObj.shortName} — {monthTitleIndo}
          </h2>
          <p className="text-sm text-ink-500 mt-1">
            1 slot = 1 jam · {activeRoomObj.specialty}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Pilihan Kamar Operasi */}
          <div className="flex items-center bg-ink-100 p-1 rounded-xl border border-ink-200">
            {rooms.map((room) => (
              <button
                key={room.id}
                onClick={() => setSelectedRoomId(room.id)}
                title={`${room.name} — ${room.specialty}`}
                className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm font-bold
                  transition-all cursor-pointer ${
                    selectedRoomId === room.id
                      ? `${room.accentHeader} text-white shadow-card`
                      : 'text-ink-600 hover:text-ink-900 hover:bg-white'
                  }`}
              >
                {/* Titik warna tetap tampil walau kamar belum dipilih, supaya
                    terlihat kamar mana berwarna apa — sama seperti di dashboard. */}
                <span
                  className={`w-2 h-2 rounded-full shrink-0 ${
                    selectedRoomId === room.id ? 'bg-white' : room.accentDot
                  }`}
                />
                {room.shortName}
              </button>
            ))}
          </div>

          {/* Navigasi Bulan */}
          <div className="flex items-center bg-ink-100 p-1 rounded-xl border border-ink-200">
            <button
              onClick={() => shiftMonth(-1)}
              className="p-2 rounded-lg hover:bg-white text-ink-600 cursor-pointer"
              title="Bulan Sebelumnya"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <input
              type="month"
              value={selectedMonth}
              onChange={(e) => e.target.value && onChangeMonth(e.target.value)}
              className="bg-transparent px-2 py-1 text-sm sm:text-sm font-bold text-ink-800 focus:outline-none cursor-pointer"
            />
            <button
              onClick={() => shiftMonth(1)}
              className="p-2 rounded-lg hover:bg-white text-ink-600 cursor-pointer"
              title="Bulan Berikutnya"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Ringkasan Kapasitas Slot Bulan Ini & Legenda */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="bg-white p-4 rounded-2xl border border-ink-200 shadow-xs">
          <p className="text-sm font-semibold text-ink-500">Total Kapasitas Slot ({activeRoomObj.shortName})</p>
          <p className="text-2xl font-bold text-ink-900 mt-1">
            {monthSummary.totalPossibleSlots} <span className="text-sm font-normal text-ink-500">slot/bulan</span>
          </p>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-ink-200 shadow-xs">
          <p className="text-sm font-semibold text-ink-500">Slot Sudah Terisi</p>
          <p className="text-2xl font-bold text-maroon-600 mt-1">
            {monthSummary.filledSlots} <span className="text-sm font-normal text-ink-500">slot ({monthSummary.utilizationPct}%)</span>
          </p>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-ink-200 shadow-xs">
          <p className="text-sm font-semibold text-ink-500">Slot Masih Kosong</p>
          <p className="text-2xl font-bold text-green-600 mt-1">
            {monthSummary.emptySlots} <span className="text-sm font-normal text-ink-500">slot tersedia</span>
          </p>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-ink-200 shadow-xs flex flex-col justify-center gap-2">
          <p className="text-sm font-bold text-ink-700">Keterangan Warna Slot:</p>
          <div className="flex flex-wrap items-center gap-3 text-sm">
            <span className="inline-flex items-center gap-1.5 font-medium text-green-700">
              <span className="w-3.5 h-3.5 rounded bg-green-100 border border-green-400 inline-block" />
              Kosong (Klik untuk Booking)
            </span>
            <span className="inline-flex items-center gap-1.5 font-medium text-maroon-700">
              <span className="w-3.5 h-3.5 rounded bg-maroon-600 inline-block" />
              Terisi (Klik lihat detail)
            </span>
          </div>
        </div>
      </div>

      {/* Tabel Matriks Tanggal (1-31) x Jam Slot (07:00 - 21:00) */}
      <div className="relative isolate bg-white rounded-2xl border border-ink-200 shadow-xs">
        {/* Bayangan tepi — penanda masih ada kolom di arah itu */}
        {geser.adaKiri && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 left-[190px] w-8 z-10
              bg-gradient-to-r from-ink-900/12 to-transparent"
          />
        )}
        {geser.adaKanan && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 right-0 w-10 z-10
              bg-gradient-to-l from-ink-900/12 to-transparent"
          />
        )}

        <div ref={stickyHeader} className="sticky top-0 z-20 rounded-t-2xl shadow-sm print:static">
          <div ref={headerScroll} className="overflow-x-auto rounded-t-2xl geser-mendatar">
          <table className="w-full min-w-[2820px] text-base border-separate border-spacing-0 table-fixed">
            <colgroup><col style={{ width: 190 }} />{slotHours.map(h => <col key={h} />)}<col style={{ width: 100 }} /></colgroup>
            <thead className={`${activeRoomObj.accentHeader} text-white`}>
              <tr>
                <th scope="col" className={`py-3 px-4 text-left text-base font-semibold sticky top-0 left-0 z-30 w-[190px] border-r border-b border-white/20 ${activeRoomObj.accentHeader}`}>
                  <span className="flex items-center gap-2"><CalendarDays className="w-4 h-4" aria-hidden="true" /> Tanggal</span>
                  <span className="mt-1 block text-xs font-normal text-white/80 capitalize">{monthTitleIndo}</span>
                </th>
                {slotHours.map((h) => (
                  <th
                    key={h}
                    scope="col"
                    className={`sticky top-0 z-20 py-3 px-2 text-center text-base font-semibold border-r border-b border-white/15 ${activeRoomObj.accentHeader}`}
                  >
                    <div>{formatHour(h)}</div>
                    <div className="text-xs font-normal text-white/70">s/d {formatHour(h + 1)}</div>
                  </th>
                ))}
                <th scope="col" className={`sticky top-0 z-20 py-3 px-3 text-center text-base font-semibold w-[100px] border-b border-white/15 ${activeRoomObj.accentHeader}`}>
                  Sisa Slot
                </th>
              </tr>
            </thead>
          </table>
          </div>
        </div>
        <div
          {...geser.sifatWadah}
          id="matriks-slot"
          role="region"
          aria-label={`Kalender slot ${activeRoomObj.shortName}, ${monthTitleIndo}`}
          tabIndex={0}
          className={`overflow-x-auto select-none geser-mendatar print:overflow-visible ${geser.menggeser ? 'cursor-grabbing' : 'cursor-grab'}`}
        >
          <table className="w-full min-w-[2820px] text-base border-separate border-spacing-0 table-fixed">
            <colgroup><col style={{ width: 190 }} />{slotHours.map(h => <col key={h} />)}<col style={{ width: 100 }} /></colgroup>
            <thead className="sr-only">
              <tr><th scope="col">Tanggal</th>{slotHours.map(h => <th scope="col" key={h}>{formatHour(h)} s/d {formatHour(h + 1)}</th>)}<th scope="col">Sisa Slot</th></tr>
            </thead>
            <tbody className="text-base [&_td]:border-b [&_td]:border-ink-200">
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
                        ? 'bg-gold-50/60'
                        : day.isWeekend
                        ? 'bg-ink-50/80'
                        : 'bg-white'
                    }`}
                  >
                    {/* Kolom Tanggal Sticky */}
                    <th
                      scope="row"
                      aria-current={isToday ? 'date' : undefined}
                      title={formatDateIndo(day.dateStr)}
                      className={`py-2 px-3 text-left font-semibold sticky left-0 z-10 border-r border-b border-ink-200 whitespace-nowrap ${
                        isToday
                          ? 'bg-gold-100 text-gold-950'
                          : day.isWeekend
                          ? 'bg-ink-100 text-ink-600'
                          : 'bg-white text-ink-800'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-sm font-semibold tabular-nums ${isToday ? 'bg-gold-600 text-white' : 'bg-ink-50 border border-ink-200 text-ink-800'}`}>
                          {String(day.dayNum).padStart(2, '0')}
                        </span>
                        <div className="flex flex-col items-start gap-0.5">
                          <span className="text-sm">{day.dayName}</span>
                          {isToday && <span className="text-[10px] font-bold tracking-wide text-gold-900">HARI INI</span>}
                        </div>
                      </div>
                    </th>

                    {/* 15 Kolom Slot Jam */}
                    {slotHours.map((h) => {
                      const entry = slotMap[`${day.dateStr}_${h}`];

                      if (entry) {
                        const sch = entry.schedule;
                        const isCito = sch.jenis === 'Cito';
                        return (
                          <td
                            key={h}
                            className="p-1 border-r border-ink-200 align-middle"
                          >
                            <button
                              type="button"
                              onClick={() => onSelectDetail(sch)}
                              title={`TERISI (${sch.jamMulai}, ${sch.durasiJam} jam)\nPasien: ${sch.namaPasien}\nTindakan: ${sch.tindakan}\nDPJP: ${sch.dpjp}\nInput oleh: ${sch.inputBy} (${sch.inputEmail || sch.inputUnit})`}
                              className={`w-full h-12 px-2.5 rounded-lg text-left transition-all cursor-pointer flex flex-col justify-center gap-0.5 overflow-hidden ${
                                isCito
                                  ? 'bg-maroon-600 hover:bg-maroon-700 text-white'
                                  : 'bg-maroon-700 hover:bg-maroon-800 text-white'
                              }`}
                            >
                              <span className="text-base font-bold truncate leading-tight">
                                {entry.isStart ? sch.namaPasien : `↳ ${sch.namaPasien}`}
                              </span>
                              <span className="text-sm text-white/80 truncate leading-tight">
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
                          className="p-1 border-r border-ink-200 align-middle"
                        >
                          <button
                            type="button"
                            onClick={() => onQuickBookSlot(day.dateStr, selectedRoomId, h)}
                            title={`SLOT KOSONG: ${formatDateIndo(day.dateStr)} pukul ${formatHour(
                              h
                            )} di ${activeRoomObj.name}. Klik untuk booking!`}
                            className="w-full h-12 rounded-lg border border-green-200 bg-green-50/70 hover:bg-green-500 hover:text-white hover:border-green-600 text-green-700 font-semibold text-base transition-all cursor-pointer flex items-center justify-center"
                          >
                            Kosong
                          </button>
                        </td>
                      );
                    })}

                    {/* Kolom Sisa Slot Hari Itu */}
                    <td className="py-2 px-2 text-center font-bold bg-ink-50">
                      <span
                        className={`px-2 py-0.5 rounded-full text-sm ${
                          rowEmptyCount === 0
                            ? 'bg-maroon-100 text-maroon-700'
                            : rowEmptyCount <= 4
                            ? 'bg-gold-100 text-gold-800'
                            : 'bg-green-100 text-green-700'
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

        <BilahGeser
          ukuran={geser.ukuran}
          geserKe={geser.geserKe}
          geserSejauh={geser.geserSejauh}
          adaKiri={geser.adaKiri}
          adaKanan={geser.adaKanan}
        />
      </div>
    </div>
  );
}
