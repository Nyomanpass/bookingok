// Pengelolaan master DPJP — khusus Admin (PRD 6.6).
import { useState, useMemo } from 'react';
import {
  Search,
  Stethoscope,
  Trash2,
  Edit3,
} from 'lucide-react';
import BilahGeser from '../components/BilahGeser.jsx';
import { useGeserMendatar } from '../lib/geser.js';
import { useReferensi } from '../lib/referensi.js';

export default function MasterDpjpManagementView({
  dpjpList,
  schedules,
  onAddDpjp,
  onUpdateDpjp,
  onToggleDpjp,
  onDeleteDpjp,
}) {
  const geser = useGeserMendatar();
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
    <div className="min-w-0 space-y-5">
      {/* Form Tambah / Edit DPJP */}
      <div className="kartu min-w-0">
        <div className="px-5 py-4 border-b border-ink-100 text-ink-900">
          <h2 className="text-lg font-bold flex items-center gap-2">
            <Stethoscope className="w-5 h-5 text-maroon-700" />
            {editingId ? 'Edit DPJP' : 'Tambah DPJP'}
          </h2>
        </div>

        <form onSubmit={handleSubmit} className="p-5 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {formError && (
            <div role="alert" className="md:col-span-2 xl:col-span-3 p-3 rounded-xl bg-maroon-50 border border-maroon-200 text-maroon-700 text-sm font-semibold">
              {formError}
            </div>
          )}

          <div>
            <label htmlFor="tabel-master-dpjp-field-1" className="block text-sm font-semibold text-ink-600 mb-2">
              Nama &amp; Gelar <span className="text-maroon-500">*</span>
            </label>
            <input id="tabel-master-dpjp-field-1"
              type="text"
              required
              placeholder="Nama dokter beserta gelar"
              value={nama}
              onChange={(e) => setNama(e.target.value)}
              className="min-w-0 w-full h-12 px-3 rounded-xl border border-ink-200 text-base focus:outline-none focus:ring-2 focus:ring-maroon-500"
            />
          </div>

          <div>
            <label htmlFor="tabel-master-dpjp-field-2" className="block text-sm font-semibold text-ink-600 mb-2">
              Spesialisasi / KSM <span className="text-maroon-500">*</span>
            </label>
            <select id="tabel-master-dpjp-field-2"
              value={spesialisasi}
              onChange={(e) => setSpesialisasi(e.target.value)}
              className="min-w-0 w-full h-12 px-3 rounded-xl border border-ink-200 text-base bg-white focus:outline-none focus:ring-2 focus:ring-maroon-500"
            >
              {specialties.map((sp) => (
                <option key={sp} value={sp}>
                  {sp}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="tabel-master-dpjp-field-3" className="block text-sm font-semibold text-ink-600 mb-2">
              SIP / Kode Dokter (opsional)
            </label>
            <input id="tabel-master-dpjp-field-3"
              type="text"
              placeholder="Contoh: SIP-440/208/B"
              value={kodeDokter}
              onChange={(e) => setKodeDokter(e.target.value)}
              className="min-w-0 w-full h-12 px-3 rounded-xl border border-ink-200 text-base focus:outline-none focus:ring-2 focus:ring-maroon-500"
            />
          </div>

          <div className="md:col-span-2 xl:col-span-3 flex justify-end items-center gap-2 border-t border-ink-100 pt-4">
            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                className="w-full sm:w-auto px-5 py-3 rounded-xl border border-ink-300 bg-white hover:bg-ink-50 text-ink-700 text-sm font-bold cursor-pointer"
              >
                Batal Edit
              </button>
            )}
            <button
              type="submit"
              className="w-full sm:w-auto px-5 py-3 rounded-xl bg-maroon-600 hover:bg-maroon-700 text-white font-bold text-sm shadow-xs transition-all cursor-pointer"
            >
              {editingId ? 'Simpan Perubahan' : 'Simpan DPJP'}
            </button>
          </div>
        </form>
      </div>

      {/* Tabel Daftar Master DPJP */}
      <div className="kartu min-w-0">
        <div className="px-6 py-4 border-b border-ink-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h3 className="text-lg font-bold text-ink-900">
              Daftar DPJP <span className="ml-2 rounded-full bg-maroon-50 px-2.5 py-1 text-sm text-maroon-700">{filteredDpjp.length}</span>
            </h3>
          </div>
          <div className="relative w-full sm:w-80">
            <Search className="w-4 h-4 text-ink-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              aria-label="Cari DPJP"
              placeholder="Cari DPJP…"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full h-12 pl-9 pr-3 py-2 rounded-xl border border-ink-300 text-sm focus:outline-none focus:ring-2 focus:ring-maroon-500"
            />
          </div>
        </div>

        <div {...geser.sifatWadah} id="tabel-master-dpjp" role="region" aria-label="Daftar DPJP" tabIndex={0}
          className={`overflow-x-auto geser-mendatar select-none ${geser.menggeser ? 'cursor-grabbing' : 'cursor-grab'}`}>
          <table className="w-full min-w-[1020px] table-fixed text-left border-collapse">
            <colgroup>
              {[300, 240, 100, 130, 250].map((width, index) => <col key={index} style={{ width }} />)}
            </colgroup>
            <thead>
              <tr className="bg-ink-50 border-b border-ink-200 text-sm font-semibold text-ink-600">
                <th className="py-4 px-5">Nama DPJP</th>
                <th className="py-4 px-5">Spesialisasi / KSM</th>
                <th className="py-4 px-4 text-center">Jadwal</th>
                <th className="py-4 px-4">Status</th>
                <th className="py-4 px-5 text-right">Kelola</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-ink-100 text-base">
              {filteredDpjp.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-ink-500">
                    Tidak ada nama DPJP yang cocok dengan pencarian.
                  </td>
                </tr>
              ) : (
                filteredDpjp.map((doc) => {
                  const count = usageCountMap[doc.nama] || 0;
                  return (
                    <tr key={doc.id} className="hover:bg-ink-50">
                      <td className="py-4 px-5">
                        <div className="font-bold text-ink-900">{doc.nama}</div>
                        {doc.kodeDokter && (
                          <div className="text-sm font-mono text-ink-500">
                            {doc.kodeDokter}
                          </div>
                        )}
                      </td>
                      <td className="py-4 px-5 text-base text-ink-700 font-medium">
                        {doc.spesialisasi}
                      </td>
                      <td className="py-4 px-4 text-center">
                        <span className="px-2 py-0.5 rounded-full bg-ink-100 text-ink-700 text-sm font-bold">
                          {count}
                        </span>
                      </td>
                      <td className="py-4 px-4">
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-sm font-semibold ${
                            doc.active
                              ? 'bg-green-50 text-green-700 border border-green-200'
                              : 'bg-maroon-50 text-maroon-700 border border-maroon-200'
                          }`}
                        >
                          {doc.active ? 'Aktif' : 'Nonaktif'}
                        </span>
                      </td>
                      <td className="py-4 px-5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            onClick={() => handleStartEdit(doc)}
                            title="Edit Nama / Spesialisasi DPJP"
                            className="p-2.5 rounded-lg border border-ink-200 hover:bg-ink-100 text-ink-700 cursor-pointer"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => onToggleDpjp(doc.id)}
                            title={doc.active ? 'Nonaktifkan DPJP' : 'Aktifkan DPJP'}
                            className="px-3 py-2 rounded-lg border border-ink-200 hover:bg-ink-100 text-sm font-semibold text-ink-700 cursor-pointer"
                          >
                            {doc.active ? 'Nonaktifkan' : 'Aktifkan'}
                          </button>
                          <button
                            onClick={() => onDeleteDpjp(doc.id)}
                            title="Hapus DPJP"
                            className="p-2.5 rounded-lg border border-maroon-200 hover:bg-maroon-50 text-maroon-600 cursor-pointer"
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
        <BilahGeser controlsId="tabel-master-dpjp" ukuran={geser.ukuran} geserKe={geser.geserKe}
          geserSejauh={geser.geserSejauh} adaKiri={geser.adaKiri} adaKanan={geser.adaKanan} />
      </div>
    </div>
  );
}
