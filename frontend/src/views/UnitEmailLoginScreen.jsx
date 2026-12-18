// Halaman login berbasis email unit, wajib dilewati sebelum mengakses sistem.
import { useState } from 'react';
import { AlertTriangle, Lock, Mail } from 'lucide-react';
import BrosHospitalLogo from '../components/BrosHospitalLogo.jsx';

export default function UnitEmailLoginScreen({ onLogin, toast, onClearToast }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setErrorMsg('');
    const result = await onLogin(email, password);
    setSubmitting(false);
    if (!result.ok) {
      setErrorMsg(result.error);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-100 via-teal-50/60 to-amber-50/40 flex items-center justify-center p-4">
      <div className="max-w-md w-full bg-white rounded-3xl shadow-xl border border-slate-200/90 overflow-hidden">
        {/* Garis aksen warna identitas BROS Hospital (Hijau & Emas) */}
        <div className="h-2 bg-gradient-to-r from-[#2e7d5b] via-[#c59b5f] to-[#2e7d5b]" />

        <div className="p-7 sm:p-9">
          {/* Logo & Identitas BROS Hospital */}
          <div className="flex flex-col items-center text-center mb-7">
            <div className="mb-3">
              <BrosHospitalLogo size="lg" />
            </div>
            <h1 className="text-base sm:text-lg font-extrabold text-slate-900 tracking-tight">
              BROS HOSPITAL
            </h1>
            <p className="text-xs font-semibold text-[#2e7d5b] mt-0.5">
              Sistem Informasi &amp; Booking Kamar Operasi (SIM-OK)
            </p>
            <p className="text-[11px] text-slate-500 mt-1">
              Instalasi Bedah Sentral • OK 1 – OK 4
            </p>
          </div>

          {errorMsg && (
            <div className="mb-4 p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {toast && (
            <div className="mb-4 p-3 rounded-xl bg-slate-800 text-white text-xs flex items-center justify-between">
              <span>{toast.message}</span>
              <button onClick={onClearToast} className="text-slate-300 hover:text-white ml-2">
                ✕
              </button>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                Email Unit <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  required
                  autoComplete="username"
                  placeholder="Masukkan email unit Anda"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    setErrorMsg('');
                  }}
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#2e7d5b] focus:border-[#2e7d5b]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                Password <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="password"
                  required
                  autoComplete="current-password"
                  placeholder="Masukkan password"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    setErrorMsg('');
                  }}
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#2e7d5b] focus:border-[#2e7d5b]"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3 rounded-xl bg-[#2e7d5b] hover:bg-[#246348] text-white font-bold text-sm shadow-md transition-all cursor-pointer"
            >
              {submitting ? 'Memverifikasi Akun...' : 'Masuk'}
            </button>
          </form>

          <div className="mt-6 pt-4 border-t border-slate-100 text-center">
            <p className="text-[11px] text-slate-400">
              RSU Bali Royal • Akses Terbatas Petugas Unit &amp; Instalasi Bedah Sentral
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
