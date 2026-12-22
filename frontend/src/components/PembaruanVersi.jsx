// Pemberitahuan "versi baru tersedia" setelah aplikasi di-redeploy.
//
// Kode yang sedang berjalan di tab membawa __BUILD_ID__ miliknya sendiri.
// Komponen ini berkala membaca /version.json dari server (tanpa cache). Bila
// isinya berbeda, berarti server sudah menyajikan versi yang lebih baru dan
// petugas diminta memuat ulang halaman.
//
// Tidak memuat ulang otomatis: petugas bisa sedang mengisi formulir booking,
// dan reload paksa akan menghapus isian itu.
import { useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';

/* global __BUILD_ID__ */
const BUILD_SAAT_INI = typeof __BUILD_ID__ === 'string' ? __BUILD_ID__ : null;
const INTERVAL_CEK_MS = 2 * 60 * 1000; // setiap 2 menit

async function ambilBuildServer() {
  const res = await fetch(`/version.json?t=${Date.now()}`, { cache: 'no-store' });
  if (!res.ok) return null;
  const data = await res.json();
  return typeof data?.buildId === 'string' ? data.buildId : null;
}

export default function PembaruanVersi() {
  const [adaVersiBaru, setAdaVersiBaru] = useState(false);

  useEffect(() => {
    // Mode pengembangan (Vite dev) tidak punya version.json.
    if (import.meta.env.DEV || !BUILD_SAAT_INI) return undefined;

    let aktif = true;
    const cek = async () => {
      try {
        const buildServer = await ambilBuildServer();
        if (aktif && buildServer && buildServer !== BUILD_SAAT_INI) {
          setAdaVersiBaru(true);
        }
      } catch {
        // Server sedang restart saat redeploy — coba lagi di putaran berikut.
      }
    };

    const saatTerlihat = () => {
      if (document.visibilityState === 'visible') cek();
    };

    cek();
    const timer = setInterval(cek, INTERVAL_CEK_MS);
    document.addEventListener('visibilitychange', saatTerlihat);
    window.addEventListener('focus', cek);
    window.addEventListener('online', cek);
    return () => {
      aktif = false;
      clearInterval(timer);
      document.removeEventListener('visibilitychange', saatTerlihat);
      window.removeEventListener('focus', cek);
      window.removeEventListener('online', cek);
    };
  }, []);

  if (!adaVersiBaru) return null;

  return (
    <div
      role="status"
      className="fixed top-4 left-1/2 -translate-x-1/2 z-[70] w-[calc(100%-2rem)] max-w-xl print:hidden"
    >
      <div className="flex flex-col sm:flex-row sm:items-center gap-3 px-5 py-4 rounded-2xl bg-ink-900 text-white shadow-2xl border border-ink-700">
        <RefreshCw className="hidden sm:block w-5 h-5 shrink-0 text-gold-300" aria-hidden="true" />
        <div className="flex-1 text-sm">
          <p className="font-bold">Versi baru SIM-OK tersedia</p>
          <p className="text-ink-300">
            Simpan pekerjaan Anda, lalu muat ulang agar memakai versi terbaru.
          </p>
        </div>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="shrink-0 px-4 py-2 rounded-xl bg-white text-ink-900 text-sm font-bold hover:bg-ink-100 cursor-pointer"
        >
          Muat ulang sekarang
        </button>
      </div>
    </div>
  );
}
