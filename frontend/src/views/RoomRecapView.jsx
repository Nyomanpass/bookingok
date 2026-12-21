// Rekapitulasi jadwal per kamar operasi.
import { useState, useMemo } from 'react';
import { Eye, Filter, RotateCcw, CheckCircle2 } from 'lucide-react';
import { useReferensi } from '../lib/referensi.js';
import { getLocalTodayString, formatHour, getEndHour } from '../lib/waktu.js';
import StatusBadge from '../components/StatusBadge.jsx';
import BilahGeser from '../components/BilahGeser.jsx';
import { useGeserMendatar } from '../lib/geser.js';
import JenisBadge from '../components/JenisBadge.jsx';

export default function RoomRecapView({ schedules, onSelectDetail }) {
  const { allRooms: rooms } = useReferensi();
  const geser = useGeserMendatar();
  const [selectedRoomId, setSelectedRoomId] = useState(rooms[0]?.id || '');
  const [dateFrom, setDateFrom] = useState(getLocalTodayString(-7));
  const [dateTo, setDateTo] = useState(getLocalTodayString(7));

  const roomStats = useMemo(() => {
    return rooms.map((room) => {
      const items = schedules.filter(
        (s) =>
          s.roomId === room.id &&
          (!dateFrom || s.tanggal >= dateFrom) &&
          (!dateTo || s.tanggal <= dateTo)
      );
      const activeItems = items.filter((s) => s.status !== 'Dibatalkan');
      const totalSlotsUsed = activeItems.reduce(
        (acc, cur) => acc + (Number(cur.durasiJam) || 1),
        0
      );
      const elektifCount = activeItems.filter((s) => s.jenis === 'Elektif').length;
      const citoCount = activeItems.filter((s) => s.jenis === 'Cito').length;
      const selesaiCount = items.filter((s) => s.status === 'Selesai').length;
      const batalCount = items.filter((s) => s.status === 'Dibatalkan').length;

      return {
        ...room,
        items,
        totalCount: activeItems.length,
        totalSlotsUsed,
        elektifCount,
        citoCount,
        selesaiCount,
        batalCount,
      };
    });
  }, [rooms, schedules, dateFrom, dateTo]);

  const activeRoomDetail = useMemo(
    () => roomStats.find((r) => r.id === selectedRoomId) || roomStats[0],
    [roomStats, selectedRoomId]
  );

  if (!activeRoomDetail) return <p className="kartu p-6 text-ink-500">Belum ada kamar operasi. Tambahkan melalui Pengaturan.</p>;

  return (
    <div className="min-w-0 space-y-5">
      {/* Penyaring periode dan kamar */}
      <div className="kartu p-4 sm:p-5 space-y-5 print:hidden">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="rounded-xl bg-maroon-50 p-2.5 text-maroon-700"><Filter className="h-5 w-5" /></span>
            <h2 className="text-base font-bold text-ink-900">Penyaring</h2>
          </div>
          <button type="button" onClick={() => {
            setDateFrom(getLocalTodayString(-7));
            setDateTo(getLocalTodayString(7));
            setSelectedRoomId(rooms[0]?.id || '');
            geser.geserKe(0);
          }} className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-ink-200 px-4 text-sm font-semibold text-ink-600 hover:bg-ink-50/80 transition-colors">
            <RotateCcw className="h-4 w-4" /> Reset
          </button>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4 border-t border-ink-100 pt-5">
          <div className="min-w-0">
            <label htmlFor="rekap-kamar-from" className="block text-sm font-semibold text-ink-600 mb-2">Dari Tanggal</label>
            <input id="rekap-kamar-from" type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)}
              className="min-w-0 w-full h-11 px-3 rounded-xl border border-ink-200 text-sm font-medium focus:border-maroon-500 focus:ring-2 focus:ring-maroon-100" />
          </div>
          <div className="min-w-0">
            <label htmlFor="rekap-kamar-to" className="block text-sm font-semibold text-ink-600 mb-2">Sampai Tanggal</label>
            <input id="rekap-kamar-to" type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)}
              className="min-w-0 w-full h-11 px-3 rounded-xl border border-ink-200 text-sm font-medium focus:border-maroon-500 focus:ring-2 focus:ring-maroon-100" />
          </div>
          <div className="min-w-0 sm:col-span-2 xl:col-span-1">
            <label htmlFor="rekap-kamar-room" className="block text-sm font-semibold text-ink-600 mb-2">Kamar Operasi</label>
            <select id="rekap-kamar-room" value={selectedRoomId} onChange={(e) => { setSelectedRoomId(e.target.value); geser.geserKe(0); }}
              className="min-w-0 w-full h-11 px-3 rounded-xl border border-ink-200 text-sm font-medium bg-white focus:border-maroon-500 focus:ring-2 focus:ring-maroon-100">
              {rooms.map((room) => <option key={room.id} value={room.id}>{room.name}</option>)}
            </select>
          </div>
        </div>
      </div>

      {/* 4 Kartu Ringkasan Kamar Operasi (Klik untuk melihat detail per kamar) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
        {roomStats.map((room) => {
          const isSelected = room.id === selectedRoomId;
          return (
            <button
              key={room.id}
              type="button"
              aria-pressed={isSelected}
              onClick={() => { setSelectedRoomId(room.id); geser.geserKe(0); }}
              className={`min-w-0 text-left bg-white rounded-2xl border p-4 transition-all cursor-pointer flex flex-col ${
                isSelected
                  ? 'border-maroon-500 ring-1 ring-maroon-500/10'
                  : 'border-ink-200 hover:border-ink-300 shadow-xs'
              }`}
            >
              <div className="flex items-center justify-between gap-3">
                <span className={`px-2.5 py-1 rounded-lg text-sm font-semibold text-white ${room.accentBg}`}>
                  {room.shortName}
                </span>
                {isSelected && (
                  <CheckCircle2 className="h-4 w-4 text-maroon-700" aria-label="Kamar dipilih" />
                )}
              </div>

              <p className="mt-2 text-sm leading-5 text-ink-600">{room.specialty}</p>

              <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1 mt-3 mb-3 text-sm text-ink-600">
                <span><span className="text-base font-medium tabular-nums text-ink-900">{room.totalCount}</span> tindakan</span>
                <span><span className="text-base font-medium tabular-nums text-ink-900">{room.totalSlotsUsed}</span> jam</span>
              </div>

              <div className="mt-auto flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-ink-100 pt-2 text-sm text-ink-600">
                <span>Elektif <span className="font-medium tabular-nums text-ink-900">{room.elektifCount}</span></span>
                <span>Cito <span className="font-medium tabular-nums text-maroon-700">{room.citoCount}</span></span>
                <span>Selesai <span className="font-medium tabular-nums text-green-700">{room.selesaiCount}</span></span>
              </div>
            </button>
          );
        })}
      </div>

      {/* Tabel Rincian Jadwal Khusus Kamar Operasi Terpilih */}
      <div className="min-w-0 bg-white rounded-2xl border border-ink-200 shadow-xs">
        <div className={`${activeRoomDetail.accentBg} text-white rounded-t-2xl px-5 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2`}>
          <h3 className="text-lg font-bold">Jadwal {activeRoomDetail.shortName}</h3>
          <span className="text-sm font-semibold bg-white/15 px-3 py-1.5 rounded-xl">
            {activeRoomDetail.items.length} jadwal
          </span>
        </div>

        <div {...geser.sifatWadah} id="tabel-rekap-kamar" tabIndex={0} role="region" aria-label="Tabel rekap per kamar, dapat digeser mendatar"
          className={`overflow-x-auto geser-mendatar select-none print:overflow-visible ${geser.menggeser ? 'cursor-grabbing' : 'cursor-grab'}`}>
          <table className="rekap-table w-full min-w-[1820px] table-fixed text-left border-collapse">
            <colgroup>
              {[220, 240, 190, 300, 220, 250, 120, 180, 100].map((width, index) => <col key={index} style={{ width }} />)}
            </colgroup>
            <thead>
              <tr className="bg-ink-50 border-y border-ink-200 text-sm font-semibold text-ink-600">
                <th className="py-4 px-5">Tanggal &amp; Waktu</th>
                <th className="py-4 px-5">Pasien &amp; No. RM</th>
                <th className="py-4 px-5">Unit Asal</th>
                <th className="py-4 px-5">Tindakan</th>
                <th className="py-4 px-5">DPJP</th>
                <th className="py-4 px-5">Petugas Input</th>
                <th className="py-4 px-4">Jenis</th>
                <th className="py-4 px-4">Status</th>
                <th className="py-4 px-5 text-right print:hidden">Detail</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-ink-100 text-sm">
              {activeRoomDetail.items.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-10 text-center text-ink-500">
                    Belum ada jadwal operasi di {activeRoomDetail.name} pada rentang tanggal ini.
                  </td>
                </tr>
              ) : (
                [...activeRoomDetail.items]
                  .sort((a, b) =>
                    a.tanggal !== b.tanggal
                      ? a.tanggal.localeCompare(b.tanggal)
                      : a.jamMulai.localeCompare(b.jamMulai)
                  )
                  .map((item) => (
                    <tr key={item.id} className="hover:bg-ink-50/80 transition-colors">
                      <td className="py-4 px-5 whitespace-nowrap">
                        <div className="font-semibold text-ink-900">{item.tanggal}</div>
                        <div className="text-sm text-ink-500">
                          {item.jamMulai} – {formatHour(getEndHour(item.jamMulai, item.durasiJam))} ({item.durasiJam} jam)
                        </div>
                      </td>
                      <td className="py-4 px-5">
                        <div className="font-bold text-ink-900">{item.namaPasien}</div>
                        <div className="text-xs font-mono text-ink-500 mt-1">RM: {item.noRM}</div>
                      </td>
                      <td className="py-4 px-5 text-sm text-ink-700">{item.unitAsal}</td>
                      <td className="py-4 px-5 font-medium text-maroon-800">{item.tindakan}</td>
                      <td className="py-4 px-5 text-sm text-ink-700 font-medium">{item.dpjp}</td>
                      <td className="py-4 px-5 text-sm text-ink-600">
                        <div className="font-semibold text-ink-800">{item.inputBy || '-'}</div>
                        <div className="text-xs text-ink-500 mt-1 break-words">{item.inputEmail || ''}</div>
                      </td>
                      <td className="py-4 px-4">
                        <JenisBadge jenis={item.jenis} />
                      </td>
                      <td className="py-4 px-4">
                        <StatusBadge status={item.status} />
                      </td>
                      <td className="py-4 px-5 text-right print:hidden">
                        <button
                          type="button"
                          title="Lihat detail jadwal"
                          aria-label={`Lihat detail jadwal ${item.namaPasien}`}
                          onClick={() => onSelectDetail(item)}
                          className="p-1.5 rounded-lg border border-ink-200 hover:bg-ink-100 text-ink-600 cursor-pointer"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))
              )}
            </tbody>
          </table>
        </div>
        <BilahGeser controlsId="tabel-rekap-kamar" ukuran={geser.ukuran} geserKe={geser.geserKe}
          geserSejauh={geser.geserSejauh} adaKiri={geser.adaKiri} adaKanan={geser.adaKanan} />
      </div>
    </div>
  );
}
