// Rekapitulasi jadwal per kamar operasi.
import { useState, useMemo } from 'react';
import { Eye } from 'lucide-react';
import { useReferensi } from '../lib/referensi.js';
import { getLocalTodayString, formatHour, getEndHour } from '../lib/waktu.js';
import StatusBadge from '../components/StatusBadge.jsx';
import JenisBadge from '../components/JenisBadge.jsx';

export default function RoomRecapView({ schedules, onUpdateStatus, onSelectDetail }) {
  const { rooms } = useReferensi();
  const [selectedRoomId, setSelectedRoomId] = useState('OK-1');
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

  return (
    <div className="space-y-6">
      {/* Header & Filter Periode */}
      <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900">
            Rekapan Masing-Masing Kamar Operasi (OK 1 – OK 4)
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Analisis beban kerja, total slot (jam) pemakaian, rasio Elektif vs Cito, dan riwayat tindakan per kamar
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-2 bg-slate-50 px-3 py-2 rounded-xl border border-slate-200 text-xs">
            <span className="font-semibold text-slate-500">Periode:</span>
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              className="bg-transparent font-semibold text-slate-800 focus:outline-none"
            />
            <span className="text-slate-400">s/d</span>
            <input
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              className="bg-transparent font-semibold text-slate-800 focus:outline-none"
            />
          </div>
        </div>
      </div>

      {/* 4 Kartu Ringkasan Kamar Operasi (Klik untuk melihat detail per kamar) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {roomStats.map((room) => {
          const isSelected = room.id === selectedRoomId;
          return (
            <button
              key={room.id}
              onClick={() => setSelectedRoomId(room.id)}
              className={`text-left bg-white rounded-2xl border p-5 transition-all cursor-pointer ${
                isSelected
                  ? 'border-teal-600 ring-2 ring-teal-500/20 shadow-md'
                  : 'border-slate-200 hover:border-slate-300 shadow-xs'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className={`px-3 py-1 rounded-lg text-xs font-bold text-white ${room.accentBg}`}>
                  {room.shortName}
                </span>
                {isSelected && (
                  <span className="text-[11px] font-bold text-teal-700 bg-teal-50 px-2 py-0.5 rounded-full">
                    Ditampilkan
                  </span>
                )}
              </div>

              <h3 className="font-bold text-base text-slate-900 mt-3">{room.name}</h3>
              <p className="text-xs text-slate-500">{room.specialty}</p>

              <div className="grid grid-cols-2 gap-2 mt-4 pt-3 border-t border-slate-100 text-xs">
                <div>
                  <span className="text-slate-400 block">Total Tindakan</span>
                  <span className="text-lg font-bold text-slate-900">{room.totalCount}</span>
                </div>
                <div>
                  <span className="text-slate-400 block">Total Pemakaian</span>
                  <span className="text-lg font-bold text-teal-700">{room.totalSlotsUsed} Slot/Jam</span>
                </div>
              </div>

              <div className="flex items-center justify-between text-[11px] text-slate-600 mt-3 pt-2 border-t border-slate-100">
                <span>Elektif: <strong>{room.elektifCount}</strong></span>
                <span>Cito: <strong className="text-rose-600">{room.citoCount}</strong></span>
                <span>Selesai: <strong className="text-emerald-700">{room.selesaiCount}</strong></span>
              </div>
            </button>
          );
        })}
      </div>

      {/* Tabel Rincian Jadwal Khusus Kamar Operasi Terpilih */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <div className={`${activeRoomDetail.accentBg} text-white px-6 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2`}>
          <div>
            <h3 className="text-base sm:text-lg font-bold">
              Rincian Jadwal Tindakan — {activeRoomDetail.name}
            </h3>
            <p className="text-xs text-white/85">
              Spesialisasi Utama: {activeRoomDetail.specialty} • Total {activeRoomDetail.items.length} catatan tindakan
            </p>
          </div>
          <div className="text-xs font-semibold bg-white/15 px-3 py-1.5 rounded-xl">
            Total Pemakaian: {activeRoomDetail.totalSlotsUsed} Slot ({activeRoomDetail.totalSlotsUsed} Jam)
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-600">
                <th className="py-3 px-4">Tanggal &amp; Waktu</th>
                <th className="py-3 px-4">Pasien</th>
                <th className="py-3 px-4">Unit Asal</th>
                <th className="py-3 px-4">Tindakan</th>
                <th className="py-3 px-4">DPJP</th>
                <th className="py-3 px-4">Petugas Input</th>
                <th className="py-3 px-3">Jenis</th>
                <th className="py-3 px-3">Status</th>
                <th className="py-3 px-4 text-right">Detail</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-xs sm:text-sm">
              {activeRoomDetail.items.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-10 text-center text-slate-500">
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
                    <tr key={item.id} className="hover:bg-slate-50">
                      <td className="py-3 px-4 whitespace-nowrap">
                        <div className="font-semibold text-slate-900">{item.tanggal}</div>
                        <div className="text-xs text-slate-500">
                          {item.jamMulai} – {formatHour(getEndHour(item.jamMulai, item.durasiJam))} ({item.durasiJam} jam)
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-bold text-slate-900">{item.namaPasien}</div>
                        <div className="text-xs font-mono text-slate-500">RM: {item.noRM}</div>
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-700">{item.unitAsal}</td>
                      <td className="py-3 px-4 font-medium text-teal-800">{item.tindakan}</td>
                      <td className="py-3 px-4 text-xs text-slate-700 font-medium">{item.dpjp}</td>
                      <td className="py-3 px-4 text-xs text-slate-600">
                        <div>{item.inputBy || '-'}</div>
                        <div className="text-[11px] text-slate-400">{item.inputEmail || ''}</div>
                      </td>
                      <td className="py-3 px-3">
                        <JenisBadge jenis={item.jenis} />
                      </td>
                      <td className="py-3 px-3">
                        <StatusBadge status={item.status} />
                      </td>
                      <td className="py-3 px-4 text-right">
                        <button
                          onClick={() => onSelectDetail(item)}
                          className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 text-slate-600 cursor-pointer"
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
      </div>
    </div>
  );
}
