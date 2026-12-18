// Layar galat ketika data tidak bisa dimuat dari server RS.
import { AlertTriangle, RotateCcw, LogOut } from 'lucide-react';

export default function LayarGagalMuat({ pesan, onCoba, onKeluar }) {
  return (
    <div className="min-h-screen bg-ink-100 flex items-center justify-center p-5">
      <div className="max-w-lg w-full bg-white rounded-3xl shadow-modal overflow-hidden">
        <div className="bg-maroon-700 px-7 py-5 flex items-center gap-4 text-white">
          <AlertTriangle className="w-6 h-6 shrink-0" />
          <div>
            <h1 className="font-extrabold text-xl leading-tight">Data tidak dapat dimuat</h1>
            <p className="text-maroon-100 text-sm mt-0.5">
              SIM-OK tidak bisa membaca data dari server RS
            </p>
          </div>
        </div>

        <div className="p-6 space-y-5">
          <p className="text-sm text-ink-700 leading-relaxed bg-maroon-50 border border-maroon-200 rounded-xl p-3.5">
            {pesan}
          </p>

          <div className="text-sm text-ink-500 space-y-1.5 leading-relaxed">
            <p className="font-semibold text-ink-600">Yang biasanya perlu diperiksa:</p>
            <ul className="list-disc list-inside space-y-1">
              <li>
                Server API SIM-OK sedang berjalan —{' '}
                <code className="px-1.5 py-0.5 rounded bg-ink-100 text-ink-800 font-semibold">
                  npm run dev
                </code>
              </li>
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
              className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-maroon-700 text-white text-sm font-semibold hover:bg-maroon-800 transition-colors"
            >
              <RotateCcw className="w-4 h-4" />
              Coba Muat Ulang
            </button>
            <button
              type="button"
              onClick={onKeluar}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-ink-300 text-ink-600 text-sm font-semibold hover:bg-ink-50 transition-colors"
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
