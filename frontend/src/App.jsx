// ============================================================================
// SIM-OK BROS HOSPITAL — Komponen utama aplikasi.
//
// Berkas ini adalah "kerangka" aplikasi: mengurus sesi login, memuat data dari
// backend, dan memilih tampilan mana yang ditampilkan. Seluruh tampilan
// layarnya berada di ./views dan komponen kecil yang dipakai bersama di
// ./components.
//
// Seluruh data — jadwal operasi, akun unit, master DPJP, dan data referensi —
// berasal dari backend PostgreSQL lewat /api/*. Tidak ada penyimpanan di
// localStorage dan tidak ada fallback diam-diam: setiap kegagalan penulisan
// ditampilkan apa adanya kepada petugas (menutup T-04 pada PRD).
// ============================================================================

import {
  useState,
  useEffect,
  useMemo,
  useCallback,
} from 'react';
import {
  PlusCircle,
  ClipboardList,
  LayoutDashboard,
  Activity,
  CheckCircle2,
  AlertTriangle,
  Stethoscope,
  RotateCcw,
  LogOut,
  CalendarDays,
  Mail,
  Users,
} from 'lucide-react';

import { ApiError, api, pesanGalat } from './lib/api.js';
import {
  setHariIniServer,
  getLocalTodayString,
  getCurrentMonthString,
  formatHour,
} from './lib/waktu.js';

import BrosHospitalLogo from './components/BrosHospitalLogo.jsx';
import LayarMemuat from './components/LayarMemuat.jsx';
import LayarGagalMuat from './components/LayarGagalMuat.jsx';
import ScheduleDetailModal from './components/ScheduleDetailModal.jsx';
import ReferensiProvider from './components/ReferensiProvider.jsx';
import UnitEmailLoginScreen from './views/UnitEmailLoginScreen.jsx';
import DashboardView from './views/DashboardView.jsx';
import MonthlySlotCalendarView from './views/MonthlySlotCalendarView.jsx';
import BookingFormView from './views/BookingFormView.jsx';
import AllRecapView from './views/AllRecapView.jsx';
import RoomRecapView from './views/RoomRecapView.jsx';
import MasterDpjpManagementView from './views/MasterDpjpManagementView.jsx';
import UnitUsersManagementView from './views/UnitUsersManagementView.jsx';

// Bentuk data dari API disesuaikan dengan nama field yang dipakai komponen.
const keAkunUnit = (u) => ({
  id: u.id,
  email: u.email,
  petugasName: u.namaPetugas,
  unitAsal: u.unitAsal,
  role: u.role,
  active: Boolean(u.aktif),
});

// Komponen memakai `petugasName`; API mengirim `namaPetugas` (lihat PRD 6.3).
const keSesi = (user) => ({ ...user, petugasName: user.namaPetugas });

const keDpjp = (d) => ({
  id: d.id,
  nama: d.nama,
  spesialisasi: d.spesialisasi || '',
  kodeDokter: d.kodeDokter || '',
  active: Boolean(d.aktif),
});

// Seberapa sering jadwal disegarkan ulang dari server selama aplikasi terbuka.
// Prototipe hanya memuat data sekali sehingga antar-petugas bisa melihat data
// basi (PRD T-07); di sini jadwal ditarik ulang berkala dan setiap kali tab
// aplikasi kembali aktif.
const INTERVAL_SEGARKAN_MS = 30_000;

export default function App() {
  // --- Sesi login (sumbernya cookie httpOnly di server, bukan localStorage) --
  const [currentUser, setCurrentUser] = useState(null);
  const [sesiDiperiksa, setSesiDiperiksa] = useState(false);

  // --- Data dari server -----------------------------------------------------
  const [referensi, setReferensi] = useState(null);
  const [schedules, setSchedules] = useState([]);
  const [unitUsers, setUnitUsers] = useState([]);
  const [dpjpList, setDpjpList] = useState([]);
  const [memuatData, setMemuatData] = useState(false);
  const [galatMuat, setGalatMuat] = useState(null);

  // Navigasi Tab Utama
  const [activeTab, setActiveTab] = useState('dashboard');

  // Tanggal terpilih pada Dashboard Harian
  const [selectedDate, setSelectedDate] = useState(getLocalTodayString(0));

  // Bulan terpilih pada Kalender Slot 1 Bulan
  const [selectedMonth, setSelectedMonth] = useState(getCurrentMonthString());

  // State untuk prefill form booking saat klik dari slot kosong
  const [bookingPrefill, setBookingPrefill] = useState(null);

  // Modal Detail Tindakan
  const [selectedScheduleDetail, setSelectedScheduleDetail] = useState(null);

  // Notifikasi Toast
  const [toast, setToast] = useState(null);

  const isAdmin = currentUser?.role === 'admin';

  // Daftar DPJP Aktif untuk Form Booking
  const activeDpjpList = useMemo(() => dpjpList.filter((d) => d.active), [dpjpList]);

  const showToast = useCallback((message, type = 'success') => {
    setToast({ message, type });
    setTimeout(() => {
      setToast(null);
    }, 4200);
  }, []);

  // Sesi berakhir di tengah pemakaian → kembalikan ke halaman login.
  const tanganiGalat = useCallback(
    (err, pesanDefault) => {
      if (err instanceof ApiError && err.status === 401) {
        setCurrentUser(null);
        showToast('Sesi Anda telah berakhir. Silakan login kembali.', 'error');
        return;
      }
      showToast(pesanDefault ? `${pesanDefault} ${pesanGalat(err)}` : pesanGalat(err), 'error');
    },
    [showToast]
  );

  // --- Memuat seluruh data milik pengguna yang sedang login -----------------
  const muatSemuaData = useCallback(
    async (pengguna) => {
      setMemuatData(true);
      setGalatMuat(null);
      try {
        const adminAktif = pengguna.role === 'admin';
        const [ref, bookings, dpjp, users] = await Promise.all([
          api.referensi(),
          api.bookings(),
          api.dpjp(),
          adminAktif ? api.users() : Promise.resolve([]),
        ]);

        // "Hari ini" mengikuti tanggal server RS (PRD T-13).
        setHariIniServer(ref.hariIni);
        setReferensi(ref);
        setSchedules(bookings);
        setDpjpList(dpjp.map(keDpjp));
        setUnitUsers(users.map(keAkunUnit));
      } catch (err) {
        setGalatMuat(pesanGalat(err));
        if (err instanceof ApiError && err.status === 401) setCurrentUser(null);
      } finally {
        setMemuatData(false);
      }
    },
    []
  );

  // Menarik ulang jadwal dari server. Dipakai setiap selesai mengubah data
  // supaya yang tampil selalu kondisi sebenarnya di database, bukan tebakan
  // hasil pembaruan lokal.
  const segarkanJadwal = useCallback(async () => {
    try {
      setSchedules(await api.bookings());
    } catch (err) {
      tanganiGalat(err, 'Gagal menyegarkan jadwal:');
    }
  }, [tanganiGalat]);

  const segarkanDpjp = useCallback(async () => {
    try {
      setDpjpList((await api.dpjp()).map(keDpjp));
    } catch (err) {
      tanganiGalat(err, 'Gagal menyegarkan master DPJP:');
    }
  }, [tanganiGalat]);

  const segarkanAkun = useCallback(async () => {
    try {
      setUnitUsers((await api.users()).map(keAkunUnit));
    } catch (err) {
      tanganiGalat(err, 'Gagal menyegarkan daftar akun:');
    }
  }, [tanganiGalat]);

  // --- Pemulihan sesi saat halaman dimuat ----------------------------------
  useEffect(() => {
    let aktif = true;
    (async () => {
      try {
        const { user } = await api.session();
        if (aktif && user) setCurrentUser(keSesi(user));
      } catch (err) {
        if (aktif) setGalatMuat(pesanGalat(err));
      } finally {
        if (aktif) setSesiDiperiksa(true);
      }
    })();
    return () => {
      aktif = false;
    };
  }, []);

  // Muat data begitu pengguna dikenali.
  useEffect(() => {
    if (currentUser) muatSemuaData(currentUser);
  }, [currentUser, muatSemuaData]);

  // Segarkan jadwal berkala & saat tab kembali aktif (PRD T-07).
  useEffect(() => {
    if (!currentUser) return undefined;

    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') segarkanJadwal();
    }, INTERVAL_SEGARKAN_MS);

    const saatFokus = () => {
      if (document.visibilityState === 'visible') segarkanJadwal();
    };
    document.addEventListener('visibilitychange', saatFokus);

    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', saatFokus);
    };
  }, [currentUser, segarkanJadwal]);

  // --- Autentikasi ----------------------------------------------------------
  const handleLogin = async (email, password) => {
    try {
      const { user } = await api.login(email.trim().toLowerCase(), password);
      setCurrentUser(keSesi(user));
      setActiveTab('dashboard');
      showToast(`Selamat datang, ${user.namaPetugas} (${user.email}).`);
      return { ok: true };
    } catch (err) {
      return { ok: false, error: pesanGalat(err) };
    }
  };

  const handleLogout = async () => {
    try {
      await api.logout();
    } catch {
      // Walau permintaan logout gagal, sesi lokal tetap dibersihkan.
    }
    setCurrentUser(null);
    setSchedules([]);
    setUnitUsers([]);
    setDpjpList([]);
    setReferensi(null);
    setSelectedScheduleDetail(null);
    showToast('Anda telah keluar dari sesi akun unit.', 'info');
  };

  // --- Akun email unit (khusus Admin) --------------------------------------
  const handleAddUnitUser = async (newUserObj) => {
    try {
      await api.buatUser({
        email: newUserObj.email.trim().toLowerCase(),
        namaPetugas: newUserObj.petugasName.trim(),
        unitAsal: newUserObj.unitAsal.trim(),
        role: newUserObj.role || 'unit',
        password: newUserObj.password,
      });
      await segarkanAkun();
      showToast(`Akun unit "${newUserObj.email.trim().toLowerCase()}" berhasil ditambahkan.`);
      return { ok: true };
    } catch (err) {
      return { ok: false, error: pesanGalat(err) };
    }
  };

  const handleToggleUnitUser = async (userId) => {
    try {
      const { aktif } = await api.toggleUser(userId);
      await segarkanAkun();
      showToast(`Akun email unit ${aktif ? 'diaktifkan' : 'dinonaktifkan'}.`);
    } catch (err) {
      tanganiGalat(err);
    }
  };

  const handleDeleteUnitUser = async (userId) => {
    try {
      await api.hapusUser(userId);
      await segarkanAkun();
      showToast('Akun email unit telah dihapus.', 'info');
    } catch (err) {
      tanganiGalat(err);
    }
  };

  // --- Master DPJP (khusus Admin) ------------------------------------------
  const handleAddDpjp = async (dpjpObj) => {
    try {
      await api.buatDpjp({
        nama: dpjpObj.nama.trim(),
        spesialisasi: dpjpObj.spesialisasi.trim(),
        kodeDokter: (dpjpObj.kodeDokter || '').trim(),
      });
      await segarkanDpjp();
      showToast(`DPJP "${dpjpObj.nama.trim()}" berhasil ditambahkan ke daftar dokter.`);
      return { ok: true };
    } catch (err) {
      return { ok: false, error: pesanGalat(err) };
    }
  };

  const handleUpdateDpjp = async (id, updatedObj) => {
    try {
      await api.ubahDpjp(id, {
        nama: updatedObj.nama.trim(),
        spesialisasi: updatedObj.spesialisasi.trim(),
        kodeDokter: (updatedObj.kodeDokter || '').trim(),
      });
      await segarkanDpjp();
      showToast(`Data DPJP "${updatedObj.nama.trim()}" berhasil diperbarui.`);
      return { ok: true };
    } catch (err) {
      return { ok: false, error: pesanGalat(err) };
    }
  };

  const handleToggleDpjp = async (id) => {
    try {
      const { aktif } = await api.toggleDpjp(id);
      await segarkanDpjp();
      showToast(`DPJP ${aktif ? 'diaktifkan' : 'dinonaktifkan'}.`);
    } catch (err) {
      tanganiGalat(err);
    }
  };

  const handleDeleteDpjp = async (id) => {
    try {
      await api.hapusDpjp(id);
      await segarkanDpjp();
      showToast('Data DPJP dihapus dari master.', 'info');
    } catch (err) {
      tanganiGalat(err);
    }
  };

  // --- Booking --------------------------------------------------------------
  // Pengecekan bentrok tidak lagi dilakukan di browser. Permintaan langsung
  // dikirim ke server dan constraint EXCLUDE di PostgreSQL yang memutuskan,
  // sehingga dua petugas yang menekan "Simpan" bersamaan tidak mungkin lolos
  // berdua (PRD 5.6.1 / T-02).
  const handleAddBooking = async (newBooking) => {
    try {
      const tersimpan = await api.buatBooking({
        tanggal: newBooking.tanggal,
        roomId: newBooking.roomId,
        jamMulai: newBooking.jamMulai,
        durasiJam: Math.max(1, Number(newBooking.durasiJam) || 1),
        noRM: newBooking.noRM,
        namaPasien: newBooking.namaPasien,
        usia: newBooking.usia || '',
        unitAsal: newBooking.unitAsal,
        diagnosis: newBooking.diagnosis || '',
        tindakan: newBooking.tindakan,
        dpjp: newBooking.dpjp,
        jenis: newBooking.jenis,
        penjamin: newBooking.penjamin,
        catatan: newBooking.catatan || '',
      });

      await segarkanJadwal();
      setSelectedDate(tersimpan.tanggal);
      setSelectedMonth(tersimpan.tanggal.slice(0, 7));
      setBookingPrefill(null);
      setActiveTab('dashboard');
      showToast(
        `Booking ${tersimpan.namaPasien} (${tersimpan.durasiJam} slot / ` +
          `${tersimpan.durasiJam} jam) tersimpan di ${tersimpan.roomId} ` +
          `dengan kode ${tersimpan.id}.`
      );
      return true;
    } catch (err) {
      tanganiGalat(err);
      return false;
    }
  };

  // Handler Quick Book dari klik slot kosong di Kalender 1 Bulan atau Dashboard
  const handleQuickBookSlot = (tanggal, roomId, hourInt) => {
    setBookingPrefill({
      tanggal,
      roomId,
      jamMulai: formatHour(hourInt),
      durasiJam: 1,
    });
    setActiveTab('booking');
  };

  // Handler Ubah Status Tindakan
  const handleUpdateStatus = async (id, newStatus, alasan) => {
    try {
      await api.ubahStatusBooking(id, newStatus, alasan);
      await segarkanJadwal();
      if (selectedScheduleDetail && selectedScheduleDetail.id === id) {
        setSelectedScheduleDetail((prev) => ({ ...prev, status: newStatus }));
      }
      showToast(`Status tindakan diperbarui menjadi "${newStatus}".`, 'info');
      return true;
    } catch (err) {
      tanganiGalat(err);
      return false;
    }
  };

  // Handler Hapus Jadwal
  const handleDeleteSchedule = async (id) => {
    try {
      await api.hapusBooking(id);
      await segarkanJadwal();
      if (selectedScheduleDetail && selectedScheduleDetail.id === id) {
        setSelectedScheduleDetail(null);
      }
      showToast('Data jadwal tindakan telah dihapus.', 'info');
    } catch (err) {
      tanganiGalat(err);
    }
  };

  // ============================================================================
  // GERBANG TAMPILAN
  // Urutannya: periksa sesi -> halaman login -> muat data -> aplikasi.
  // ============================================================================

  // Menunggu jawaban GET /api/session. Tanpa jeda ini, halaman login sempat
  // berkedip sesaat walau petugas sebenarnya masih punya sesi aktif.
  if (!sesiDiperiksa) {
    return <LayarMemuat pesan="Memeriksa sesi login..." />;
  }

  if (!currentUser) {
    return (
      <UnitEmailLoginScreen
        onLogin={handleLogin}
        toast={toast}
        onClearToast={() => setToast(null)}
      />
    );
  }

  // Data gagal dimuat (server mati, database tidak bisa dihubungi, dsb).
  // Ditampilkan terang-terangan — bukan diam-diam menampilkan data kosong.
  if (galatMuat) {
    return (
      <LayarGagalMuat
        pesan={galatMuat}
        onCoba={() => muatSemuaData(currentUser)}
        onKeluar={handleLogout}
      />
    );
  }

  if (!referensi) {
    return <LayarMemuat pesan="Memuat data jadwal operasi dari server..." />;
  }

  // Konfigurasi Navigasi Tab (Tab Master DPJP & Akun Unit muncul otomatis untuk User Admin)
  const navItems = [
    { id: 'dashboard', label: 'Dashboard OK 1–4', icon: LayoutDashboard },
    { id: 'calendar', label: 'Kalender Slot (1 Bulan)', icon: CalendarDays },
    { id: 'booking', label: 'Booking Operasi', icon: PlusCircle },
    { id: 'rekap-semua', label: 'Rekapan Jadwal', icon: ClipboardList },
    { id: 'rekap-kamar', label: 'Rekapan Per Kamar', icon: Activity },
    ...(isAdmin
      ? [
          { id: 'master-dpjp', label: 'Master DPJP', icon: Stethoscope },
          { id: 'akun-unit', label: 'Akun Unit', icon: Users },
        ]
      : []),
  ];

  return (
    <ReferensiProvider nilai={referensi}>
      <div className="min-h-screen bg-slate-50 text-slate-800 flex flex-col font-sans">
      {/* =====================================================================
          HEADER / NAVBAR UTAMA RUMAH SAKIT
      ===================================================================== */}
      <header className="bg-gradient-to-r from-teal-900 via-teal-800 to-cyan-900 text-white shadow-lg sticky top-0 z-30 print:hidden">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-3">
          <div className="flex flex-col xl:flex-row xl:items-center xl:justify-between gap-3">
            {/* Brand Logo BROS Hospital & Info Akun Email Unit Aktif */}
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="bg-white px-2.5 py-1.5 rounded-xl shadow-sm border border-teal-200/60 shrink-0">
                  <BrosHospitalLogo size="sm" />
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h1 className="text-base sm:text-lg font-bold tracking-tight">
                      BROS HOSPITAL{' '}
                      <span className="font-normal text-teal-200">| SIM-OK Kamar Operasi</span>
                    </h1>
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium bg-white/15 text-white border border-white/20">
                      <Mail className="w-3 h-3 text-teal-200" />
                      <span>{currentUser.email}</span>
                      <span className="text-teal-200">• {currentUser.petugasName}</span>
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[11px] font-bold uppercase tracking-wide ${
                        isAdmin
                          ? 'bg-amber-400 text-slate-900'
                          : 'bg-teal-950/60 text-teal-100 border border-teal-400/30'
                      }`}
                    >
                      {isAdmin ? 'Admin' : 'Unit'}
                    </span>
                  </div>
                  <p className="text-xs text-teal-100/90 mt-0.5">
                    Unit Aktif: <strong className="text-white">{currentUser.unitAsal}</strong> •{' '}
                    {referensi.rooms.length} Kamar Operasi ({referensi.rooms[0]?.shortName} –{' '}
                    {referensi.rooms[referensi.rooms.length - 1]?.shortName})
                  </p>
                </div>
              </div>

              <div className="flex xl:hidden items-center gap-1.5">
                <button
                  onClick={segarkanJadwal}
                  disabled={memuatData}
                  title="Muat ulang jadwal dari server"
                  className="p-2 rounded-lg bg-white/10 hover:bg-white/20 text-teal-100 text-xs disabled:opacity-50"
                >
                  <RotateCcw className={`w-4 h-4 ${memuatData ? 'animate-spin' : ''}`} />
                </button>
                <button
                  onClick={handleLogout}
                  title="Keluar / Ganti Akun Unit"
                  className="p-2 rounded-lg bg-rose-500/25 hover:bg-rose-500/40 text-rose-100 text-xs"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Navigasi Tab + Tombol Logout */}
            <div className="flex items-center gap-2 overflow-x-auto pb-1 xl:pb-0">
              <nav className="flex items-center gap-1 bg-teal-950/50 p-1 rounded-xl border border-white/10">
                {navItems.map((tab) => {
                  const Icon = tab.icon;
                  const active = activeTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      onClick={() => {
                        if (tab.id !== 'booking') setBookingPrefill(null);
                        setActiveTab(tab.id);
                      }}
                      className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs sm:text-sm font-medium whitespace-nowrap transition-all cursor-pointer ${
                        active
                          ? 'bg-white text-teal-900 shadow-sm font-semibold'
                          : 'text-teal-100 hover:text-white hover:bg-white/10'
                      }`}
                    >
                      <Icon className="w-4 h-4 shrink-0" />
                      <span>{tab.label}</span>
                    </button>
                  );
                })}
              </nav>

              <button
                onClick={segarkanJadwal}
                disabled={memuatData}
                title="Muat ulang jadwal terbaru dari server RS"
                className="hidden xl:flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-teal-100 hover:text-white text-xs font-medium border border-white/10 transition-colors cursor-pointer shrink-0 disabled:opacity-50"
              >
                <RotateCcw className={`w-3.5 h-3.5 ${memuatData ? 'animate-spin' : ''}`} />
                <span>Segarkan</span>
              </button>

              <button
                onClick={handleLogout}
                title="Keluar / Ganti Email Unit"
                className="hidden xl:flex items-center gap-1.5 px-3 py-2 rounded-xl bg-rose-500/25 hover:bg-rose-600/40 text-rose-100 hover:text-white text-xs font-semibold border border-rose-300/20 transition-colors cursor-pointer shrink-0"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Keluar</span>
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* =====================================================================
          NOTIFIKASI TOAST
      ===================================================================== */}
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 max-w-md animate-bounce print:hidden">
          <div
            className={`flex items-center gap-3 px-4 py-3 rounded-xl shadow-xl border text-sm font-medium ${
              toast.type === 'error'
                ? 'bg-rose-600 text-white border-rose-500'
                : toast.type === 'info'
                ? 'bg-slate-800 text-white border-slate-700'
                : 'bg-emerald-600 text-white border-emerald-500'
            }`}
          >
            {toast.type === 'error' ? (
              <AlertTriangle className="w-5 h-5 shrink-0" />
            ) : (
              <CheckCircle2 className="w-5 h-5 shrink-0" />
            )}
            <span>{toast.message}</span>
          </div>
        </div>
      )}

      {/* =====================================================================
          KONTEN UTAMA SESUAI TAB AKTIF
      ===================================================================== */}
      <main className="flex-1 max-w-[1440px] w-full mx-auto px-4 sm:px-6 py-6">
        {activeTab === 'dashboard' && (
          <DashboardView
            schedules={schedules}
            selectedDate={selectedDate}
            onChangeDate={setSelectedDate}
            onUpdateStatus={handleUpdateStatus}
            onSelectDetail={setSelectedScheduleDetail}
            onOpenBooking={() => {
              setBookingPrefill(null);
              setActiveTab('booking');
            }}
            onOpenMonthCalendar={() => setActiveTab('calendar')}
          />
        )}

        {activeTab === 'calendar' && (
          <MonthlySlotCalendarView
            schedules={schedules}
            selectedMonth={selectedMonth}
            onChangeMonth={setSelectedMonth}
            onQuickBookSlot={handleQuickBookSlot}
            onSelectDetail={setSelectedScheduleDetail}
          />
        )}

        {activeTab === 'booking' && (
          <BookingFormView
            schedules={schedules}
            currentUser={currentUser}
            activeDpjpList={activeDpjpList}
            isAdmin={isAdmin}
            onOpenMasterDpjp={() => setActiveTab('master-dpjp')}
            prefill={bookingPrefill}
            onSubmitBooking={handleAddBooking}
            onCancel={() => {
              setBookingPrefill(null);
              setActiveTab('dashboard');
            }}
          />
        )}

        {activeTab === 'rekap-semua' && (
          <AllRecapView
            schedules={schedules}
            dpjpList={dpjpList}
            onUpdateStatus={handleUpdateStatus}
            onDeleteSchedule={handleDeleteSchedule}
            onSelectDetail={setSelectedScheduleDetail}
          />
        )}

        {activeTab === 'rekap-kamar' && (
          <RoomRecapView
            schedules={schedules}
            onUpdateStatus={handleUpdateStatus}
            onSelectDetail={setSelectedScheduleDetail}
          />
        )}

        {activeTab === 'master-dpjp' && isAdmin && (
          <MasterDpjpManagementView
            dpjpList={dpjpList}
            schedules={schedules}
            onAddDpjp={handleAddDpjp}
            onUpdateDpjp={handleUpdateDpjp}
            onToggleDpjp={handleToggleDpjp}
            onDeleteDpjp={handleDeleteDpjp}
          />
        )}

        {activeTab === 'akun-unit' && isAdmin && (
          <UnitUsersManagementView
            unitUsers={unitUsers}
            currentUser={currentUser}
            onAddUser={handleAddUnitUser}
            onToggleUser={handleToggleUnitUser}
            onDeleteUser={handleDeleteUnitUser}
          />
        )}
      </main>

      {/* =====================================================================
          MODAL DETAIL TINDAKAN OPERASI
      ===================================================================== */}
      {selectedScheduleDetail && (
        <ScheduleDetailModal
          schedule={selectedScheduleDetail}
          onClose={() => setSelectedScheduleDetail(null)}
          onUpdateStatus={handleUpdateStatus}
          onDeleteSchedule={handleDeleteSchedule}
        />
      )}

      {/* =====================================================================
          FOOTER INFORMASI SISTEM
      ===================================================================== */}
      <footer className="bg-white border-t border-slate-200 py-3.5 px-6 text-xs text-slate-500 print:hidden">
        <div className="max-w-[1440px] mx-auto flex flex-col sm:flex-row items-center justify-between gap-2">
          <p>
            <strong className="text-slate-700">BROS HOSPITAL – SIM-OK</strong> • Sistem Penjadwalan Terintegrasi Unit Asal &amp; Kamar Operasi (OK 1 – OK 4)
          </p>
          <p>
            Login: <strong className="text-slate-700">{currentUser.email}</strong> ({currentUser.unitAsal} • {isAdmin ? 'Admin' : 'Unit'})
          </p>
        </div>
      </footer>
      </div>
    </ReferensiProvider>
  );
}
