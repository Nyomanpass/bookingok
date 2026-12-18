// Halaman login berbasis email unit, wajib dilewati sebelum mengakses sistem.
import { useState } from 'react';
import { AlertTriangle, Lock, Mail, X } from 'lucide-react';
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

  const kelasInput =
    'w-full pl-12 pr-4 py-3.5 rounded-xl border border-ink-300 bg-white text-base ' +
    'text-ink-900 placeholder:text-ink-400 transition-colors ' +
    'focus:outline-none focus:ring-2 focus:ring-maroon-600 focus:border-maroon-600';

  return (
    <div className="min-h-screen bg-ink-950 flex items-center justify-center p-5 relative overflow-hidden">
      {/* Latar: sapuan warna identitas BROS — hijau, emas, maroon */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-40 -right-32 w-[34rem] h-[34rem] rounded-full
          bg-green-700/25 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-48 -left-28 w-[32rem] h-[32rem] rounded-full
          bg-maroon-700/25 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-1/3 left-1/2 w-72 h-72 rounded-full
          bg-gold-500/10 blur-3xl"
      />

      <div className="relative w-full max-w-md">
        <div className="bg-white rounded-3xl shadow-modal overflow-hidden">
          {/* Garis aksen tiga warna logo */}
          <div className="h-1.5 bg-gradient-to-r from-green-700 via-gold-500 to-maroon-700" />

          <div className="px-8 py-9 sm:px-10">
            {/* Identitas rumah sakit */}
            <div className="flex flex-col items-center text-center mb-8">
              <BrosHospitalLogo size="lg" />
              <h1 className="mt-4 text-2xl font-extrabold text-ink-900">SIM-OK</h1>
              <p className="mt-1.5 text-base text-ink-500 leading-snug">
                Sistem Informasi Manajemen
                <br />
                Booking Kamar Operasi
              </p>
            </div>

            {errorMsg && (
              <div
                role="alert"
                className="mb-5 p-4 rounded-xl bg-maroon-50 border border-maroon-200
                  text-maroon-800 text-sm font-semibold flex items-start gap-2.5"
              >
                <AlertTriangle className="w-5 h-5 text-maroon-600 shrink-0 mt-px" />
                <span className="leading-snug">{errorMsg}</span>
              </div>
            )}

            {toast && (
              <div className="mb-5 p-4 rounded-xl bg-ink-900 text-white text-sm flex items-start justify-between gap-3">
                <span className="leading-snug">{toast.message}</span>
                <button
                  type="button"
                  onClick={onClearToast}
                  className="text-ink-400 hover:text-white shrink-0 cursor-pointer"
                  aria-label="Tutup pesan"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-5">
              <div>
                <label htmlFor="email-unit" className="block text-sm font-bold text-ink-700 mb-2">
                  Email unit <span className="text-maroon-600">*</span>
                </label>
                <div className="relative">
                  <Mail className="w-5 h-5 text-ink-400 absolute left-4 top-1/2 -translate-y-1/2" />
                  <input
                    id="email-unit"
                    type="email"
                    autoComplete="username"
                    required
                    placeholder="nama.unit@gmail.com"
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      setErrorMsg('');
                    }}
                    className={kelasInput}
                  />
                </div>
              </div>

              <div>
                <label htmlFor="password-unit" className="block text-sm font-bold text-ink-700 mb-2">
                  Password <span className="text-maroon-600">*</span>
                </label>
                <div className="relative">
                  <Lock className="w-5 h-5 text-ink-400 absolute left-4 top-1/2 -translate-y-1/2" />
                  <input
                    id="password-unit"
                    type="password"
                    autoComplete="current-password"
                    required
                    placeholder="••••••••"
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      setErrorMsg('');
                    }}
                    className={kelasInput}
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-3.5 rounded-xl bg-maroon-700 hover:bg-maroon-800
                  text-white font-bold text-base shadow-lift transition-colors
                  disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer
                  inline-flex items-center justify-center gap-2.5"
              >
                {submitting && (
                  <span className="w-4 h-4 rounded-full border-2 border-white/40 border-t-white animate-spin" />
                )}
                {submitting ? 'Memverifikasi akun...' : 'Masuk'}
              </button>
            </form>

            <p className="mt-7 pt-5 border-t border-ink-100 text-center text-sm text-ink-400 leading-snug">
              RSU Bali Royal · Akses terbatas untuk petugas unit
              <br />
              &amp; Instalasi Bedah Sentral
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
