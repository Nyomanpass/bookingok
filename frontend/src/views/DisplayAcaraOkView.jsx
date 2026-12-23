// Halaman display Acara OK untuk TV ruangan (dibuka lewat ?display=<kode>).
//
// Gaya tampilan:
//   - kepala putih berlogo BROS, jam besar, dan kotak tabel bersudut membulat;
//   - kepala tabel maroon (warna SIM-OK) dengan grup "Mulai OK" (Tanggal & Jam);
//   - baris berlatar lembut sesuai status, nomor berbentuk lencana berwarna penuh:
//       biru = Menunggu, merah = Sedang, hijau = Selesai Operasi;
//   - pil "Ruang OK" berwarna sama dengan warna kamar di Dashboard;
//   - bila pasien lebih banyak dari tinggi layar, tabel BERGULIR NAIK otomatis
//     (berhenti sebentar di bawah, lalu kembali ke atas), judul kolom tetap diam;
//   - baris Informasi di bawah berupa teks berjalan.
// Data mengikuti daftar jadwal di App yang disegarkan otomatis tiap 30 detik.
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  CalendarDays,
  Clock,
  Info,
  LogOut,
  Maximize,
  Tag,
} from 'lucide-react';
import BrosHospitalLogo from '../components/BrosHospitalLogo.jsx';
import DetailPasienKamar from '../components/DetailPasienKamar.jsx';
import { useReferensi } from '../lib/referensi.js';
import { getEndHour } from '../lib/waktu.js';
import {
  DISPLAY_UMUM,
  STATUS_ACARA,
  URUTAN_STATUS_ACARA,
} from '../lib/acaraOk.js';

const HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];

// Kecepatan gulir (piksel per detik) dan lama berhenti di atas/bawah.
const KECEPATAN_GULIR = 28;
const JEDA_UJUNG_MS = 4000;
const KECEPATAN_NAIK_MIN = 150; // px/detik, kecepatan minimum saat kembali ke atas

const NAVY = 'bg-maroon-800'; // warna utama SIM-OK (sidebar), bukan navy

function keTanggal(str) {
  const [y, m, d] = str.split('-').map(Number);
  return new Date(y, m - 1, d, 12);
}

function geserTanggal(str, hari) {
  const dt = keTanggal(str);
  dt.setDate(dt.getDate() + hari);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
}

const formatTanggal = (str) => str.split('-').reverse().join('/');

const formatTanggalPanjang = (str) =>
  keTanggal(str).toLocaleDateString('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

const jamSelesai = (s) => `${String(getEndHour(s.jamMulai, s.durasiJam)).padStart(2, '0')}:00`;

// Display selalu memakai waktu RS (WITA), bukan zona waktu komputer/TV.
const ZONA_WAKTU = 'Asia/Makassar';
const FORMAT_TANGGAL_ISO = new Intl.DateTimeFormat('en-CA', {
  timeZone: ZONA_WAKTU,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});
const FORMAT_JAM = new Intl.DateTimeFormat('id-ID', {
  timeZone: ZONA_WAKTU,
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hour12: false,
});

// Detik berjalan terus. Jadwal tick diselaraskan ke awal detik berikutnya
// sehingga jam tidak tersendat/terlompat walau browser sempat sibuk.
function useDetik() {
  const [kini, setKini] = useState(() => new Date());
  useEffect(() => {
    let t;
    const jadwalkan = () => {
      t = setTimeout(() => {
        setKini(new Date());
        jadwalkan();
      }, 1000 - (Date.now() % 1000) + 5);
    };
    jadwalkan();
    return () => clearTimeout(t);
  }, []);
  return kini;
}

// Tanggal hari ini (YYYY-MM-DD, WITA) yang ikut berganti otomatis tengah malam.
function useHariIni() {
  const [hari, setHari] = useState(() => FORMAT_TANGGAL_ISO.format(new Date()));
  useEffect(() => {
    const t = setInterval(() => setHari(FORMAT_TANGGAL_ISO.format(new Date())), 10_000);
    return () => clearInterval(t);
  }, []);
  return hari;
}

function Jam() {
  const kini = useDetik();
  return <span className="tabular-nums">{FORMAT_JAM.format(kini).replace(/:/g, '.')}</span>;
}

// Siklus gulir otomatis (berulang terus):
//   diam di atas  ->  turun perlahan  ->  diam di bawah  ->  meluncur naik  -> ...
//
// "Sudah di bawah" dibaca dari posisi gulir yang BENAR-BENAR terjadi
// (el.scrollTop), bukan hanya dari hitungan scrollHeight. Dengan zoom halaman
// keduanya bisa berbeda beberapa piksel, sehingga dulu tabel tampak mentok di
// bawah cukup lama sebelum kembali ke atas.
function useGulirOtomatis(ref, aktif) {
  useEffect(() => {
    const el = ref.current;
    if (!el || !aktif) return undefined;

    let raf;
    let terakhir = performance.now();
    let fase = 'atas';
    let sampai = terakhir + JEDA_UJUNG_MS;
    let posisi = el.scrollTop;

    const langkah = (kini) => {
      const dt = Math.min(100, kini - terakhir);
      terakhir = kini;
      const maks = el.scrollHeight - el.clientHeight;

      if (maks <= 1) {
        // Semua baris muat di layar: tidak perlu bergulir.
        posisi = 0;
        el.scrollTop = 0;
        fase = 'atas';
        sampai = kini + JEDA_UJUNG_MS;
      } else if (fase === 'turun') {
        posisi += (KECEPATAN_GULIR * dt) / 1000;
        el.scrollTop = posisi;
        const nyata = el.scrollTop;
        // Browser menolak bergulir lebih jauh = sudah di dasar.
        if (posisi >= maks || posisi - nyata > 3) {
          posisi = nyata;
          fase = 'bawah';
          sampai = kini + JEDA_UJUNG_MS;
        }
      } else if (fase === 'naik') {
        // Meluncur kembali ke atas dengan cepat namun halus (melambat di akhir).
        const kec = Math.max(KECEPATAN_NAIK_MIN, posisi * 2.5);
        posisi = Math.max(0, Math.min(posisi, el.scrollTop) - (kec * dt) / 1000);
        el.scrollTop = posisi;
        if (posisi <= 0) {
          fase = 'atas';
          sampai = kini + JEDA_UJUNG_MS;
        }
      } else if (kini >= sampai) {
        fase = fase === 'bawah' ? 'naik' : 'turun';
        posisi = el.scrollTop;
      }
      raf = requestAnimationFrame(langkah);
    };

    raf = requestAnimationFrame(langkah);
    return () => cancelAnimationFrame(raf);
  }, [ref, aktif]);
}

export default function DisplayAcaraOkView({ kode, schedules, onKeluar, onTanggalAktif }) {
  const { allRooms } = useReferensi();
  // Tanggal & jam selalu berjalan sendiri (tidak bisa digeser / dijeda),
  // dan tabel selalu bergulir — layar TV tidak boleh "tertahan".
  const hariIni = useHariIni();
  // Display dengan filter tanggal (Informasi Pasien Operasi): null = ikut hari ini.
  const [tanggalPilih, setTanggalPilih] = useState(null);
  const [drafTanggal, setDrafTanggal] = useState('');
  const areaGulir = useRef(null);
  useGulirOtomatis(areaGulir, true);

  const umum = DISPLAY_UMUM.find((d) => d.kode === kode);
  const kamar = umum ? null : allRooms.find((r) => r.id === kode);

  // Nama singkat & warna pil per kamar — warnanya SAMA dengan Dashboard
  // (token warna kamar di menu Pengaturan, lihat lib/referensi.js).
  const infoKamar = useMemo(
    () =>
      Object.fromEntries(
        allRooms.map((r) => [r.id, { nama: r.shortName, pil: `${r.accentBg} text-white` }])
      ),
    [allRooms]
  );
  const namaKamar = (id) => infoKamar[id]?.nama || id;

  const bisaFilter = Boolean(umum?.filterTanggal);
  const tanggal = bisaFilter && tanggalPilih ? tanggalPilih : hariIni;

  // Beri tahu pemuat data (display tanpa login) tanggal mana yang perlu diambil.
  useEffect(() => {
    onTanggalAktif?.(tanggal);
  }, [tanggal, onTanggalAktif]);
  const lingkup = umum?.lingkup || 'hari';
  const ringkas = Boolean(umum?.ringkas);
  const tanggalAkhir = lingkup === 'pekan' ? geserTanggal(tanggal, 6) : tanggal;

  const daftar = useMemo(
    () =>
      schedules
        .filter((s) => STATUS_ACARA[s.status])
        .filter((s) => s.tanggal >= tanggal && s.tanggal <= tanggalAkhir)
        .filter((s) => (kamar ? s.roomId === kamar.id : true))
        .sort(
          (a, b) =>
            a.tanggal.localeCompare(b.tanggal) ||
            a.jamMulai.localeCompare(b.jamMulai) ||
            (infoKamar[a.roomId]?.nama || a.roomId).localeCompare(infoKamar[b.roomId]?.nama || b.roomId)
        ),
    [schedules, tanggal, tanggalAkhir, kamar, infoKamar]
  );

  const jumlah = useMemo(() => {
    const h = { Terjadwal: 0, Berlangsung: 0, Selesai: 0 };
    for (const s of daftar) h[s.status] += 1;
    return h;
  }, [daftar]);

  // Kalimat-kalimat untuk teks berjalan pada baris Informasi.
  const informasi = useMemo(() => {
    const nama = (id) => infoKamar[id]?.nama || id;
    const kalimat = ['Jadwal dapat berubah sewaktu-waktu sesuai dengan kondisi pasien dan kesiapan ruang operasi'];
    for (const s of daftar.filter((x) => x.status === 'Berlangsung')) {
      // Ruang tunggu dilihat umum: tanpa nama pasien.
      kalimat.push(
        ringkas
          ? `Sedang operasi di ${nama(s.roomId)}: ${s.tindakan} (${s.dpjp})`
          : `Sedang operasi: ${s.namaPasien.toUpperCase()} di ${nama(s.roomId)} (${s.dpjp}), ${s.jamMulai}–${jamSelesai(s)}`
      );
    }
    const berikut = daftar.find((x) => x.status === 'Terjadwal');
    if (berikut) {
      kalimat.push(
        ringkas
          ? `Berikutnya pukul ${berikut.jamMulai} di ${nama(berikut.roomId)}: ${berikut.tindakan}`
          : `Berikutnya: ${berikut.namaPasien.toUpperCase()} pukul ${berikut.jamMulai} di ${nama(berikut.roomId)}`
      );
    }
    if (kode === 'ruang-tunggu') kalimat.push('Keluarga pasien dimohon menunggu di ruang tunggu sampai dipanggil petugas');
    return kalimat;
  }, [daftar, ringkas, infoKamar, kode]);

  if (!umum && !kamar) {
    return (
      <div className="min-h-screen grid place-items-center bg-ink-100 p-6">
        <div className="bg-white rounded-2xl p-8 max-w-md text-center space-y-4 shadow-lift">
          <p className="text-lg font-bold text-ink-900">Display "{kode}" tidak dikenal</p>
          <p className="text-sm text-ink-600">Buka kembali dari menu Acara OK di aplikasi SIM-OK.</p>
          <a href="/" className={`inline-block px-4 py-2 rounded-lg ${NAVY} text-white font-semibold`}>
            Kembali ke aplikasi
          </a>
        </div>
      </div>
    );
  }

  const judul = umum ? umum.nama : `Acara ${kamar.shortName}`;
  const subjudul = umum ? umum.keterangan : kamar.specialty;
  const rentang =
    lingkup === 'pekan'
      ? `${formatTanggal(tanggal)} s.d. ${formatTanggal(tanggalAkhir)}`
      : formatTanggalPanjang(tanggal);

  const tampilRuang = !kamar;

  // ---- Isi sel ------------------------------------------------------------
  const pilKamar = (id) => (
    <span
      className={`inline-block min-w-[4.5rem] px-2.5 py-1 rounded-full text-[13px] font-bold text-center whitespace-nowrap ${
        infoKamar[id]?.pil || 'bg-ink-200 text-ink-800'
      }`}
    >
      {namaKamar(id)}
    </span>
  );

  const kosong = (v) => !v || v === '-';
  const atauStrip = (v, satuan = '') => (kosong(v) ? '-' : `${v}${satuan}`);

  const selPasien = (s) => (
    <div className="min-w-0">
      <div className="flex items-start gap-2 min-w-0">
        <span className="font-bold text-maroon-800 uppercase break-words">{s.namaPasien}</span>
        {s.jenis === 'Cito' && (
          <span className="shrink-0 mt-0.5 px-1.5 py-px rounded bg-[#dd4b39] text-white text-[11px] font-bold">CITO</span>
        )}
      </div>
      {!ringkas && <p className="text-[12px] font-medium text-ink-500">RM {s.noRM}</p>}
    </div>
  );

  const selKeterangan = (s) => (
    <div className="flex items-start gap-1.5 min-w-0">
      <Tag className="w-3.5 h-3.5 mt-1 shrink-0 text-ink-400" />
      <span className="min-w-0 break-words">
        {s.catatan || '-'}
        {s.penjamin && <span className="block text-[12px] font-medium text-ink-500">{s.penjamin}</span>}
      </span>
    </div>
  );

  // ---- Susunan kolom ------------------------------------------------------
  // `grup` = judul gabungan di baris kepala pertama (Mulai OK, Fisik).
  // `lebar` = lebar tetap; kolom tanpa lebar berbagi sisa ruang.
  const KOLOM_NO_JADWAL = [
    {
      kunci: 'no',
      judul: 'No',
      lebar: '3.5rem',
      kelas: 'text-center',
      isi: (s, i) => (
        <span
          className={`inline-grid place-items-center min-w-[1.8rem] h-7 px-1.5 rounded-md text-white text-[14px] font-bold ${STATUS_ACARA[s.status].baris}`}
        >
          {i + 1}
        </span>
      ),
    },
    { kunci: 'hari', judul: 'Hari', lebar: '5.5rem', kelas: 'text-center', isi: (s) => HARI[keTanggal(s.tanggal).getDay()] },
    {
      kunci: 'tanggal',
      grup: 'Mulai OK',
      judul: 'Tanggal',
      ikon: CalendarDays,
      lebar: '7.5rem',
      kelas: 'text-center tabular-nums',
      isi: (s) => formatTanggal(s.tanggal),
    },
    {
      kunci: 'jam',
      grup: 'Mulai OK',
      judul: 'Jam',
      ikon: Clock,
      lebar: '5.5rem',
      kelas: 'text-center tabular-nums',
      isi: (s) => (
        <>
          {s.jamMulai}
          <span className="block text-[11px] font-medium text-ink-500">s.d. {jamSelesai(s)}</span>
        </>
      ),
    },
  ];
  const KOLOM_RUANG = tampilRuang
    ? [{ kunci: 'ruang', judul: 'Ruang OK', lebar: '6rem', kelas: 'text-center', isi: (s) => pilKamar(s.roomId) }]
    : [];

  // Mode lengkap: SEMUA lebar dalam persen dengan total 100%, sehingga tabel
  // selalu pas selebar layar (tidak ada kolom/judul yang terpotong di kanan).
  const LEBAR_LENGKAP = {
    no: '2.5%', hari: '4%', tanggal: '5.5%', jam: '4%', nama: '10.5%',
    umur: '3.5%', berat: '4%', tinggi: '4%', gender: '4.5%',
    diagnosa: '9%', tindakan: '8.5%', operator: '12.5%', anak: '7.5%', anestesi: '8%',
    ruang: '5%', keterangan: '7%',
  };

  // Ruang tunggu (ringkas) mengikuti papan jadwal lama: TANPA nama pasien;
  // status terbaca dari warna baris & lencana nomor.
  const LEBAR_RINGKAS = {
    no: '3.5%', hari: '8%', tanggal: '9%', jam: '7%',
    tindakan: '25%', operator: '20%', ruang: '8%', keterangan: '19.5%',
  };

  const kolomDasar = ringkas
    ? [
        ...KOLOM_NO_JADWAL,
        { kunci: 'tindakan', judul: 'Tindakan', isi: (s) => atauStrip(s.tindakan) },
        { kunci: 'operator', judul: 'Operator', kelas: '!break-normal leading-snug', isi: (s) => atauStrip(s.dpjp) },
        ...KOLOM_RUANG,
        {
          kunci: 'keterangan',
          judul: 'Keterangan',
          isi: (s) => (
            <div className="flex items-start gap-1.5 min-w-0">
              <Tag className="w-3.5 h-3.5 mt-1 shrink-0 text-ink-400" />
              <span className="min-w-0 break-words">{s.catatan || '-'}</span>
            </div>
          ),
        },
      ]
    : [
        ...KOLOM_NO_JADWAL,
        { kunci: 'nama', judul: 'Nama Pasien', lebar: '12%', isi: selPasien },
        { kunci: 'umur', grup: 'Fisik', judul: 'Umur', lebar: '4.25rem', kelas: 'text-center', isi: (s) => atauStrip(s.usia) },
        { kunci: 'berat', grup: 'Fisik', judul: 'Berat', lebar: '4.75rem', kelas: 'text-center', isi: (s) => atauStrip(s.beratKg, ' Kg') },
        { kunci: 'tinggi', grup: 'Fisik', judul: 'Tinggi', lebar: '4.75rem', kelas: 'text-center', isi: (s) => atauStrip(s.tinggiCm, ' Cm') },
        { kunci: 'gender', grup: 'Fisik', judul: 'Gender', lebar: '5rem', kelas: 'text-center', isi: (s) => atauStrip(s.gender) },
        { kunci: 'diagnosa', judul: 'Diagnosa', lebar: '12%', isi: (s) => atauStrip(s.diagnosis) },
        { kunci: 'tindakan', judul: 'Tindakan', lebar: '10%', isi: (s) => atauStrip(s.tindakan) },
        // Operator dilebarkan: nama + gelar dokter panjang, jangan sampai menumpuk.
        { kunci: 'operator', judul: 'Operator', lebar: '17%', kelas: '!break-normal leading-snug', isi: (s) => atauStrip(s.dpjp) },
        { kunci: 'anak', judul: 'Dr. Anak', kelas: '!break-normal leading-snug', isi: (s) => atauStrip(s.dokterAnak) },
        { kunci: 'anestesi', judul: 'Anestesiolog', kelas: '!break-normal leading-snug', isi: (s) => atauStrip(s.dokterAnestesi) },
        ...KOLOM_RUANG,
        { kunci: 'keterangan', judul: 'Keterangan', isi: selKeterangan },
      ];
  const tabelLebar = ringkas ? LEBAR_RINGKAS : LEBAR_LENGKAP;
  const kolom = kolomDasar.map((k) => ({ ...k, lebar: tabelLebar[k.kunci] }));

  // Baris kepala pertama: kolom bergrup digabung menjadi satu sel colSpan.
  const kepalaAtas = [];
  for (const k of kolom) {
    const akhir = kepalaAtas[kepalaAtas.length - 1];
    if (k.grup && akhir?.grup === k.grup) akhir.span += 1;
    else kepalaAtas.push({ kunci: k.kunci, grup: k.grup, judul: k.grup || k.judul, span: 1 });
  }
  const kolomBergrup = kolom.filter((k) => k.grup);

  const layarPenuh = () => {
    if (document.fullscreenElement) document.exitFullscreen();
    else document.documentElement.requestFullscreen?.();
  };

  const tombolKecil =
    'p-1.5 rounded-lg text-ink-500 hover:text-maroon-800 hover:bg-maroon-50 cursor-pointer transition-colors';
  const th = 'px-1.5 py-2.5 font-bold leading-tight border-r border-white/20 break-words';
  const td = 'px-2 py-2 align-middle border-b border-r border-ink-200/70 last:border-r-0 break-words';
  const jumlahKolom = kolom.length;

  return (
    <div className="layar-display flex flex-col bg-ink-100 text-ink-800">
      {/* ===== Kepala (ringkas, satu baris) — ruang layar diutamakan untuk tabel ===== */}
      <header className="shrink-0 bg-white border-b-2 border-gold-400 shadow-card">
        <div className="flex items-center justify-between gap-3 px-4 py-1.5">
          <div className="flex items-center gap-3 min-w-0">
            <BrosHospitalLogo size="sm" className="!h-7" />
            <span className="h-6 w-px bg-ink-200 shrink-0" />
            <h1 className="text-lg font-extrabold text-maroon-800 whitespace-nowrap">{judul}</h1>
            <span className="hidden lg:inline text-sm text-ink-500 truncate">· {subjudul}</span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div className="flex items-center gap-1.5 rounded-lg bg-maroon-50 px-3 h-8">
              <CalendarDays className="w-3.5 h-3.5 text-maroon-800" />
              <span className="text-sm font-semibold text-maroon-800">{rentang}</span>
            </div>
            <div className={`${NAVY} text-white rounded-lg px-3 h-8 flex items-center text-lg font-extrabold border-b-2 border-gold-400`}>
              <Jam />
            </div>
            <button type="button" onClick={layarPenuh} title="Layar penuh" className={tombolKecil}>
              <Maximize className="w-4 h-4" />
            </button>
            {onKeluar && (
              <button type="button" onClick={onKeluar} title="Keluar dari sesi" className={tombolKecil}>
                <LogOut className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Display kamar = detail satu pasien; display umum = tabel jadwal. */}
      {kamar ? (
        <DetailPasienKamar kamar={kamar} daftar={daftar} />
      ) : (
        <>
      {/* ===== Kotak tabel ===== */}
      <main className="flex-1 min-h-0 p-4">
        <div className="h-full flex flex-col bg-white rounded-2xl shadow-lift overflow-hidden border border-ink-200/70 pt-3">
          {/* Filter tanggal (hanya Informasi Pasien Operasi) */}
          {bisaFilter && (
            <form
              className="shrink-0 px-3 pb-3 flex flex-wrap items-end gap-3"
              onSubmit={(e) => {
                e.preventDefault();
                setTanggalPilih(drafTanggal && drafTanggal !== hariIni ? drafTanggal : null);
              }}
            >
              <label className="flex flex-col gap-1">
                <span className="text-sm font-bold text-ink-700">Tanggal</span>
                <input
                  type="date"
                  value={drafTanggal || tanggal}
                  onChange={(e) => setDrafTanggal(e.target.value)}
                  className="h-10 w-64 px-3 rounded-lg border border-ink-300 text-sm focus:outline-none focus:ring-2 focus:ring-maroon-600"
                />
              </label>
              <button
                type="submit"
                className="h-10 px-8 rounded-lg bg-maroon-700 hover:bg-maroon-800 text-white text-sm font-bold cursor-pointer"
              >
                Filter
              </button>
              {tanggalPilih && (
                <button
                  type="button"
                  onClick={() => {
                    setTanggalPilih(null);
                    setDrafTanggal('');
                  }}
                  className="h-10 px-4 rounded-lg border border-ink-300 text-ink-700 hover:bg-ink-50 text-sm font-semibold cursor-pointer"
                >
                  Kembali ke hari ini
                </button>
              )}
            </form>
          )}

          {/* Area tabel yang bergulir naik */}
          <div
            ref={areaGulir}
            className="flex-1 min-h-0 overflow-y-auto tanpa-scrollbar px-3"
          >
            <table
              className={`w-full table-fixed border-separate border-spacing-0 ${ringkas ? 'text-[15px]' : 'text-[14px]'}`}
            >
              <colgroup>
                {kolom.map((k) => (
                  <col key={k.kunci} style={k.lebar ? { width: k.lebar } : undefined} />
                ))}
              </colgroup>
              <thead className="sticky top-0 z-10 text-white text-center">
                <tr className={NAVY}>
                  {kepalaAtas.map((h, i) => (
                    <th
                      key={h.kunci}
                      colSpan={h.span}
                      rowSpan={h.grup ? 1 : 2}
                      className={`${th} ${h.grup ? 'border-b py-1.5' : ''} ${i === 0 ? 'rounded-tl-xl' : ''} ${
                        i === kepalaAtas.length - 1 ? 'rounded-tr-xl border-r-0' : ''
                      }`}
                    >
                      {h.judul}
                    </th>
                  ))}
                </tr>
                <tr className={`${NAVY} text-[13px]`}>
                  {kolomBergrup.map((k) => {
                    const Ikon = k.ikon;
                    return (
                      <th key={k.kunci} className={`${th} py-1.5`}>
                        <span className="inline-flex items-center gap-1">
                          {Ikon && <Ikon className="w-3.5 h-3.5" />} {k.judul}
                        </span>
                      </th>
                    );
                  })}
                </tr>
                {/* jarak tipis antara kepala dan baris pertama */}
                <tr aria-hidden="true" className="bg-white">
                  <td colSpan={jumlahKolom} className="h-2 p-0 border-t-[3px] border-gold-400" />
                </tr>
              </thead>
              <tbody className="font-semibold">
                {daftar.length === 0 && (
                  <tr>
                    <td colSpan={jumlahKolom} className="px-3 py-14 text-center text-ink-500 text-lg">
                      Tidak ada jadwal operasi untuk {lingkup === 'pekan' ? 'periode ini' : 'tanggal ini'}.
                    </td>
                  </tr>
                )}
                {daftar.map((s, i) => (
                  <tr key={s.id} className={STATUS_ACARA[s.status].lembut}>
                    {kolom.map((k) => (
                      <td key={k.kunci} className={`${td} ${k.kelas || ''}`}>
                        {k.isi(s, i)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Informasi (teks berjalan) & keterangan warna — selalu terlihat */}
          <div className="shrink-0 border-t border-ink-200 bg-white px-4 py-3 flex flex-col xl:flex-row xl:items-center gap-3">
            <div className="flex items-center gap-3 flex-1 min-w-0">
              <Info className="w-5 h-5 text-maroon-800 shrink-0" />
              <span className="font-bold text-maroon-800 shrink-0">Informasi :</span>
              <div className="flex-1 min-w-0 overflow-hidden">
                <div
                  className="teks-berjalan text-[15px] text-ink-700"
                  style={{ '--durasi-berjalan': `${Math.max(25, informasi.join(' ').length / 5)}s` }}
                >
                  {[0, 1].map((salinan) => (
                    <span key={salinan} aria-hidden={salinan === 1} className="inline-flex">
                      {informasi.map((teks, i) => (
                        <span key={i} className="pr-16">
                          {teks}
                        </span>
                      ))}
                    </span>
                  ))}
                </div>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0 flex-wrap">
              {URUTAN_STATUS_ACARA.map((st) => (
                <span
                  key={st}
                  className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-white text-[13px] font-bold ${STATUS_ACARA[st].baris}`}
                >
                  {STATUS_ACARA[st].label}
                  <span className="bg-white/25 rounded-full px-2 tabular-nums">{jumlah[st]}</span>
                </span>
              ))}
            </div>
          </div>
        </div>
      </main>
        </>
      )}

      {/* ===== Kaki ===== */}
      <footer className="shrink-0 px-5 pb-3 text-[13px] text-ink-500 flex justify-between gap-3">
        <span>© {tanggal.slice(0, 4)} BROS Hospital — SIM-OK · Diperbarui otomatis tiap 30 detik</span>
        <span>Total {daftar.length} pasien</span>
      </footer>
    </div>
  );
}
