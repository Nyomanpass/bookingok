// Rekapitulasi seluruh jadwal dengan penyaring dan ekspor CSV.
import { useState, useMemo } from 'react';
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  ClipboardList,
  Clock,
  Download,
  Eye,
  Filter,
  Printer,
  RotateCcw,
  MoveHorizontal,
  Search,
  Trash2,
} from 'lucide-react';
import { useReferensi } from '../lib/referensi.js';
import KartuMetrik from '../components/KartuMetrik.jsx';
import {
  getLocalTodayString,
  formatHour,
  getEndHour,
  formatDateIndo,
} from '../lib/waktu.js';
import BrosHospitalLogo from '../components/BrosHospitalLogo.jsx';
import StatusBadge from '../components/StatusBadge.jsx';
import BilahGeser from '../components/BilahGeser.jsx';
import { useGeserMendatar } from '../lib/geser.js';
import JenisBadge from '../components/JenisBadge.jsx';

export default function AllRecapView({
  schedules,
  dpjpList,
  onDeleteSchedule,
  onSelectDetail,
}) {
  const { allRooms: rooms, units } = useReferensi();
  const geser = useGeserMendatar();
  const [dateFrom, setDateFrom] = useState(getLocalTodayString(-7));
  const [dateTo, setDateTo] = useState(getLocalTodayString(7));
  const [roomFilter, setRoomFilter] = useState('ALL');
  const [unitFilter, setUnitFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [doctorFilter, setDoctorFilter] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  const uniqueDoctors = useMemo(() => {
    const names = new Set([
      ...dpjpList.map((d) => d.nama),
      ...schedules.map((s) => s.dpjp).filter(Boolean),
    ]);
    return Array.from(names).sort();
  }, [schedules, dpjpList]);

  const filteredSchedules = useMemo(() => {
    return schedules
      .filter((item) => {
        if (dateFrom && item.tanggal < dateFrom) return false;
        if (dateTo && item.tanggal > dateTo) return false;
        if (roomFilter !== 'ALL' && item.roomId !== roomFilter) return false;
        if (unitFilter !== 'ALL' && item.unitAsal !== unitFilter) return false;
        if (statusFilter !== 'ALL' && item.status !== statusFilter) return false;
        if (doctorFilter !== 'ALL' && item.dpjp !== doctorFilter) return false;
        if (searchQuery.trim()) {
          const q = searchQuery.toLowerCase();
          const match =
            item.namaPasien.toLowerCase().includes(q) ||
            item.noRM.toLowerCase().includes(q) ||
            item.tindakan.toLowerCase().includes(q) ||
            item.dpjp.toLowerCase().includes(q) ||
            (item.inputBy || '').toLowerCase().includes(q) ||
            (item.inputEmail || '').toLowerCase().includes(q);
          if (!match) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (a.tanggal !== b.tanggal) return a.tanggal.localeCompare(b.tanggal);
        return a.jamMulai.localeCompare(b.jamMulai);
      });
  }, [
    schedules,
    dateFrom,
    dateTo,
    roomFilter,
    unitFilter,
    statusFilter,
    doctorFilter,
    searchQuery,
  ]);

  const recapSummary = useMemo(() => {
    const active = filteredSchedules.filter((s) => s.status !== 'Dibatalkan');
    return {
      total: filteredSchedules.length,
      elektif: active.filter((s) => s.jenis === 'Elektif').length,
      cito: active.filter((s) => s.jenis === 'Cito').length,
      selesai: filteredSchedules.filter((s) => s.status === 'Selesai').length,
      totalSlots: active.reduce((acc, s) => acc + (Number(s.durasiJam) || 1), 0),
    };
  }, [filteredSchedules]);

  // Export ke CSV (Bisa langsung dibuka di Microsoft Excel)
  const handleExportCSV = () => {
    const headers = [
      'ID Booking',
      'Tanggal',
      'Kamar Operasi',
      'Jam Mulai',
      'Jam Selesai',
      'Durasi (Slot/Jam)',
      'No RM',
      'Nama Pasien',
      'Usia',
      'Unit Asal',
      'Diagnosis',
      'Tindakan',
      'Jenis',
      'DPJP',
      'Penjamin',
      'Status',
      'Petugas Penginput',
      'Email Unit Penginput',
    ];

    const rows = filteredSchedules.map((s) => [
      s.id,
      s.tanggal,
      s.roomId,
      s.jamMulai,
      formatHour(getEndHour(s.jamMulai, s.durasiJam)),
      s.durasiJam,
      s.noRM,
      `"${(s.namaPasien || '').replace(/"/g, '""')}"`,
      s.usia,
      `"${(s.unitAsal || '').replace(/"/g, '""')}"`,
      `"${(s.diagnosis || '').replace(/"/g, '""')}"`,
      `"${(s.tindakan || '').replace(/"/g, '""')}"`,
      s.jenis,
      `"${(s.dpjp || '').replace(/"/g, '""')}"`,
      s.penjamin,
      s.status,
      `"${(s.inputBy || '-').replace(/"/g, '""')}"`,
      `"${(s.inputEmail || '-').replace(/"/g, '""')}"`,
    ]);

    const csvContent =
      'data:text/csv;charset=utf-8,\uFEFF' +
      [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `Rekap_Jadwal_Operasi_BROS_${dateFrom}_sd_${dateTo}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="min-w-0 space-y-5">
      {/* Header Kop Resmi Khusus Saat Dicetak */}
      <div className="hidden print:block border-b-2 border-ink-900 pb-3 mb-4">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <BrosHospitalLogo size="md" />
            <div>
              <h1 className="text-lg font-bold uppercase tracking-wide text-ink-900">
                BROS HOSPITAL – INSTALASI BEDAH SENTRAL (IBS)
              </h1>
              <p className="text-sm font-semibold text-ink-700">
                JADWAL TINDAKAN KAMAR OPERASI (OK 1 – OK 4)
              </p>
              <p className="text-sm text-ink-600 mt-0.5">
                Periode: {formatDateIndo(dateFrom)} {dateFrom !== dateTo ? `s/d ${formatDateIndo(dateTo)}` : ''} •{' '}
                Kamar: {roomFilter === 'ALL' ? 'Semua Kamar (OK 1 – OK 4)' : roomFilter}
              </p>
            </div>
          </div>
          <div className="text-right text-sm">
            <p className="font-bold">Total: {filteredSchedules.length} Tindakan</p>
            <p>Dicetak: {new Date().toLocaleString('id-ID')}</p>
          </div>
        </div>
      </div>

      {/* Penyaring dan tindakan laporan */}
      <div className="kartu p-4 sm:p-5 space-y-5 print:hidden">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="rounded-xl bg-maroon-50 p-2.5 text-maroon-700"><Filter className="w-5 h-5" /></span>
            <div>
              <h2 className="text-base font-bold text-ink-900">Penyaring</h2>
              <p className="mt-0.5 text-sm text-ink-500">Atur periode dan kriteria jadwal operasi.</p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handleExportCSV}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl border border-ink-300 bg-white hover:bg-ink-50 text-ink-700 text-sm font-semibold transition-colors cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>Ekspor CSV</span>
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-maroon-700 hover:bg-maroon-800 text-white text-sm font-semibold shadow-card transition-colors cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              <span>Cetak</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4 border-t border-ink-100 pt-5">
          <div>
            <label htmlFor="rekap-from" className="block text-sm font-semibold text-ink-600 mb-2">
              Dari Tanggal
            </label>
            <input
              type="date"
              id="rekap-from"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              className="min-w-0 w-full h-11 px-3 rounded-xl border border-ink-200 text-sm font-medium focus:border-maroon-500 focus:ring-2 focus:ring-maroon-100"
            />
          </div>
          <div>
            <label htmlFor="rekap-to" className="block text-sm font-semibold text-ink-600 mb-2">
              Sampai Tanggal
            </label>
            <input
              type="date"
              id="rekap-to"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              className="min-w-0 w-full h-11 px-3 rounded-xl border border-ink-200 text-sm font-medium focus:border-maroon-500 focus:ring-2 focus:ring-maroon-100"
            />
          </div>
          <div>
            <label htmlFor="rekap-room" className="block text-sm font-semibold text-ink-600 mb-2">
              Kamar Operasi
            </label>
            <select
              id="rekap-room"
              value={roomFilter}
              onChange={(e) => setRoomFilter(e.target.value)}
              className="min-w-0 w-full h-11 px-3 rounded-xl border border-ink-200 text-sm font-medium focus:border-maroon-500 focus:ring-2 focus:ring-maroon-100 bg-white"
            >
              <option value="ALL">Semua Kamar (OK 1–4)</option>
              {rooms.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.shortName}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="rekap-unit" className="block text-sm font-semibold text-ink-600 mb-2">
              Unit Asal
            </label>
            <select
              id="rekap-unit"
              value={unitFilter}
              onChange={(e) => setUnitFilter(e.target.value)}
              className="min-w-0 w-full h-11 px-3 rounded-xl border border-ink-200 text-sm font-medium focus:border-maroon-500 focus:ring-2 focus:ring-maroon-100 bg-white"
            >
              <option value="ALL">Semua Unit Asal</option>
              {units.map((u) => (
                <option key={u} value={u}>
                  {u}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="rekap-doctor" className="block text-sm font-semibold text-ink-600 mb-2">
              DPJP
            </label>
            <select
              id="rekap-doctor"
              value={doctorFilter}
              onChange={(e) => setDoctorFilter(e.target.value)}
              className="min-w-0 w-full h-11 px-3 rounded-xl border border-ink-200 text-sm font-medium focus:border-maroon-500 focus:ring-2 focus:ring-maroon-100 bg-white"
            >
              <option value="ALL">Semua DPJP</option>
              {uniqueDoctors.map((doc) => (
                <option key={doc} value={doc}>
                  {doc}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="rekap-status" className="block text-sm font-semibold text-ink-600 mb-2">
              Status
            </label>
            <select
              id="rekap-status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="min-w-0 w-full h-11 px-3 rounded-xl border border-ink-200 text-sm font-medium focus:border-maroon-500 focus:ring-2 focus:ring-maroon-100 bg-white"
            >
              <option value="ALL">Semua Status</option>
              <option value="Terjadwal">Terjadwal</option>
              <option value="Berlangsung">Berlangsung</option>
              <option value="Selesai">Selesai</option>
              <option value="Dibatalkan">Dibatalkan</option>
            </select>
          </div>
        </div>

        {/* Pencarian Teks Cepat */}
        <div className="flex flex-col sm:flex-row gap-3 border-t border-ink-100 pt-4">
        <div className="relative flex-1 min-w-0">
          <Search className="w-4 h-4 text-ink-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            aria-label="Cari jadwal"
            placeholder="Cari pasien, No. RM, tindakan, DPJP, atau petugas…"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full h-11 pl-10 pr-4 py-2 rounded-xl border border-ink-300 text-sm sm:text-sm focus:outline-none focus:ring-2 focus:ring-maroon-500"
          />
        </div>
        <button type="button" onClick={() => {
          setDateFrom(getLocalTodayString(-7));
          setDateTo(getLocalTodayString(7));
          setRoomFilter('ALL');
          setUnitFilter('ALL');
          setDoctorFilter('ALL');
          setStatusFilter('ALL');
          setSearchQuery('');
        }} className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-ink-200 px-4 text-sm font-semibold text-ink-600 hover:bg-ink-50">
          <RotateCcw className="h-4 w-4" /> Reset penyaring
        </button>
        </div>
      </div>

      {/* Ringkasan angka hasil penyaringan */}
      <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-5 gap-4 print:hidden">
        <KartuMetrik
          rapat
          label="Total jadwal"
          nilai={recapSummary.total}
          keterangan="Sesuai penyaring aktif"
          ikon={ClipboardList}
          warna="ink"
        />
        <KartuMetrik
          rapat
          label="Slot terpakai"
          nilai={recapSummary.totalSlots}
          keterangan="1 slot = 1 jam"
          ikon={Clock}
          warna="maroon"
        />
        <KartuMetrik
          rapat
          label="Operasi elektif"
          nilai={recapSummary.elektif}
          keterangan="Tindakan terencana"
          ikon={Calendar}
          warna="gold"
        />
        <KartuMetrik
          rapat
          label="Operasi Cito"
          nilai={recapSummary.cito}
          keterangan="Kasus darurat"
          ikon={AlertTriangle}
          warna="maroon"
        />
        <KartuMetrik
          rapat
          label="Selesai dilaksanakan"
          nilai={recapSummary.selesai}
          keterangan="Pasien sudah keluar OK"
          ikon={CheckCircle2}
          warna="green"
        />
      </div>

      {/* Tabel Rekap */}
      <div className="min-w-0 bg-white rounded-2xl border border-ink-200 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-4 print:hidden">
          <h2 className="font-bold text-ink-900">Daftar jadwal <span className="ml-2 rounded-full bg-maroon-50 px-2.5 py-1 text-sm text-maroon-700">{filteredSchedules.length}</span></h2>
          <p className="flex items-center gap-2 text-xs text-ink-500"><MoveHorizontal className="h-4 w-4" /> Geser tabel atau gunakan bilah di bawah</p>
        </div>
        <div {...geser.sifatWadah} id="tabel-rekap" tabIndex={0} role="region" aria-label="Tabel rekap jadwal operasi, dapat digeser mendatar"
          className={`overflow-x-auto geser-mendatar select-none print:overflow-visible ${geser.menggeser ? 'cursor-grabbing' : 'cursor-grab'}`}>
          <table className="rekap-table w-full min-w-[1920px] table-fixed text-left border-collapse">
            <colgroup>
              {[200, 100, 240, 190, 300, 220, 250, 120, 180, 120].map((width, index) => <col key={index} style={{ width }} />)}
            </colgroup>
            <thead>
              <tr className="bg-ink-50 border-y border-ink-200 text-sm font-semibold text-ink-600">
                <th className="py-4 px-5">Tanggal &amp; Slot</th>
                <th className="py-4 px-4">Kamar</th>
                <th className="py-4 px-5">Pasien &amp; No. RM</th>
                <th className="py-4 px-5">Unit Asal</th>
                <th className="py-4 px-5">Tindakan &amp; Diagnosis</th>
                <th className="py-4 px-5">DPJP</th>
                <th className="py-4 px-5">Petugas Input</th>
                <th className="py-4 px-4">Jenis</th>
                <th className="py-4 px-4">Status</th>
                <th className="py-4 px-5 text-right print:hidden">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-ink-100 text-sm">
              {filteredSchedules.length === 0 ? (
                <tr>
                  <td colSpan={10} className="py-12 text-center text-ink-500">
                    Tidak ada data jadwal tindakan yang sesuai dengan filter.
                  </td>
                </tr>
              ) : (
                filteredSchedules.map((item) => {
                  const roomObj = rooms.find((r) => r.id === item.roomId);
                  return (
                    <tr key={item.id} className="hover:bg-ink-50/80 transition-colors">
                      <td className="py-4 px-5 whitespace-nowrap">
                        <div className="font-semibold text-ink-900">{item.tanggal}</div>
                        <div className="text-sm text-ink-600">
                          {item.jamMulai} – {formatHour(getEndHour(item.jamMulai, item.durasiJam))}{' '}
                          <span className="font-semibold text-maroon-700">({item.durasiJam} jam)</span>
                        </div>
                      </td>
                      <td className="py-4 px-4 whitespace-nowrap">
                        <span
                          className={`inline-block px-2.5 py-1 rounded-lg text-sm font-bold border ${
                            roomObj?.badgeClass || 'bg-ink-100 text-ink-800'
                          }`}
                        >
                          {item.roomId}
                        </span>
                      </td>
                      <td className="py-4 px-5">
                        <div className="font-bold text-ink-900">{item.namaPasien}</div>
                        <div className="text-xs font-mono text-ink-500 mt-1">
                          RM: {item.noRM} • {item.usia}
                        </div>
                      </td>
                      <td className="py-4 px-5 text-sm text-ink-700">{item.unitAsal}</td>
                      <td className="py-4 px-5 max-w-xs">
                        <div className="font-semibold text-maroon-800">{item.tindakan}</div>
                        <div className="text-sm text-ink-500 mt-1 line-clamp-2" title={item.diagnosis}>{item.diagnosis}</div>
                      </td>
                      <td className="py-4 px-5 text-sm">
                        <div className="font-semibold text-ink-800">{item.dpjp}</div>
                      </td>
                      <td className="py-4 px-5 text-sm">
                        <div className="font-semibold text-ink-800">{item.inputBy || '-'}</div>
                        <div className="text-xs text-ink-500 mt-1 break-words">
                          {item.inputEmail || item.inputUnit || ''}
                        </div>
                      </td>
                      <td className="py-4 px-4 whitespace-nowrap">
                        <JenisBadge jenis={item.jenis} />
                      </td>
                      <td className="py-4 px-4 whitespace-nowrap">
                        <StatusBadge status={item.status} />
                      </td>
                      <td className="py-4 px-5 text-right whitespace-nowrap print:hidden">
                        <div className="inline-flex items-center gap-1">
                          <button
                            onClick={() => onSelectDetail(item)}
                            title="Detail"
                            className="p-1.5 rounded-lg border border-ink-200 hover:bg-ink-100 text-ink-600 cursor-pointer"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => onDeleteSchedule(item.id)}
                            title="Hapus Jadwal"
                            className="p-1.5 rounded-lg border border-maroon-200 hover:bg-maroon-50 text-maroon-600 cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
        <BilahGeser controlsId="tabel-rekap" ukuran={geser.ukuran} geserKe={geser.geserKe}
          geserSejauh={geser.geserSejauh} adaKiri={geser.adaKiri} adaKanan={geser.adaKanan} />
      </div>
    </div>
  );
}
