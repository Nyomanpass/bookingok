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
      <div className="bg-white rounded-2xl border border-ink-200 shadow-xs overflow-hidden">
        <div className="bg-maroon-900 text-white px-5 py-4">
          <h2 className="text-base font-bold flex items-center gap-2">
            <UserPlus className="w-5 h-5 text-maroon-300" />
            Buat Akun Email Unit Baru
          </h2>
          <p className="text-sm text-maroon-200 mt-0.5">
            Daftarkan akun email resmi untuk masing-masing unit asal RS
          </p>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {formError && (
            <div className="p-3 rounded-xl bg-maroon-50 border border-maroon-200 text-maroon-700 text-sm font-semibold">
              {formError}
            </div>
          )}

          <div>
            <label className="block text-sm font-bold text-ink-700 mb-1">
              Email Unit <span className="text-maroon-500">*</span>
            </label>
            <input
              type="email"
              required
              placeholder="Contoh: poli.mata@gmail.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-ink-300 text-sm focus:outline-none focus:ring-2 focus:ring-maroon-500"
            />
          </div>

          <div>
            <label className="block text-sm font-bold text-ink-700 mb-1">
              Unit Asal / Ruangan <span className="text-maroon-500">*</span>
            </label>
            <select
              value={unitAsal}
              onChange={(e) => setUnitAsal(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-ink-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-maroon-500"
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
            <label className="block text-sm font-bold text-ink-700 mb-1">
              Nama PIC / Petugas Unit <span className="text-maroon-500">*</span>
            </label>
            <input
              type="text"
              required
              placeholder="Contoh: Ns. Ni Putu Eka, S.Kep"
              value={petugasName}
              onChange={(e) => setPetugasName(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-ink-300 text-sm focus:outline-none focus:ring-2 focus:ring-maroon-500"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-bold text-ink-700 mb-1">
                Peran Akses
              </label>
              <select
                value={role}
                onChange={(e) => setRole(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl border border-ink-300 text-sm font-semibold bg-white"
              >
                <option value="unit">Unit Asal</option>
                <option value="admin">Admin OK / IT</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-bold text-ink-700 mb-1">
                Password <span className="text-maroon-500">*</span>
              </label>
              <input
                type="text"
                required
                placeholder="Password unit"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl border border-ink-300 text-sm"
              />
            </div>
          </div>

          <button
            type="submit"
            className="w-full py-2.5 rounded-xl bg-maroon-600 hover:bg-maroon-700 text-white font-bold text-sm shadow-xs transition-all cursor-pointer"
          >
            Simpan Akun Email Unit
          </button>
        </form>
      </div>

      {/* Daftar Akun Email Unit Terdaftar */}
      <div className="lg:col-span-2 bg-white rounded-2xl border border-ink-200 shadow-xs overflow-hidden">
        <div className="px-6 py-4 border-b border-ink-200 flex items-center justify-between">
          <div>
            <h3 className="text-base font-bold text-ink-900">
              Daftar Akun Email Unit Rumah Sakit ({unitUsers.length} Akun)
            </h3>
            <p className="text-sm text-ink-500">
              Setiap transaksi booking otomatis mencatat email unit &amp; nama PIC penginput
            </p>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-ink-50 border-b border-ink-200 text-xs font-bold uppercase tracking-wider text-ink-600">
                <th className="py-3 px-4">Email Unit</th>
                <th className="py-3 px-4">Unit Asal</th>
                <th className="py-3 px-4">PIC Petugas</th>
                <th className="py-3 px-3">Role</th>
                <th className="py-3 px-3">Status</th>
                <th className="py-3 px-4 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-ink-200 text-sm sm:text-sm">
              {unitUsers.map((u) => {
                const isSelf = currentUser?.id === u.id;
                return (
                  <tr key={u.id} className="hover:bg-ink-50">
                    <td className="py-3 px-4 font-mono font-semibold text-maroon-800 text-sm">
                      {u.email}
                    </td>
                    <td className="py-3 px-4 font-medium text-ink-800 text-sm">{u.unitAsal}</td>
                    <td className="py-3 px-4 text-sm text-ink-700">{u.petugasName}</td>
                    <td className="py-3 px-3">
                      <span
                        className={`px-2 py-0.5 rounded-full text-xs font-bold uppercase ${
                          u.role === 'admin'
                            ? 'bg-gold-100 text-gold-800'
                            : 'bg-ink-100 text-ink-700'
                        }`}
                      >
                        {u.role}
                      </span>
                    </td>
                    <td className="py-3 px-3">
                      <span
                        className={`px-2 py-0.5 rounded-full text-sm font-semibold ${
                          u.active
                            ? 'bg-green-50 text-green-700 border border-green-200'
                            : 'bg-maroon-50 text-maroon-700 border border-maroon-200'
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
                            className="px-2.5 py-1 rounded-lg border border-ink-200 hover:bg-ink-100 text-sm font-semibold text-ink-700 cursor-pointer"
                          >
                            {u.active ? 'Nonaktifkan' : 'Aktifkan'}
                          </button>
                          <button
                            onClick={() => onDeleteUser(u.id)}
                            title="Hapus Akun"
                            className="p-1.5 rounded-lg border border-maroon-200 hover:bg-maroon-50 text-maroon-600 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ) : (
                        <span className="text-sm text-ink-400 italic">Sedang Login</span>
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
