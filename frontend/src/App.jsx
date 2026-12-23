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
  Menu,
  X,
  CalendarDays,
  Users,
  Settings,
  ChevronLeft,
  ChevronRight,
  KeyRound,
  Monitor,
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
import DeleteScheduleDialog from './components/DeleteScheduleDialog.jsx';
import { GantiPasswordDialog } from './components/AkunDialogs.jsx';
import ReferensiProvider from './components/ReferensiProvider.jsx';
import UnitEmailLoginScreen from './views/UnitEmailLoginScreen.jsx';
import DashboardView from './views/DashboardView.jsx';
import MonthlySlotCalendarView from './views/MonthlySlotCalendarView.jsx';
import BookingFormView from './views/BookingFormView.jsx';
import AllRecapView from './views/AllRecapView.jsx';
import RoomRecapView from './views/RoomRecapView.jsx';
import MasterDpjpManagementView from './views/MasterDpjpManagementView.jsx';
import UnitUsersManagementView from './views/UnitUsersManagementView.jsx';
import SettingsView from './views/SettingsView.jsx';
import AcaraOkView from './views/AcaraOkView.jsx';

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
  const [jadwalAkanDihapus, setJadwalAkanDihapus] = useState(null);
  const [unitUsers, setUnitUsers] = useState([]);
  const [dpjpList, setDpjpList] = useState([]);
  const [memuatData, setMemuatData] = useState(false);
  const [galatMuat, setGalatMuat] = useState(null);

  // Navigasi Tab Utama
  const [activeTab, setActiveTab] = useState('dashboard');

  // Sidebar: laci pada layar kecil, dan bisa diringkas jadi rel ikon di layar lebar
  const [sidebarTerbuka, setSidebarTerbuka] = useState(false);
  const [sidebarRingkas, setSidebarRingkas] = useState(false);

  // Tanggal terpilih pada Dashboard Harian
  const [selectedDate, setSelectedDate] = useState(getLocalTodayString(0));

  // Bulan terpilih pada Kalender Slot 1 Bulan
  const [selectedMonth, setSelectedMonth] = useState(getCurrentMonthString());

  // State untuk prefill form booking saat klik dari slot kosong
  const [bookingPrefill, setBookingPrefill] = useState(null);

  // Booking yang sedang diedit (form booking dalam mode edit); null = booking baru.
  const [bookingEdit, setBookingEdit] = useState(null);

  // Modal Detail Tindakan
  const [selectedScheduleDetail, setSelectedScheduleDetail] = useState(null);
  const [gantiPasswordTerbuka, setGantiPasswordTerbuka] = useState(false);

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

  const segarkanMaster = useCallback(async () => {
    const [ref, jadwal, dokter, akun] = await Promise.all([
      api.referensi(), api.bookings(), api.dpjp(), api.users(),
    ]);
    setReferensi(ref);
    setSchedules(jadwal);
    setDpjpList(dokter.map(keDpjp));
    setUnitUsers(akun.map(keAkunUnit));
  }, []);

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

  const handleUpdateUnitUser = async (userId, data) => {
    try {
      const tersimpan = await api.ubahUser(userId, {
        email: data.email.trim().toLowerCase(),
        namaPetugas: data.namaPetugas.trim(),
        unitAsal: data.unitAsal,
        role: data.role,
      });
      await segarkanAkun();
      // Bila Admin mengedit akunnya sendiri, nama di header ikut berubah.
      if (currentUser?.id === userId) {
        setCurrentUser((prev) => keSesi({ ...prev, ...tersimpan }));
      }
      showToast(`Akun "${tersimpan.email}" berhasil diperbarui.`);
      return { ok: true };
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) tanganiGalat(err);
      return { ok: false, error: pesanGalat(err) };
    }
  };

  const handleResetPasswordUser = async (userId, password) => {
    try {
      await api.resetPasswordUser(userId, password);
      showToast('Password akun berhasil direset. Akun tersebut harus login ulang.');
      return { ok: true };
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) tanganiGalat(err);
      return { ok: false, error: pesanGalat(err) };
    }
  };

  const handleGantiPasswordSaya = async (passwordBaru, konfirmasi) => {
    try {
      await api.gantiPasswordSaya(passwordBaru, konfirmasi);
      showToast('Password Anda berhasil diganti.');
      return { ok: true };
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) tanganiGalat(err);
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
  const keDataBooking = (newBooking) => ({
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
    beratKg: newBooking.beratKg || '',
    tinggiCm: newBooking.tinggiCm || '',
    gender: newBooking.gender || '',
    dokterAnak: newBooking.dokterAnak || '',
    dokterAnestesi: newBooking.dokterAnestesi || '',
  });

  const handleAddBooking = async (newBooking) => {
    try {
      const tersimpan = await api.buatBooking(keDataBooking(newBooking));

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

  // Edit booking: buka form booking dalam mode edit berisi data booking tsb.
  const handleBukaEditBooking = (jadwal) => {
    setSelectedScheduleDetail(null);
    setBookingPrefill(null);
    setBookingEdit(jadwal);
    setActiveTab('booking');
  };

  const tutupEditBooking = () => {
    setBookingEdit(null);
    setActiveTab('dashboard');
  };

  const handleUpdateBooking = async (dataBaru) => {
    try {
      const tersimpan = await api.ubahBooking(bookingEdit.id, keDataBooking(dataBaru));
      await segarkanJadwal();
      setBookingEdit(null);
      setSelectedDate(tersimpan.tanggal);
      setSelectedMonth(tersimpan.tanggal.slice(0, 7));
      setActiveTab('dashboard');
      showToast(`Perubahan booking ${tersimpan.namaPasien} (${tersimpan.id}) berhasil disimpan.`);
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

  // Handler Pindah Jadwal — bentrok diputuskan server (constraint EXCLUDE),
  // pengecekan di browser hanya untuk memberi tahu petugas lebih awal.
  const handleRescheduleBooking = async (id, jadwalBaru) => {
    try {
      const tersimpan = await api.pindahJadwalBooking(id, jadwalBaru);
      await segarkanJadwal();
      setSelectedScheduleDetail((prev) => (prev && prev.id === id ? tersimpan : prev));
      showToast(
        `Jadwal ${tersimpan.namaPasien} dipindah ke ${tersimpan.roomId}, ` +
          `${tersimpan.tanggal} pukul ${tersimpan.jamMulai} (${tersimpan.durasiJam} jam).`
      );
      return true;
    } catch (err) {
      tanganiGalat(err);
      return false;
    }
  };

  // Handler Hapus Jadwal
  const handleDeleteSchedule = (id) => {
    const jadwal = schedules.find((item) => item.id === id);
    if (jadwal) setJadwalAkanDihapus(jadwal);
  };

  const confirmDeleteSchedule = async (id) => {
    try {
      await api.hapusBooking(id);
      setSchedules((prev) => prev.filter((item) => item.id !== id));
      await segarkanJadwal();
      if (selectedScheduleDetail && selectedScheduleDetail.id === id) {
        setSelectedScheduleDetail(null);
      }
      showToast('Data jadwal tindakan telah dihapus.', 'info');
      return true;
    } catch (err) {
      tanganiGalat(err);
      return false;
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
  // --- Peta navigasi & identitas tiap halaman ------------------------------
  const grupNavigasi = [
    {
      judul: 'Aktivitas',
      item: [
        { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
        { id: 'calendar', label: 'Kalender slot', icon: CalendarDays },
        { id: 'booking', label: 'Booking operasi', icon: PlusCircle },
        { id: 'acara-ok', label: 'Acara OK', icon: Monitor },
      ],
    },
    {
      judul: 'Rekapitulasi',
      item: [
        { id: 'rekap-semua', label: 'Rekap jadwal', icon: ClipboardList },
        { id: 'rekap-kamar', label: 'Rekap per kamar', icon: Activity },
      ],
    },
    ...(isAdmin
      ? [
          {
            judul: 'Administrasi',
            item: [
              { id: 'master-dpjp', label: 'Master DPJP', icon: Stethoscope },
              { id: 'akun-unit', label: 'Akun unit', icon: Users },
              { id: 'settings', label: 'Pengaturan', icon: Settings },
            ],
          },
        ]
      : []),
  ];

  const HALAMAN = {
    settings: {
      jejak: 'Administrasi / Pengaturan',
      judul: 'Pengaturan data master',
    },
    dashboard: {
      jejak: 'Aktivitas / Dashboard',
      judul: 'Dashboard kamar operasi',
    },
    calendar: {
      jejak: 'Aktivitas / Kalender slot',
      judul: 'Kalender slot bulanan',
    },
    'acara-ok': {
      jejak: 'Aktivitas / Acara OK',
      judul: 'Acara OK — display ruangan',
    },
    booking: {
      jejak: 'Aktivitas / Booking operasi',
      judul: 'Booking operasi baru',
    },
    'rekap-semua': {
      jejak: 'Rekapitulasi / Rekap jadwal',
      judul: 'Rekapitulasi jadwal operasi',
    },
    'rekap-kamar': {
      jejak: 'Rekapitulasi / Rekap per kamar',
      judul: 'Rekapitulasi per kamar operasi',
    },
    'master-dpjp': {
      jejak: 'Administrasi / Master DPJP',
      judul: 'Master data DPJP',
    },
    'akun-unit': {
      jejak: 'Administrasi / Akun unit',
      judul: 'Akun email unit',
    },
  };

  const halaman =
    activeTab === 'booking' && bookingEdit
      ? { jejak: 'Aktivitas / Edit booking', judul: `Edit booking ${bookingEdit.id}` }
      : HALAMAN[activeTab] || HALAMAN.dashboard;

  const bukaTab = (id) => {
    if (id === 'booking') setBookingEdit(null); // menu Booking = selalu booking baru
    setActiveTab(id);
    setSidebarTerbuka(false);
  };

  return (
    <ReferensiProvider nilai={referensi}>
      <div className="min-h-screen bg-ink-50 text-ink-800">
        {/* ================================================================
            SIDEBAR NAVIGASI
        ================================================================ */}
        {sidebarTerbuka && (
          <button
            type="button"
            aria-label="Tutup menu"
            onClick={() => setSidebarTerbuka(false)}
            className="fixed inset-0 z-40 bg-maroon-950/60 backdrop-blur-sm lg:hidden print:hidden"
          />
        )}

        <aside
          className={`fixed inset-y-0 left-0 z-50 w-72 bg-maroon-800 text-maroon-50 flex flex-col
            transition-[transform,width] duration-200 print:hidden
            ${sidebarRingkas ? 'lg:w-[5.5rem]' : 'lg:w-72'}
            ${sidebarTerbuka ? 'translate-x-0' : '-translate-x-full'} lg:translate-x-0`}
        >
          {/* Kepala sidebar — logo RS */}
          <div
            className={`px-6 pt-6 pb-7 flex items-start justify-between gap-3
              ${sidebarRingkas ? 'lg:px-3 lg:flex-col lg:items-center lg:gap-3' : ''}`}
          >
            <div className="flex items-center gap-3">
              <div className="bg-white rounded-xl px-2.5 py-2 shadow-lift shrink-0">
                <BrosHospitalLogo size="sm" />
              </div>
              <div className={`leading-tight ${sidebarRingkas ? 'lg:hidden' : ''}`}>
                <p className="text-lg font-semibold text-white tracking-tight">BROS Hospital</p>
                <p className="text-sm text-gold-300 font-semibold tracking-[0.1em] uppercase">
                  SIM-OK
                </p>
              </div>
            </div>

            {/* Layar kecil: tutup laci. Layar lebar: ringkas / lebarkan sidebar */}
            <button
              type="button"
              onClick={() => setSidebarTerbuka(false)}
              className="lg:hidden text-maroon-300 hover:text-white p-1 rounded-lg cursor-pointer"
              aria-label="Tutup menu"
            >
              <X className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={() => setSidebarRingkas((v) => !v)}
              title={sidebarRingkas ? 'Lebarkan menu' : 'Ringkas menu'}
              aria-label={sidebarRingkas ? 'Lebarkan menu' : 'Ringkas menu'}
              aria-expanded={!sidebarRingkas}
              className="hidden lg:grid place-items-center w-9 h-9 rounded-lg text-maroon-200
                hover:text-white hover:bg-white/10 transition-colors cursor-pointer shrink-0"
            >
              {sidebarRingkas ? (
                <ChevronRight className="w-5 h-5" />
              ) : (
                <ChevronLeft className="w-5 h-5" />
              )}
            </button>
          </div>

          {/* Daftar menu */}
          <nav
            className={`flex-1 overflow-y-auto px-4 pb-4 space-y-7
              ${sidebarRingkas ? 'lg:px-3 lg:space-y-4' : ''}`}
          >
            {grupNavigasi.map((grup) => (
              <div key={grup.judul}>
                <p
                  className={`px-3 mb-2.5 text-sm font-medium uppercase tracking-[0.08em] text-maroon-200
                    ${sidebarRingkas ? 'lg:hidden' : ''}`}
                >
                  {grup.judul}
                </p>
                {/* Saat diringkas, judul grup diganti garis pemisah tipis */}
                {sidebarRingkas && <span className="hidden lg:block mx-2 mb-3 h-px bg-white/10" />}
                <div className="space-y-1.5">
                  {grup.item.map((tab) => {
                    const Icon = tab.icon;
                    const aktif = activeTab === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => bukaTab(tab.id)}
                        title={sidebarRingkas ? tab.label : undefined}
                        className={`w-full flex items-center gap-3 px-3 py-3 rounded-xl text-base leading-6 font-medium
                          transition-colors cursor-pointer text-left relative
                          ${sidebarRingkas ? 'lg:justify-center lg:px-0' : ''}
                          ${
                            aktif
                              ? 'bg-maroon-600 text-white shadow-lift'
                              : 'text-maroon-100 hover:text-white hover:bg-white/10'
                          }`}
                      >
                        {aktif && (
                          <span
                            className={`absolute left-0 top-1/2 -translate-y-1/2 h-7 w-1 rounded-r-full bg-gold-400
                              ${sidebarRingkas ? 'lg:hidden' : ''}`}
                          />
                        )}
                        <Icon
                          className={`w-[22px] h-[22px] shrink-0 ${aktif ? 'text-white' : 'text-maroon-300'}`}
                        />
                        <span className={sidebarRingkas ? 'lg:hidden' : ''}>{tab.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </nav>

          {/* Kaki sidebar — keterangan zona waktu */}
          <div className={`px-6 py-5 border-t border-white/10 ${sidebarRingkas ? 'lg:px-3' : ''}`}>
            <div
              className={`flex items-center gap-2.5 ${sidebarRingkas ? 'lg:justify-center' : ''}`}
              title={sidebarRingkas ? 'Terhubung ke server RS — zona waktu WITA' : undefined}
            >
              <span className="w-2 h-2 rounded-full bg-gold-400 shrink-0" />
              <div className={`leading-6 ${sidebarRingkas ? 'lg:hidden' : ''}`}>
                <p className="text-sm font-semibold text-maroon-50">Terhubung ke server RS</p>
                <p className="text-sm text-maroon-300">Zona waktu WITA</p>
              </div>
            </div>
          </div>
        </aside>

        {/* ================================================================
            AREA KONTEN
        ================================================================ */}
        <div
          className={`flex flex-col min-h-screen transition-[padding] duration-200
            ${sidebarRingkas ? 'lg:pl-[5.5rem]' : 'lg:pl-72'}`}
        >
          {/* Bilah atas */}
          <header id="app-topbar" className="sticky top-0 z-30 bg-ink-50/90 backdrop-blur border-b border-ink-200/70 print:hidden">
            <div className="px-5 sm:px-8 py-4 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3 min-w-0">
                <button
                  type="button"
                  onClick={() => setSidebarTerbuka(true)}
                  className="lg:hidden p-2 -ml-2 rounded-xl text-ink-600 hover:bg-ink-200/60 cursor-pointer"
                  aria-label="Buka menu"
                >
                  <Menu className="w-6 h-6" />
                </button>
                <p className="text-sm font-medium text-ink-500 truncate">{halaman.jejak}</p>
              </div>

              <div className="flex items-center gap-3 shrink-0">
                <button
                  type="button"
                  onClick={segarkanJadwal}
                  disabled={memuatData}
                  title="Muat ulang jadwal terbaru dari server RS"
                  className="p-2.5 rounded-xl text-ink-500 hover:text-maroon-700 hover:bg-white
                    border border-transparent hover:border-ink-200 transition-colors
                    disabled:opacity-40 cursor-pointer"
                >
                  <RotateCcw className={`w-5 h-5 ${memuatData ? 'animate-spin' : ''}`} />
                </button>

                <div className="hidden sm:flex items-center gap-3 pl-3 border-l border-ink-200">
                  <div className="w-10 h-10 rounded-full bg-maroon-700 text-white grid place-items-center text-sm font-bold shrink-0">
                    {inisial(currentUser.petugasName)}
                  </div>
                  <div className="leading-tight max-w-[190px]">
                    <p className="text-sm font-bold text-ink-900 truncate">
                      {currentUser.petugasName}
                    </p>
                    <p className="text-xs font-semibold uppercase tracking-wide text-maroon-700">
                      {isAdmin ? 'Admin' : 'Unit'}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setGantiPasswordTerbuka(true)}
                  title="Ganti password akun Anda"
                  aria-label="Ganti password"
                  className="p-2.5 rounded-xl text-ink-500 hover:text-maroon-700 hover:bg-white
                    border border-transparent hover:border-ink-200 transition-colors cursor-pointer"
                >
                  <KeyRound className="w-5 h-5" />
                </button>

                <button
                  type="button"
                  onClick={handleLogout}
                  title="Keluar dari sesi"
                  className="p-2.5 rounded-xl text-ink-500 hover:text-maroon-700 hover:bg-white
                    border border-transparent hover:border-ink-200 transition-colors cursor-pointer"
                >
                  <LogOut className="w-5 h-5" />
                </button>
              </div>
            </div>
          </header>

          {/* Judul halaman */}
          <div className="px-5 sm:px-8 pt-7 pb-6">
            <div className="flex flex-col xl:flex-row xl:items-end xl:justify-between gap-5">
              <div className="min-w-0">
                <span className="eyebrow">{halaman.jejak}</span>
                <h1 className="mt-3 text-3xl font-extrabold text-ink-900">{halaman.judul}</h1>
              </div>

              {activeTab !== 'booking' && (
                <button
                  type="button"
                  onClick={() => {
                    setBookingPrefill(null);
                    setBookingEdit(null);
                    setActiveTab('booking');
                  }}
                  className="inline-flex items-center justify-center gap-2.5 px-5 py-3 rounded-xl
                    bg-maroon-700 hover:bg-maroon-800 text-white text-sm font-bold
                    shadow-lift transition-colors cursor-pointer shrink-0 print:hidden"
                >
                  <PlusCircle className="w-5 h-5" />
                  Booking operasi
                </button>
              )}
            </div>
          </div>

          {/* Isi halaman */}
          <main className="flex-1 px-5 sm:px-8 pb-10">
            {activeTab === 'settings' && isAdmin && <SettingsView onChanged={segarkanMaster} />}
            {activeTab === 'dashboard' && (
              <DashboardView
                schedules={schedules}
                selectedDate={selectedDate}
                onChangeDate={setSelectedDate}
                onUpdateStatus={handleUpdateStatus}
                onSelectDetail={setSelectedScheduleDetail}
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

            {activeTab === 'acara-ok' && <AcaraOkView schedules={schedules} />}

            {activeTab === 'booking' && (
              <BookingFormView
                key={bookingEdit ? `edit-${bookingEdit.id}` : 'baru'}
                editData={bookingEdit}
                schedules={schedules}
                currentUser={currentUser}
                activeDpjpList={activeDpjpList}
                isAdmin={isAdmin}
                onOpenMasterDpjp={() => setActiveTab('master-dpjp')}
                prefill={bookingPrefill}
                onSubmitBooking={bookingEdit ? handleUpdateBooking : handleAddBooking}
                onCancel={() => {
                  setBookingPrefill(null);
                  tutupEditBooking();
                }}
              />
            )}

            {activeTab === 'rekap-semua' && (
              <AllRecapView
                schedules={schedules}
                dpjpList={dpjpList}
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
                onUpdateUser={handleUpdateUnitUser}
                onResetPassword={handleResetPasswordUser}
              />
            )}
          </main>

          {/* Kaki halaman */}
          <footer className="px-5 sm:px-8 py-5 border-t border-ink-200/70 print:hidden">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-sm text-ink-500">
              <p>
                <strong className="text-ink-700 font-bold">BROS HOSPITAL — SIM-OK</strong> · Sistem
                penjadwalan terintegrasi unit asal &amp; kamar operasi
              </p>
              <p className="truncate">
                Masuk sebagai <strong className="text-ink-700">{currentUser.email}</strong> ·{' '}
                {currentUser.unitAsal}
              </p>
            </div>
          </footer>
        </div>

        {/* ================================================================
            MODAL DETAIL TINDAKAN
        ================================================================ */}
        {jadwalAkanDihapus && (
          <DeleteScheduleDialog
            schedule={jadwalAkanDihapus}
            onClose={() => setJadwalAkanDihapus(null)}
            onConfirm={confirmDeleteSchedule}
          />
        )}
        {gantiPasswordTerbuka && (
          <GantiPasswordDialog
            user={currentUser}
            onClose={() => setGantiPasswordTerbuka(false)}
            onChange={handleGantiPasswordSaya}
          />
        )}
        {selectedScheduleDetail && (
          <ScheduleDetailModal
            schedule={selectedScheduleDetail}
            schedules={schedules}
            onClose={() => setSelectedScheduleDetail(null)}
            onUpdateStatus={handleUpdateStatus}
            onReschedule={handleRescheduleBooking}
            onEdit={handleBukaEditBooking}
            onDeleteSchedule={handleDeleteSchedule}
          />
        )}

        {/* ================================================================
            NOTIFIKASI TOAST
        ================================================================ */}
        {toast && (
          <div className="fixed bottom-6 right-6 z-[60] max-w-md print:hidden">
            <div
              className={`flex items-start gap-3 px-5 py-4 rounded-2xl shadow-modal border text-sm font-semibold ${
                toast.type === 'error'
                  ? 'bg-maroon-700 text-white border-maroon-600'
                  : toast.type === 'info'
                    ? 'bg-ink-900 text-white border-ink-800'
                    : 'bg-green-700 text-white border-green-600'
              }`}
            >
              {toast.type === 'error' ? (
                <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
              ) : (
                <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5" />
              )}
              <span className="leading-snug">{toast.message}</span>
            </div>
          </div>
        )}
      </div>
    </ReferensiProvider>
  );
}

// Inisial nama petugas untuk avatar bulat di bilah atas.
function inisial(nama) {
  const kata = String(nama || '')
    .replace(/\b(Ns|Bd|dr|Dr|drg|S\.Kep|A\.Md\.Kep|S\.Tr\.Keb|Sp)\.?\b/g, '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (kata.length === 0) return '??';
  return (kata[0][0] + (kata[1]?.[0] || '')).toUpperCase();
}
