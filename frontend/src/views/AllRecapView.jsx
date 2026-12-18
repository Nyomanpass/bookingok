// Rekapitulasi seluruh jadwal dengan penyaring dan ekspor CSV.
import { useState, useMemo } from 'react';
import {
  Search,
  Download,
  Printer,
  Filter,
  Trash2,
  Eye,
} from 'lucide-react';
import { useReferensi } from '../lib/referensi.js';
import {
  getLocalTodayString,
  formatHour,
  getEndHour,
  formatDateIndo,
} from '../lib/waktu.js';
import BrosHospitalLogo from '../components/BrosHospitalLogo.jsx';
import StatusBadge from '../components/StatusBadge.jsx';
import JenisBadge from '../components/JenisBadge.jsx';

export default function AllRecapView({
  schedules,
  dpjpList,
  onUpdateStatus,
  onDeleteSchedule,
  onSelectDetail,
}) {
  const { rooms, units } = useReferensi();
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
    <div className="space-y-5">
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

      {/* Toolbar Judul & Tombol Export/Print */}
      <div className="bg-white p-5 rounded-2xl border border-ink-200 shadow-xs flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 print:hidden">
        <div>
          <h2 className="text-xl font-bold text-ink-900">
            Rekapan Jadwal Tindakan Kamar Operasi
          </h2>
          <p className="text-sm text-ink-500 mt-0.5">
            Rekapitulasi menyeluruh lintas kamar operasi (OK 1 – OK 4) beserta riwayat petugas &amp; email unit penginput
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            onClick={handleExportCSV}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-green-600 hover:bg-green-700 text-white text-sm sm:text-sm font-semibold shadow-xs transition-colors cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>Export CSV / Excel</span>
          </button>
          <button
            onClick={() => window.print()}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-ink-800 hover:bg-ink-900 text-white text-sm sm:text-sm font-semibold shadow-xs transition-colors cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            <span>Cetak Jadwal</span>
          </button>
        </div>
      </div>

      {/* Panel Filter Pencarian */}
      <div className="bg-white p-4 rounded-2xl border border-ink-200 shadow-xs space-y-3 print:hidden">
        <div className="flex items-center gap-2 text-sm font-bold text-ink-700">
          <Filter className="w-4 h-4 text-maroon-600" />
          <span>Filter Data Rekapan</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
          <div>
            <label className="block text-sm font-semibold text-ink-500 mb-1">
              Dari Tanggal
            </label>
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-ink-300 text-sm font-medium"
            />
          </div>
          <div>
            <label className="block text-sm font-semibold text-ink-500 mb-1">
              Sampai Tanggal
            </label>
            <input
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-ink-300 text-sm font-medium"
            />
          </div>
          <div>
            <label className="block text-sm font-semibold text-ink-500 mb-1">
              Kamar Operasi
            </label>
            <select
              value={roomFilter}
              onChange={(e) => setRoomFilter(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-ink-300 text-sm font-medium bg-white"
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
            <label className="block text-sm font-semibold text-ink-500 mb-1">
              Unit Asal
            </label>
            <select
              value={unitFilter}
              onChange={(e) => setUnitFilter(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-ink-300 text-sm font-medium bg-white"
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
            <label className="block text-sm font-semibold text-ink-500 mb-1">
              DPJP
            </label>
            <select
              value={doctorFilter}
              onChange={(e) => setDoctorFilter(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-ink-300 text-sm font-medium bg-white"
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
            <label className="block text-sm font-semibold text-ink-500 mb-1">
              Status
            </label>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-ink-300 text-sm font-medium bg-white"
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
        <div className="relative">
          <Search className="w-4 h-4 text-ink-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Cari No. RM, Nama Pasien, Tindakan, DPJP, atau Petugas/Email Penginput..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-10 pr-4 py-2 rounded-xl border border-ink-300 text-sm sm:text-sm focus:outline-none focus:ring-2 focus:ring-maroon-500"
          />
        </div>
      </div>

      {/* Ringkasan Angka Hasil Filter */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 print:hidden">
        <div className="bg-white px-4 py-3 rounded-xl border border-ink-200">
          <p className="text-sm text-ink-500 font-semibold">Total Jadwal</p>
          <p className="text-xl font-bold text-ink-900">{recapSummary.total}</p>
        </div>
        <div className="bg-white px-4 py-3 rounded-xl border border-ink-200">
          <p className="text-sm text-ink-500 font-semibold">Total Slot Terpakai</p>
          <p className="text-xl font-bold text-maroon-700">{recapSummary.totalSlots} Slot</p>
        </div>
        <div className="bg-white px-4 py-3 rounded-xl border border-ink-200">
          <p className="text-sm text-ink-500 font-semibold">Operasi Elektif</p>
          <p className="text-xl font-bold text-gold-700">{recapSummary.elektif}</p>
        </div>
        <div className="bg-white px-4 py-3 rounded-xl border border-ink-200">
          <p className="text-sm text-ink-500 font-semibold">Operasi Cito</p>
          <p className="text-xl font-bold text-maroon-600">{recapSummary.cito}</p>
        </div>
        <div className="bg-white px-4 py-3 rounded-xl border border-ink-200">
          <p className="text-sm text-ink-500 font-semibold">Selesai Dilaksanakan</p>
          <p className="text-xl font-bold text-green-700">{recapSummary.selesai}</p>
        </div>
      </div>

      {/* Tabel Rekap */}
      <div className="bg-white rounded-2xl border border-ink-200 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-ink-100 border-b border-ink-200 text-xs font-bold uppercase tracking-wider text-ink-600">
                <th className="py-3.5 px-4">Tanggal &amp; Slot</th>
                <th className="py-3.5 px-3">Kamar</th>
                <th className="py-3.5 px-4">Pasien &amp; No. RM</th>
                <th className="py-3.5 px-4">Unit Asal</th>
                <th className="py-3.5 px-4">Tindakan &amp; Diagnosis</th>
                <th className="py-3.5 px-4">DPJP</th>
                <th className="py-3.5 px-4">Petugas Input</th>
                <th className="py-3.5 px-3">Jenis</th>
                <th className="py-3.5 px-3">Status</th>
                <th className="py-3.5 px-4 text-right print:hidden">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-ink-200 text-sm sm:text-sm">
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
                      <td className="py-3 px-4 whitespace-nowrap">
                        <div className="font-semibold text-ink-900">{item.tanggal}</div>
                        <div className="text-sm text-ink-600">
                          {item.jamMulai} – {formatHour(getEndHour(item.jamMulai, item.durasiJam))}{' '}
                          <span className="font-semibold text-maroon-700">({item.durasiJam} jam)</span>
                        </div>
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        <span
                          className={`inline-block px-2.5 py-1 rounded-lg text-sm font-bold border ${
                            roomObj?.badgeClass || 'bg-ink-100 text-ink-800'
                          }`}
                        >
                          {item.roomId}
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-bold text-ink-900">{item.namaPasien}</div>
                        <div className="text-sm font-mono text-ink-500">
                          RM: {item.noRM} • {item.usia}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-sm text-ink-700">{item.unitAsal}</td>
                      <td className="py-3 px-4 max-w-xs">
                        <div className="font-semibold text-maroon-800">{item.tindakan}</div>
                        <div className="text-sm text-ink-500 truncate">{item.diagnosis}</div>
                      </td>
                      <td className="py-3 px-4 text-sm">
                        <div className="font-semibold text-ink-800">{item.dpjp}</div>
                      </td>
                      <td className="py-3 px-4 text-sm">
                        <div className="font-semibold text-ink-800">{item.inputBy || '-'}</div>
                        <div className="text-sm text-ink-500">
                          {item.inputEmail || item.inputUnit || ''}
                        </div>
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        <JenisBadge jenis={item.jenis} />
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        <StatusBadge status={item.status} />
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap print:hidden">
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
      </div>
    </div>
  );
}
