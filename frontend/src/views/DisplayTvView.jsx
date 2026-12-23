// Layar TV Acara OK (dibuka lewat ?display=<kode>) — WAJIB login.
//
// Halaman ini berdiri sendiri (tanpa sidebar aplikasi). Data diambil dari
// /api/display/data yang hanya menjawab bila sesi login valid; bila belum
// login atau sesi berakhir, yang tampil adalah halaman login, lalu display
// langsung muncul setelah berhasil masuk. Data disegarkan tiap 30 detik dan
// saat tab kembali aktif.
import { useCallback, useEffect, useState } from 'react';
import { MonitorX } from 'lucide-react';
import { ApiError, api, pesanGalat } from '../lib/api.js';
import { bacaKodeDisplay } from '../lib/acaraOk.js';
import ReferensiProvider from '../components/ReferensiProvider.jsx';
import LayarMemuat from '../components/LayarMemuat.jsx';
import UnitEmailLoginScreen from './UnitEmailLoginScreen.jsx';
import DisplayAcaraOkView from './DisplayAcaraOkView.jsx';

const INTERVAL_SEGARKAN_MS = 30_000;

function LayarGalat({ pesan }) {
  return (
    <div className="min-h-screen grid place-items-center bg-ink-100 p-6">
      <div className="bg-white rounded-2xl p-8 max-w-lg text-center space-y-4 shadow-lift border-t-4 border-maroon-700">
        <MonitorX className="w-14 h-14 mx-auto text-maroon-700" />
        <p className="text-xl font-bold text-ink-900">Display tidak dapat ditampilkan</p>
        <p className="text-ink-600">{pesan}</p>
        <p className="text-sm text-ink-500">Halaman akan mencoba lagi otomatis.</p>
      </div>
    </div>
  );
}

export default function DisplayTvView() {
  const [kode] = useState(bacaKodeDisplay);
  const [tanggalAktif, setTanggalAktif] = useState(null);
  const [data, setData] = useState(null);
  const [galat, setGalat] = useState(null);
  const [perluLogin, setPerluLogin] = useState(false);

  const muat = useCallback(async () => {
    try {
      const hasil = await api.dataDisplay(kode, tanggalAktif);
      setData(hasil);
      setGalat(null);
      setPerluLogin(false);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        // Belum login / sesi berakhir: data pasien disembunyikan.
        setData(null);
        setPerluLogin(true);
        return;
      }
      // Gangguan jaringan sesaat: data lama tetap tampil.
      setGalat(pesanGalat(err));
    }
  }, [kode, tanggalAktif]);

  useEffect(() => {
    if (perluLogin) return undefined;
    muat();
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') muat();
    }, INTERVAL_SEGARKAN_MS);
    const saatFokus = () => {
      if (document.visibilityState === 'visible') muat();
    };
    document.addEventListener('visibilitychange', saatFokus);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', saatFokus);
    };
  }, [muat, perluLogin]);

  const handleLogin = async (email, password) => {
    try {
      await api.login(email.trim().toLowerCase(), password);
      setPerluLogin(false); // memicu pemuatan data display
      return { ok: true };
    } catch (err) {
      return { ok: false, error: pesanGalat(err) };
    }
  };

  const handleLogout = async () => {
    try {
      await api.logout();
    } catch {
      // Tetap sembunyikan data walau permintaan logout gagal.
    }
    setData(null);
    setPerluLogin(true);
  };

  if (perluLogin) {
    return <UnitEmailLoginScreen onLogin={handleLogin} toast={null} onClearToast={() => {}} />;
  }
  if (!data) {
    return galat ? <LayarGalat pesan={galat} /> : <LayarMemuat pesan="Memuat display Acara OK..." />;
  }

  return (
    <ReferensiProvider nilai={{ rooms: data.rooms, allRooms: data.allRooms, hariIni: data.hariIni }}>
      {galat && (
        <div className="fixed top-2 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-lg bg-maroon-700 text-white text-sm font-semibold shadow-lift">
          Gagal memperbarui data: {galat}
        </div>
      )}
      <DisplayAcaraOkView
        kode={kode}
        schedules={data.bookings}
        onTanggalAktif={setTanggalAktif}
        onKeluar={handleLogout}
      />
    </ReferensiProvider>
  );
}
