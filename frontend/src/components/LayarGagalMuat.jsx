// Layar galat ketika data tidak bisa dimuat dari server RS.
import { AlertTriangle, RotateCcw, LogOut } from 'lucide-react';

export default function LayarGagalMuat({ pesan, onCoba, onKeluar }) {
  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-100 via-rose-50/50 to-amber-50/40 flex items-center justify-center p-4">
      <div className="max-w-lg w-full bg-white rounded-3xl shadow-xl border border-slate-200/90 overflow-hidden">
        <div className="bg-rose-600 px-6 py-4 flex items-center gap-3 text-white">
          <AlertTriangle className="w-6 h-6 shrink-0" />
          <div>
            <h1 className="font-bold text-lg leading-tight">Data tidak dapat dimuat</h1>
            <p className="text-rose-100 text-xs">SIM-OK tidak bisa membaca data dari server RS</p>
          </div>
        </div>

        <div className="p-6 space-y-5">
          <p className="text-sm text-slate-700 leading-relaxed bg-rose-50 border border-rose-200 rounded-xl p-3.5">
            {pesan}
          </p>

          <div className="text-xs text-slate-500 space-y-1.5 leading-relaxed">
            <p className="font-semibold text-slate-600">Yang biasanya perlu diperiksa:</p>
            <ul className="list-disc list-inside space-y-1">
              <li>Server API SIM-OK sedang berjalan (<code className="text-slate-700">npm run server</code>)</li>
              <li>PostgreSQL aktif dan database sudah dimigrasi</li>
              <li>Koneksi jaringan ke server RS</li>
            </ul>
            <p className="pt-1">
              Bila berlanjut, hubungi bagian IT Rumah Sakit — jangan memasukkan
              jadwal operasi secara manual di luar sistem.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row gap-2.5">
            <button
              type="button"
              onClick={onCoba}
              className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-teal-700 text-white text-sm font-semibold hover:bg-teal-800 transition-colors"
            >
              <RotateCcw className="w-4 h-4" />
              Coba Muat Ulang
            </button>
            <button
              type="button"
              onClick={onKeluar}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-slate-300 text-slate-600 text-sm font-semibold hover:bg-slate-50 transition-colors"
            >
              <LogOut className="w-4 h-4" />
              Keluar
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
