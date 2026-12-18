// Pengelolaan akun email unit — khusus Admin (PRD 6.5).
import { useState } from 'react';
import { Trash2, UserPlus } from 'lucide-react';
import { useReferensi } from '../lib/referensi.js';

export default function UnitUsersManagementView({
  unitUsers,
  currentUser,
  onAddUser,
  onToggleUser,
  onDeleteUser,
}) {
  const { units } = useReferensi();
  const [email, setEmail] = useState('');
  const [petugasName, setPetugasName] = useState('');
  const [unitAsal, setUnitAsal] = useState(units[0]);
  const [role, setRole] = useState('unit');
  const [password, setPassword] = useState('');
  const [formError, setFormError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError('');
    const result = await onAddUser({
      email,
      petugasName,
      unitAsal,
      role,
      password,
    });
    if (!result.ok) {
      setFormError(result.error);
      return;
    }
    setEmail('');
    setPetugasName('');
    setPassword('');
    setRole('unit');
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
      {/* Form Tambah Akun Email Unit */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="bg-teal-900 text-white px-5 py-4">
          <h2 className="text-base font-bold flex items-center gap-2">
            <UserPlus className="w-5 h-5 text-teal-300" />
            Buat Akun Email Unit Baru
          </h2>
          <p className="text-xs text-teal-200 mt-0.5">
            Daftarkan akun email resmi untuk masing-masing unit asal RS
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
              Email Unit <span className="text-rose-500">*</span>
            </label>
            <input
              type="email"
              required
              placeholder="Contoh: poli.mata@gmail.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Unit Asal / Ruangan <span className="text-rose-500">*</span>
            </label>
            <select
              value={unitAsal}
              onChange={(e) => setUnitAsal(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-teal-500"
            >
              <option value="Instalasi Bedah Sentral (OK)">Instalasi Bedah Sentral (OK)</option>
              {units.map((u) => (
                <option key={u} value={u}>
                  {u}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Nama PIC / Petugas Unit <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              required
              placeholder="Contoh: Ns. Ni Putu Eka, S.Kep"
              value={petugasName}
              onChange={(e) => setPetugasName(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Peran Akses
              </label>
              <select
                value={role}
                onChange={(e) => setRole(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-xs font-semibold bg-white"
              >
                <option value="unit">Unit Asal</option>
                <option value="admin">Admin OK / IT</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Password <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                placeholder="Password unit"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm"
              />
            </div>
          </div>

          <button
            type="submit"
            className="w-full py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-bold text-sm shadow-xs transition-all cursor-pointer"
          >
            Simpan Akun Email Unit
          </button>
        </form>
      </div>

      {/* Daftar Akun Email Unit Terdaftar */}
      <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h3 className="text-base font-bold text-slate-900">
              Daftar Akun Email Unit Rumah Sakit ({unitUsers.length} Akun)
            </h3>
            <p className="text-xs text-slate-500">
              Setiap transaksi booking otomatis mencatat email unit &amp; nama PIC penginput
            </p>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-600">
                <th className="py-3 px-4">Email Unit</th>
                <th className="py-3 px-4">Unit Asal</th>
                <th className="py-3 px-4">PIC Petugas</th>
                <th className="py-3 px-3">Role</th>
                <th className="py-3 px-3">Status</th>
                <th className="py-3 px-4 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-xs sm:text-sm">
              {unitUsers.map((u) => {
                const isSelf = currentUser?.id === u.id;
                return (
                  <tr key={u.id} className="hover:bg-slate-50">
                    <td className="py-3 px-4 font-mono font-semibold text-teal-800 text-xs">
                      {u.email}
                    </td>
                    <td className="py-3 px-4 font-medium text-slate-800 text-xs">{u.unitAsal}</td>
                    <td className="py-3 px-4 text-xs text-slate-700">{u.petugasName}</td>
                    <td className="py-3 px-3">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[11px] font-bold uppercase ${
                          u.role === 'admin'
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-slate-100 text-slate-700'
                        }`}
                      >
                        {u.role}
                      </span>
                    </td>
                    <td className="py-3 px-3">
                      <span
                        className={`px-2 py-0.5 rounded-full text-xs font-semibold ${
                          u.active
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            : 'bg-rose-50 text-rose-700 border border-rose-200'
                        }`}
                      >
                        {u.active ? 'Aktif' : 'Nonaktif'}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      {!isSelf ? (
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            onClick={() => onToggleUser(u.id)}
                            title={u.active ? 'Nonaktifkan Akun' : 'Aktifkan Akun'}
                            className="px-2.5 py-1 rounded-lg border border-slate-200 hover:bg-slate-100 text-xs font-semibold text-slate-700 cursor-pointer"
                          >
                            {u.active ? 'Nonaktifkan' : 'Aktifkan'}
                          </button>
                          <button
                            onClick={() => onDeleteUser(u.id)}
                            title="Hapus Akun"
                            className="p-1.5 rounded-lg border border-rose-200 hover:bg-rose-50 text-rose-600 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ) : (
                        <span className="text-[11px] text-slate-400 italic">Sedang Login</span>
                      )}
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
