// Dialog pengaturan akun:
//   - EditAkunDialog       Admin mengubah email, nama petugas, unit, peran.
//   - ResetPasswordDialog  Admin menyetel password baru untuk sebuah akun.
//   - GantiPasswordDialog  Setiap akun yang login mengganti password sendiri.
import { useState } from 'react';
import { Eye, EyeOff, KeyRound, LoaderCircle, UserCog, X } from 'lucide-react';
import { useReferensi } from '../lib/referensi.js';

const INPUT =
  'w-full h-12 px-3 rounded-xl border border-ink-200 bg-white text-base focus:outline-none focus:ring-2 focus:ring-maroon-500 disabled:bg-ink-50';

function ModalAkun({ ikon: Ikon, judul, subjudul, sibuk, onClose, onSubmit, labelSimpan, galat, children }) {
  return (
    <div
      className="fixed inset-0 z-50 bg-ink-900/60 backdrop-blur-xs flex items-center justify-center p-4"
      onKeyDown={(e) => {
        if (e.key === 'Escape' && !sibuk) onClose();
      }}
    >
      <form
        onSubmit={onSubmit}
        role="dialog"
        aria-modal="true"
        aria-label={judul}
        aria-busy={sibuk}
        className="bg-white rounded-2xl shadow-2xl w-full max-w-lg max-h-[calc(100dvh-2rem)] flex flex-col overflow-hidden border border-ink-200"
      >
        <div className="flex items-start justify-between gap-4 px-6 py-4 border-b border-ink-200">
          <div className="flex items-start gap-3">
            <div className="rounded-xl bg-maroon-50 p-2 text-maroon-700 shrink-0">
              <Ikon className="w-5 h-5" aria-hidden="true" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-ink-900">{judul}</h3>
              {subjudul && <p className="text-sm text-ink-500 break-all">{subjudul}</p>}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={sibuk}
            aria-label="Tutup"
            className="p-1.5 rounded-lg text-ink-500 hover:bg-ink-100 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-4 overflow-y-auto">
          {galat && (
            <div role="alert" className="p-3 rounded-xl bg-maroon-50 border border-maroon-200 text-maroon-700 text-sm font-semibold">
              {galat}
            </div>
          )}
          {children}
        </div>

        <div className="px-6 py-3.5 bg-ink-50 border-t border-ink-200 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            disabled={sibuk}
            className="px-4 py-2.5 rounded-xl border border-ink-300 bg-white text-ink-700 text-sm font-semibold hover:bg-ink-50 cursor-pointer"
          >
            Batal
          </button>
          <button
            type="submit"
            disabled={sibuk}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-maroon-700 hover:bg-maroon-800 text-white text-sm font-bold disabled:opacity-60 cursor-pointer"
          >
            {sibuk && <LoaderCircle className="w-4 h-4 animate-spin" aria-hidden="true" />}
            {sibuk ? 'Menyimpan...' : labelSimpan}
          </button>
        </div>
      </form>
    </div>
  );
}

function InputPassword({ id, label, value, onChange, disabled, autoFocus }) {
  const [lihat, setLihat] = useState(false);
  return (
    <div>
      <label htmlFor={id} className="block text-sm font-semibold text-ink-600 mb-2">
        {label} <span className="text-maroon-500">*</span>
      </label>
      <div className="relative">
        <input
          id={id}
          type={lihat ? 'text' : 'password'}
          autoComplete="new-password"
          required
          autoFocus={autoFocus}
          value={value}
          disabled={disabled}
          onChange={(e) => onChange(e.target.value)}
          className={`${INPUT} pr-11`}
        />
        <button
          type="button"
          onClick={() => setLihat((v) => !v)}
          aria-label={lihat ? 'Sembunyikan password' : 'Tampilkan password'}
          className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 rounded-lg text-ink-400 hover:text-ink-700 cursor-pointer"
        >
          {lihat ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
        </button>
      </div>
    </div>
  );
}

// Form password baru + konfirmasi, dipakai reset (Admin) dan ganti sendiri.
function useFormPassword() {
  const [password, setPassword] = useState('');
  const [konfirmasi, setKonfirmasi] = useState('');
  const periksa = () => {
    if (!password) return 'Password baru wajib diisi.';
    if (password !== konfirmasi) return 'Konfirmasi password tidak sama dengan password baru.';
    return '';
  };
  return { password, setPassword, konfirmasi, setKonfirmasi, periksa };
}

export function EditAkunDialog({ akun, isSelf, onClose, onSave }) {
  const { units } = useReferensi();
  const [form, setForm] = useState({
    email: akun.email,
    namaPetugas: akun.petugasName || '',
    unitAsal: akun.unitAsal,
    role: akun.role,
  });
  const [sibuk, setSibuk] = useState(false);
  const [galat, setGalat] = useState('');
  const daftarUnit = units.includes(akun.unitAsal) ? units : [akun.unitAsal, ...units];
  const ubah = (field) => (e) => setForm((prev) => ({ ...prev, [field]: e.target.value }));

  const simpan = async (e) => {
    e.preventDefault();
    setSibuk(true);
    setGalat('');
    const hasil = await onSave(akun.id, form);
    setSibuk(false);
    if (!hasil.ok) setGalat(hasil.error);
    else onClose();
  };

  return (
    <ModalAkun ikon={UserCog} judul="Edit akun" subjudul={akun.email} sibuk={sibuk}
      onClose={onClose} onSubmit={simpan} labelSimpan="Simpan perubahan" galat={galat}>
      <div>
        <label htmlFor="edit-akun-nama" className="block text-sm font-semibold text-ink-600 mb-2">
          Nama petugas <span className="text-maroon-500">*</span>
        </label>
        <input id="edit-akun-nama" type="text" required autoFocus value={form.namaPetugas}
          disabled={sibuk} onChange={ubah('namaPetugas')} className={INPUT} />
      </div>
      <div>
        <label htmlFor="edit-akun-email" className="block text-sm font-semibold text-ink-600 mb-2">
          Email unit <span className="text-maroon-500">*</span>
        </label>
        <input id="edit-akun-email" type="email" required value={form.email}
          disabled={sibuk} onChange={ubah('email')} className={INPUT} />
      </div>
      <div>
        <label htmlFor="edit-akun-unit" className="block text-sm font-semibold text-ink-600 mb-2">
          Unit asal <span className="text-maroon-500">*</span>
        </label>
        <select id="edit-akun-unit" value={form.unitAsal} disabled={sibuk}
          onChange={ubah('unitAsal')} className={INPUT}>
          {daftarUnit.map((u) => <option key={u} value={u}>{u}</option>)}
        </select>
      </div>
      <div>
        <label htmlFor="edit-akun-peran" className="block text-sm font-semibold text-ink-600 mb-2">Peran</label>
        <select id="edit-akun-peran" value={form.role} disabled={sibuk || isSelf}
          onChange={ubah('role')} className={INPUT}>
          <option value="unit">Unit Asal</option>
          <option value="admin">Admin OK / IT</option>
        </select>
        {isSelf && (
          <p className="mt-1.5 text-xs text-ink-500">Peran akun yang sedang Anda pakai tidak dapat diubah.</p>
        )}
      </div>
    </ModalAkun>
  );
}

export function ResetPasswordDialog({ akun, onClose, onReset }) {
  const f = useFormPassword();
  const [sibuk, setSibuk] = useState(false);
  const [galat, setGalat] = useState('');

  const simpan = async (e) => {
    e.preventDefault();
    const masalah = f.periksa();
    if (masalah) return setGalat(masalah);
    setSibuk(true);
    setGalat('');
    const hasil = await onReset(akun.id, f.password);
    setSibuk(false);
    if (!hasil.ok) setGalat(hasil.error);
    else onClose();
  };

  return (
    <ModalAkun ikon={KeyRound} judul="Reset password" subjudul={`${akun.petugasName} · ${akun.email}`}
      sibuk={sibuk} onClose={onClose} onSubmit={simpan} labelSimpan="Reset password" galat={galat}>
      <p className="text-sm text-ink-600">
        Akun ini akan keluar dari semua perangkat dan harus login dengan password baru.
        Sampaikan password baru kepada pemilik akun secara langsung.
      </p>
      <InputPassword id="reset-pw-baru" label="Password baru" value={f.password}
        onChange={(v) => { f.setPassword(v); setGalat(''); }} disabled={sibuk} autoFocus />
      <InputPassword id="reset-pw-konfirmasi" label="Konfirmasi password baru" value={f.konfirmasi}
        onChange={(v) => { f.setKonfirmasi(v); setGalat(''); }} disabled={sibuk} />
    </ModalAkun>
  );
}

export function GantiPasswordDialog({ user, onClose, onChange }) {
  const f = useFormPassword();
  const [sibuk, setSibuk] = useState(false);
  const [galat, setGalat] = useState('');

  const simpan = async (e) => {
    e.preventDefault();
    const masalah = f.periksa();
    if (masalah) return setGalat(masalah);
    setSibuk(true);
    setGalat('');
    const hasil = await onChange(f.password, f.konfirmasi);
    setSibuk(false);
    if (!hasil.ok) setGalat(hasil.error);
    else onClose();
  };

  return (
    <ModalAkun ikon={KeyRound} judul="Ganti password" subjudul={user.email} sibuk={sibuk}
      onClose={onClose} onSubmit={simpan} labelSimpan="Simpan password" galat={galat}>
      <InputPassword id="ganti-pw-baru" label="Password baru" value={f.password}
        onChange={(v) => { f.setPassword(v); setGalat(''); }} disabled={sibuk} autoFocus />
      <InputPassword id="ganti-pw-konfirmasi" label="Konfirmasi password baru" value={f.konfirmasi}
        onChange={(v) => { f.setKonfirmasi(v); setGalat(''); }} disabled={sibuk} />
      <p className="text-xs text-ink-500">
        Setelah disimpan, sesi login di perangkat lain akan dikeluarkan.
      </p>
    </ModalAkun>
  );
}
