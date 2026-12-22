// Pengelolaan akun email unit — khusus Admin (PRD 6.5).
import { useState } from 'react';
import { Trash2, UserPlus, Search, Pencil, KeyRound } from 'lucide-react';
import { EditAkunDialog, ResetPasswordDialog } from '../components/AkunDialogs.jsx';
import BilahGeser from '../components/BilahGeser.jsx';
import { useGeserMendatar } from '../lib/geser.js';
import { useReferensi } from '../lib/referensi.js';

export default function UnitUsersManagementView({
  unitUsers,
  currentUser,
  onAddUser,
  onToggleUser,
  onDeleteUser,
  onUpdateUser,
  onResetPassword,
}) {
  const [akunDiedit, setAkunDiedit] = useState(null);
  const [akunDireset, setAkunDireset] = useState(null);
  const geser = useGeserMendatar();
  const { units } = useReferensi();
  const [searchTerm, setSearchTerm] = useState('');
  const query = searchTerm.trim().toLowerCase();
  const filteredUsers = unitUsers.filter((user) =>
    [user.email, user.unitAsal, user.petugasName].some((value) => (value || '').toLowerCase().includes(query))
  );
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
    <div className="min-w-0 space-y-5">
      {/* Form Tambah Akun Email Unit */}
      <div className="kartu min-w-0">
        <div className="px-5 py-4 border-b border-ink-100 text-ink-900">
          <h2 className="text-lg font-bold flex items-center gap-2">
            <UserPlus className="w-5 h-5 text-maroon-700" />
            Tambah Akun
          </h2>
        </div>

        <form onSubmit={handleSubmit} className="p-5 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {formError && (
            <div role="alert" className="md:col-span-2 xl:col-span-3 p-3 rounded-xl bg-maroon-50 border border-maroon-200 text-maroon-700 text-sm font-semibold">
              {formError}
            </div>
          )}

          <div>
            <label htmlFor="tabel-akun-unit-field-1" className="block text-sm font-semibold text-ink-600 mb-2">
              Email Unit <span className="text-maroon-500">*</span>
            </label>
            <input id="tabel-akun-unit-field-1"
              type="email"
              required
              placeholder="Contoh: poli.mata@gmail.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="min-w-0 w-full h-12 px-3 rounded-xl border border-ink-200 text-base focus:outline-none focus:ring-2 focus:ring-maroon-500"
            />
          </div>

          <div>
            <label htmlFor="tabel-akun-unit-field-2" className="block text-sm font-semibold text-ink-600 mb-2">
              Unit Asal <span className="text-maroon-500">*</span>
            </label>
            <select id="tabel-akun-unit-field-2"
              value={unitAsal}
              onChange={(e) => setUnitAsal(e.target.value)}
              className="min-w-0 w-full h-12 px-3 rounded-xl border border-ink-200 text-base bg-white focus:outline-none focus:ring-2 focus:ring-maroon-500"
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
            <label htmlFor="tabel-akun-unit-field-3" className="block text-sm font-semibold text-ink-600 mb-2">
              Nama Petugas <span className="text-maroon-500">*</span>
            </label>
            <input id="tabel-akun-unit-field-3"
              type="text"
              required
              placeholder="Contoh: Ns. Ni Putu Eka, S.Kep"
              value={petugasName}
              onChange={(e) => setPetugasName(e.target.value)}
              className="min-w-0 w-full h-12 px-3 rounded-xl border border-ink-200 text-base focus:outline-none focus:ring-2 focus:ring-maroon-500"
            />
          </div>

          <div className="contents">
            <div>
              <label htmlFor="tabel-akun-unit-field-4" className="block text-sm font-semibold text-ink-600 mb-2">
                Peran
              </label>
              <select id="tabel-akun-unit-field-4"
                value={role}
                onChange={(e) => setRole(e.target.value)}
                className="min-w-0 w-full h-12 px-3 rounded-xl border border-ink-200 text-base font-semibold bg-white"
              >
                <option value="unit">Unit Asal</option>
                <option value="admin">Admin OK / IT</option>
              </select>
            </div>
            <div>
              <label htmlFor="tabel-akun-unit-field-5" className="block text-sm font-semibold text-ink-600 mb-2">
                Password <span className="text-maroon-500">*</span>
              </label>
              <input id="tabel-akun-unit-field-5"
                type="password"
                autoComplete="new-password"
                required
                placeholder="Password unit"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="min-w-0 w-full h-12 px-3 rounded-xl border border-ink-200 text-base"
              />
            </div>
          </div>

          <div className="md:col-span-2 xl:col-span-3 flex justify-end border-t border-ink-100 pt-4">
          <button
            type="submit"
            className="w-full sm:w-auto px-5 py-3 rounded-xl bg-maroon-600 hover:bg-maroon-700 text-white font-bold text-sm shadow-xs transition-all cursor-pointer"
          >
            Simpan Akun
          </button>
          </div>
        </form>
      </div>

      {/* Daftar Akun Email Unit Terdaftar */}
      <div className="kartu min-w-0">
        <div className="px-6 py-4 border-b border-ink-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h3 className="text-lg font-bold text-ink-900">
              Daftar Akun <span className="ml-2 rounded-full bg-maroon-50 px-2.5 py-1 text-sm text-maroon-700">{filteredUsers.length}</span>
            </h3>
          </div>
          <div className="relative w-full sm:w-80">
            <Search className="w-4 h-4 text-ink-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input type="search" aria-label="Cari akun unit" placeholder="Cari akun…" value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full h-12 pl-9 pr-3 rounded-xl border border-ink-200 text-base" />
          </div>
        </div>

        <div {...geser.sifatWadah} id="tabel-akun-unit" role="region" aria-label="Daftar akun unit" tabIndex={0}
          className={`overflow-x-auto geser-mendatar select-none ${geser.menggeser ? 'cursor-grabbing' : 'cursor-grab'}`}>
          <table className="w-full min-w-[1290px] table-fixed text-left border-collapse">
            <colgroup>
              {[270, 220, 230, 110, 120, 340].map((width, index) => <col key={index} style={{ width }} />)}
            </colgroup>
            <thead>
              <tr className="bg-ink-50 border-b border-ink-200 text-sm font-semibold text-ink-600">
                <th className="py-4 px-5">Email Unit</th>
                <th className="py-4 px-5">Unit Asal</th>
                <th className="py-4 px-5">Petugas</th>
                <th className="py-4 px-4">Peran</th>
                <th className="py-4 px-4">Status</th>
                <th className="py-4 px-5 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-ink-100 text-base">
              {filteredUsers.length === 0 && <tr><td colSpan={6} className="py-10 text-center text-ink-500">Tidak ada akun yang ditemukan.</td></tr>}
              {filteredUsers.map((u) => {
                const isSelf = currentUser?.id === u.id;
                return (
                  <tr key={u.id} className="hover:bg-ink-50">
                    <td className="py-4 px-5 font-semibold text-ink-900 break-words">
                      {u.email}
                    </td>
                    <td className="py-4 px-5 font-medium text-ink-800">{u.unitAsal}</td>
                    <td className="py-4 px-5 text-base text-ink-700">{u.petugasName}</td>
                    <td className="py-4 px-4">
                      <span
                        className={`px-2 py-0.5 rounded-full text-sm font-semibold ${
                          u.role === 'admin'
                            ? 'bg-gold-100 text-gold-800'
                            : 'bg-ink-100 text-ink-700'
                        }`}
                      >
                        {u.role === 'admin' ? 'Admin' : 'Unit'}
                      </span>
                    </td>
                    <td className="py-4 px-4">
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
                    <td className="py-4 px-5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          onClick={() => setAkunDiedit(u)}
                          title="Edit akun"
                          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-ink-200 hover:bg-ink-100 text-sm font-semibold text-ink-700 cursor-pointer"
                        >
                          <Pencil className="w-4 h-4" /> Edit
                        </button>
                        {!isSelf && (
                          <button
                            onClick={() => setAkunDireset(u)}
                            title="Reset password akun ini"
                            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-gold-200 hover:bg-gold-50 text-sm font-semibold text-gold-800 cursor-pointer"
                          >
                            <KeyRound className="w-4 h-4" /> Reset
                          </button>
                        )}
                      {!isSelf ? (
                        <>
                          <button
                            onClick={() => onToggleUser(u.id)}
                            title={u.active ? 'Nonaktifkan Akun' : 'Aktifkan Akun'}
                            className="px-3 py-2 rounded-lg border border-ink-200 hover:bg-ink-100 text-sm font-semibold text-ink-700 cursor-pointer"
                          >
                            {u.active ? 'Nonaktifkan' : 'Aktifkan'}
                          </button>
                          <button
                            onClick={() => onDeleteUser(u.id)}
                            title="Hapus Akun"
                            className="p-2.5 rounded-lg border border-maroon-200 hover:bg-maroon-50 text-maroon-600 cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </>
                      ) : (
                        <span className="text-sm text-ink-400 italic">Sedang Login</span>
                      )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {akunDiedit && (
          <EditAkunDialog
            akun={akunDiedit}
            isSelf={currentUser?.id === akunDiedit.id}
            onClose={() => setAkunDiedit(null)}
            onSave={onUpdateUser}
          />
        )}
        {akunDireset && (
          <ResetPasswordDialog
            akun={akunDireset}
            onClose={() => setAkunDireset(null)}
            onReset={onResetPassword}
          />
        )}
        <BilahGeser controlsId="tabel-akun-unit" ukuran={geser.ukuran} geserKe={geser.geserKe}
          geserSejauh={geser.geserSejauh} adaKiri={geser.adaKiri} adaKanan={geser.adaKanan} />
      </div>
    </div>
  );
}
