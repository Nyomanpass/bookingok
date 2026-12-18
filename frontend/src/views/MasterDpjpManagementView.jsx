// Pengelolaan master DPJP — khusus Admin (PRD 6.6).
import { useState, useMemo } from 'react';
import {
  Search,
  Stethoscope,
  Trash2,
  Edit3,
} from 'lucide-react';
import { useReferensi } from '../lib/referensi.js';

export default function MasterDpjpManagementView({
  dpjpList,
  schedules,
  onAddDpjp,
  onUpdateDpjp,
  onToggleDpjp,
  onDeleteDpjp,
}) {
  const { specialties } = useReferensi();
  const [nama, setNama] = useState('');
  const [spesialisasi, setSpesialisasi] = useState(specialties[0]);
  const [kodeDokter, setKodeDokter] = useState('');
  const [editingId, setEditingId] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [formError, setFormError] = useState('');

  const filteredDpjp = useMemo(() => {
    if (!searchTerm.trim()) return dpjpList;
    const q = searchTerm.toLowerCase();
    return dpjpList.filter(
      (d) =>
        d.nama.toLowerCase().includes(q) ||
        d.spesialisasi.toLowerCase().includes(q) ||
        (d.kodeDokter || '').toLowerCase().includes(q)
    );
  }, [dpjpList, searchTerm]);

  const usageCountMap = useMemo(() => {
    const map = {};
    schedules.forEach((s) => {
      if (s.status === 'Dibatalkan') return;
      map[s.dpjp] = (map[s.dpjp] || 0) + 1;
    });
    return map;
  }, [schedules]);

  const resetForm = () => {
    setNama('');
    setSpesialisasi(specialties[0]);
    setKodeDokter('');
    setEditingId(null);
    setFormError('');
  };

  const handleStartEdit = (doc) => {
    setEditingId(doc.id);
    setNama(doc.nama);
    setSpesialisasi(doc.spesialisasi);
    setKodeDokter(doc.kodeDokter || '');
    setFormError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError('');

    if (editingId) {
      const res = await onUpdateDpjp(editingId, { nama, spesialisasi, kodeDokter });
      if (!res.ok) {
        setFormError(res.error);
        return;
      }
      resetForm();
      return;
    }

    const res = await onAddDpjp({ nama, spesialisasi, kodeDokter });
    if (!res.ok) {
      setFormError(res.error);
      return;
    }
    resetForm();
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
      {/* Form Tambah / Edit DPJP */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="bg-teal-900 text-white px-5 py-4">
          <h2 className="text-base font-bold flex items-center gap-2">
            <Stethoscope className="w-5 h-5 text-amber-300" />
            {editingId ? 'Edit Data DPJP' : 'Tambah Nama DPJP Baru'}
          </h2>
          <p className="text-xs text-teal-200 mt-0.5">
            Daftar Dokter Penanggung Jawab Pelayanan untuk pilihan booking operasi
          </p>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {formError && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold">
              {formError}
            </div>
          )}

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Nama Lengkap &amp; Gelar DPJP <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              required
              placeholder="Contoh: dr. I Gusti Ngurah Agung, Sp.B"
              value={nama}
              onChange={(e) => setNama(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Spesialisasi / KSM <span className="text-rose-500">*</span>
            </label>
            <select
              value={spesialisasi}
              onChange={(e) => setSpesialisasi(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-teal-500"
            >
              {specialties.map((sp) => (
                <option key={sp} value={sp}>
                  {sp}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              No. SIP / Kode Dokter RS (Opsional)
            </label>
            <input
              type="text"
              placeholder="Contoh: SIP-440/208/B"
              value={kodeDokter}
              onChange={(e) => setKodeDokter(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
            />
          </div>

          <div className="flex items-center gap-2 pt-1">
            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                className="flex-1 py-2.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold cursor-pointer"
              >
                Batal Edit
              </button>
            )}
            <button
              type="submit"
              className="flex-1 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-bold text-sm shadow-xs transition-all cursor-pointer"
            >
              {editingId ? 'Simpan Perubahan' : 'Simpan DPJP'}
            </button>
          </div>
        </form>
      </div>

      {/* Tabel Daftar Master DPJP */}
      <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h3 className="text-base font-bold text-slate-900">
              Master Dokter Penanggung Jawab Pelayanan ({dpjpList.length} DPJP)
            </h3>
            <p className="text-xs text-slate-500">
              Hanya DPJP berstatus <strong>Aktif</strong> yang muncul di dropdown Form Booking Operasi
            </p>
          </div>
          <div className="relative w-full sm:w-64">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Cari nama DPJP / KSM..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-300 text-xs focus:outline-none focus:ring-2 focus:ring-teal-500"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-600">
                <th className="py-3 px-4">Nama DPJP</th>
                <th className="py-3 px-4">Spesialisasi / KSM</th>
                <th className="py-3 px-3 text-center">Jadwal</th>
                <th className="py-3 px-3">Status</th>
                <th className="py-3 px-4 text-right">Kelola</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-xs sm:text-sm">
              {filteredDpjp.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-slate-500">
                    Tidak ada nama DPJP yang cocok dengan pencarian.
                  </td>
                </tr>
              ) : (
                filteredDpjp.map((doc) => {
                  const count = usageCountMap[doc.nama] || 0;
                  return (
                    <tr key={doc.id} className="hover:bg-slate-50">
                      <td className="py-3 px-4">
                        <div className="font-bold text-slate-900">{doc.nama}</div>
                        {doc.kodeDokter && (
                          <div className="text-[11px] font-mono text-slate-500">
                            {doc.kodeDokter}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-700 font-medium">
                        {doc.spesialisasi}
                      </td>
                      <td className="py-3 px-3 text-center">
                        <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 text-xs font-bold">
                          {count}
                        </span>
                      </td>
                      <td className="py-3 px-3">
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                            doc.active
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                              : 'bg-rose-50 text-rose-700 border border-rose-200'
                          }`}
                        >
                          {doc.active ? 'Aktif' : 'Nonaktif'}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            onClick={() => handleStartEdit(doc)}
                            title="Edit Nama / Spesialisasi DPJP"
                            className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 text-slate-700 cursor-pointer"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => onToggleDpjp(doc.id)}
                            title={doc.active ? 'Nonaktifkan DPJP' : 'Aktifkan DPJP'}
                            className="px-2.5 py-1 rounded-lg border border-slate-200 hover:bg-slate-100 text-xs font-semibold text-slate-700 cursor-pointer"
                          >
                            {doc.active ? 'Nonaktifkan' : 'Aktifkan'}
                          </button>
                          <button
                            onClick={() => onDeleteDpjp(doc.id)}
                            title="Hapus DPJP"
                            className="p-1.5 rounded-lg border border-rose-200 hover:bg-rose-50 text-rose-600 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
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
