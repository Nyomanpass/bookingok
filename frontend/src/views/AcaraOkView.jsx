// Acara OK — pusat layar display ruangan.
//
// Tata letak dibuat seragam: setiap bagian adalah satu panel putih dengan
// kepala (judul + keterangan) dan garis pemisah; kartu di dalamnya memakai
// ukuran, jarak, dan posisi tombol yang sama supaya tampak rapi.
//
//   1. Ringkasan hari ini: total, Menunggu / Sedang / Selesai operasi.
//   2. Ruangan Umum: display bersama (ruang dokter, ruang tunggu, info pasien).
//   3. Ruangan OK: kartu per kamar — garis atas berwarna sesuai kondisi kamar
//      saat ini, pasien yang sedang/akan dioperasi, dan bilah progres hari ini.
import { useMemo, useState } from 'react';
import {
  CalendarDays,
  Check,
  CheckCircle2,
  ClipboardList,
  Clock,
  Copy,
  ExternalLink,
  Monitor,
  PlayCircle,
  Stethoscope,
  Users,
} from 'lucide-react';
import { useReferensi } from '../lib/referensi.js';
import { formatDateIndo, getEndHour, getLocalTodayString } from '../lib/waktu.js';
import {
  DISPLAY_UMUM,
  STATUS_ACARA,
  URUTAN_STATUS_ACARA,
  pilihPasienKamar,
  urlDisplay,
} from '../lib/acaraOk.js';

const IKON_UMUM = {
  'ruang-dokter': Stethoscope,
  'ruang-tunggu': Users,
  'info-pasien': ClipboardList,
};

// Gaya pendamping per status (teks, latar lembut, ikon).
const GAYA_STATUS = {
  Terjadwal: { teks: 'text-[#0073b7]', lembut: 'bg-[#e6f1f8]', ikon: Clock },
  Berlangsung: { teks: 'text-[#dd4b39]', lembut: 'bg-[#fcebe9]', ikon: PlayCircle },
  Selesai: { teks: 'text-[#00a65a]', lembut: 'bg-[#e5f6ed]', ikon: CheckCircle2 },
};

const jamSelesai = (s) => `${String(getEndHour(s.jamMulai, s.durasiJam)).padStart(2, '0')}:00`;

// Panel pembungkus satu bagian halaman.
function Panel({ judul, keterangan, kanan, children }) {
  return (
    <section className="bg-white rounded-2xl border border-ink-200 shadow-card">
      <header className="px-6 py-4 border-b border-ink-200 flex flex-col md:flex-row md:items-center md:justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-ink-900">{judul}</h2>
          {keterangan && <p className="text-sm text-ink-500">{keterangan}</p>}
        </div>
        {kanan}
      </header>
      <div className="p-6">{children}</div>
    </section>
  );
}

export default function AcaraOkView({ schedules }) {
  const { rooms } = useReferensi();
  const hariIni = getLocalTodayString(0);
  const [disalin, setDisalin] = useState(null);

  const link = (kode) => urlDisplay(kode);

  // Jadwal hari ini per kamar (Dibatalkan tidak dihitung), urut jam.
  const { perKamar, jumlah } = useMemo(() => {
    const hasil = {};
    const total = { Terjadwal: 0, Berlangsung: 0, Selesai: 0 };
    for (const s of schedules) {
      if (s.tanggal !== hariIni || !STATUS_ACARA[s.status]) continue;
      (hasil[s.roomId] ??= []).push(s);
      total[s.status] += 1;
    }
    for (const daftar of Object.values(hasil)) daftar.sort((a, b) => a.jamMulai.localeCompare(b.jamMulai));
    return { perKamar: hasil, jumlah: total };
  }, [schedules, hariIni]);


  const salinLink = async (kode) => {
    try {
      await navigator.clipboard.writeText(link(kode));
      setDisalin(kode);
      setTimeout(() => setDisalin((k) => (k === kode ? null : k)), 2000);
    } catch {
      window.prompt('Salin link display berikut:', link(kode));
    }
  };

  // Tombol seragam di dasar setiap kartu.
  const tombolAksi = (kode) => (
    <div className="flex items-center gap-2">
      <a
        href={link(kode)}
        target="_blank"
        rel="noopener"
        className="flex-1 inline-flex items-center justify-center gap-2 h-10 rounded-xl
          bg-maroon-700 hover:bg-maroon-800 text-white text-sm font-bold transition-colors"
      >
        <ExternalLink className="w-4 h-4" />
        Buka display
      </a>
      <button
        type="button"
        onClick={() => salinLink(kode)}
        title={disalin === kode ? 'Link tersalin' : 'Salin link display'}
        aria-label="Salin link display"
        className={`grid place-items-center w-10 h-10 rounded-xl border transition-colors cursor-pointer ${
          disalin === kode
            ? 'border-green-300 bg-green-50 text-green-700'
            : 'border-ink-200 text-ink-500 hover:bg-ink-50 hover:text-ink-900'
        }`}
      >
        {disalin === kode ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
      </button>
    </div>
  );

  const totalHariIni = jumlah.Terjadwal + jumlah.Berlangsung + jumlah.Selesai;

  const kartuRingkasan = [
    {
      kunci: 'total',
      label: 'Operasi hari ini',
      nilai: totalHariIni,
      ikon: CalendarDays,
      kotakIkon: 'bg-maroon-800 text-white',
      teks: 'text-ink-900',
    },
    ...URUTAN_STATUS_ACARA.map((st) => ({
      kunci: st,
      label: STATUS_ACARA[st].label,
      nilai: jumlah[st],
      ikon: GAYA_STATUS[st].ikon,
      kotakIkon: `${GAYA_STATUS[st].lembut} ${GAYA_STATUS[st].teks}`,
      teks: GAYA_STATUS[st].teks,
    })),
  ];

  const legenda = (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-sm text-ink-600">
      {URUTAN_STATUS_ACARA.map((st) => (
        <span key={st} className="inline-flex items-center gap-1.5">
          <span className={`w-2.5 h-2.5 rounded-full ${STATUS_ACARA[st].baris}`} />
          {STATUS_ACARA[st].label.replace(' Operasi', '')}
        </span>
      ))}
      <span className="inline-flex items-center gap-1.5">
        <span className="w-2.5 h-2.5 rounded-full bg-ink-300" />
        Kosong
      </span>
    </div>
  );

  return (
    <div className="space-y-6">
      {/* ===== Ringkasan hari ini ===== */}
      <section className="grid gap-4 grid-cols-2 xl:grid-cols-4">
        {kartuRingkasan.map((k) => {
          const Ikon = k.ikon;
          return (
            <div
              key={k.kunci}
              className="bg-white rounded-2xl border border-ink-200 shadow-card px-5 py-4 flex items-center gap-4"
            >
              <div className={`w-12 h-12 rounded-xl grid place-items-center shrink-0 ${k.kotakIkon}`}>
                <Ikon className="w-6 h-6" />
              </div>
              <div className="min-w-0">
                <p className="text-sm text-ink-500 truncate">{k.label}</p>
                <p className={`text-3xl font-extrabold leading-tight tabular-nums ${k.teks}`}>{k.nilai}</p>
              </div>
            </div>
          );
        })}
      </section>

      {/* ===== Ruangan Umum ===== */}
      <Panel
        judul="Ruangan Umum"
        keterangan="Display bersama untuk ruang dokter, ruang tunggu keluarga, dan informasi seluruh kamar."
        kanan={
          <span className="inline-flex items-center gap-2 text-sm text-ink-500">
            <CalendarDays className="w-4 h-4" />
            {formatDateIndo(hariIni)}
          </span>
        }
      >
        {/* Daftar baris: ikon & nama · keterangan · cakupan · tombol */}
        <ul className="-my-6 -mx-6 divide-y divide-ink-200">
          {DISPLAY_UMUM.map((d, i) => {
            const Ikon = IKON_UMUM[d.kode] || Monitor;
            return (
              <li
                key={d.kode}
                className="px-6 py-4 flex flex-col lg:flex-row lg:items-center gap-3 lg:gap-6 hover:bg-ink-50 transition-colors"
              >
                <div className="flex items-center gap-3 lg:w-80 shrink-0 min-w-0">
                  <span className="w-6 text-sm font-semibold text-ink-400 tabular-nums">{i + 1}</span>
                  <div className="w-10 h-10 rounded-xl bg-maroon-50 text-maroon-700 grid place-items-center shrink-0">
                    <Ikon className="w-5 h-5" />
                  </div>
                  <h3 className="font-bold text-ink-900 truncate">{d.nama}</h3>
                </div>

                <p className="flex-1 min-w-0 text-sm text-ink-600 lg:truncate" title={d.keterangan}>
                  {d.keterangan}
                </p>

                <div className="flex items-center gap-2 shrink-0 text-xs font-semibold">
                  <span className="px-2.5 py-1 rounded-full bg-ink-100 text-ink-700 whitespace-nowrap">
                    {d.filterTanggal ? 'Bisa pilih tanggal' : d.lingkup === 'pekan' ? '7 hari ke depan' : 'Hari ini'}
                  </span>
                  <span className="px-2.5 py-1 rounded-full bg-ink-100 text-ink-700 whitespace-nowrap">
                    {d.ringkas ? 'Tanpa nama pasien' : 'Data lengkap'}
                  </span>
                </div>

                <div className="w-full lg:w-60 shrink-0">{tombolAksi(d.kode)}</div>
              </li>
            );
          })}
        </ul>
      </Panel>

      {/* ===== Ruangan OK ===== */}
      <Panel
        judul="Ruangan OK"
        keterangan="Garis warna di atas kartu menunjukkan kondisi kamar saat ini."
        kanan={legenda}
      >
        {rooms.length === 0 ? (
          <div className="rounded-xl border border-dashed border-ink-300 p-8 text-center text-ink-500">
            Belum ada kamar operasi aktif. Tambahkan di menu Pengaturan.
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 2xl:grid-cols-4">
            {rooms.map((room) => {
              const daftar = perKamar[room.id] || [];
              // Sama dengan display kamar: bila >1 "Berlangsung", yang terakhir diubah.
              const { pasien: sorot, kondisi, lainSedang } = pilihPasienKamar(daftar);
              const hitung = (st) => daftar.filter((s) => s.status === st).length;

              return (
                <article
                  key={room.id}
                  className="rounded-xl border border-ink-200 overflow-hidden flex flex-col hover:shadow-lift transition-shadow"
                >
                  <span className={`h-1.5 ${kondisi ? STATUS_ACARA[kondisi].baris : 'bg-ink-300'}`} />

                  <div className="p-5 flex flex-col gap-4 flex-1">
                    {/* Kepala kartu */}
                    <div className="flex items-center justify-between gap-3">
                      <span
                        className={`px-3 py-1 rounded-full text-sm font-bold ${room.accentBg} text-white`}
                      >
                        {room.shortName}
                      </span>
                      <span className="text-xs font-semibold text-ink-400">{daftar.length} pasien</span>
                    </div>
                    <p className="-mt-2 text-sm text-ink-500 truncate" title={room.specialty}>
                      {room.specialty}
                    </p>

                    {/* Kondisi saat ini — tinggi tetap agar semua kartu sejajar */}
                    <div
                      className={`rounded-xl px-4 py-3 h-[5.75rem] flex flex-col justify-center ${
                        kondisi ? GAYA_STATUS[kondisi].lembut : 'bg-ink-50'
                      }`}
                    >
                      {kondisi ? (
                        <>
                          <p className={`text-xs font-bold uppercase tracking-wide ${GAYA_STATUS[kondisi].teks}`}>
                            {kondisi === 'Berlangsung' ? 'Sedang operasi' : kondisi === 'Terjadwal' ? 'Berikutnya' : 'Selesai semua'}
                            {lainSedang.length > 0 && (
                              <span
                                className="ml-2 normal-case tracking-normal text-[#b45309]"
                                title="Ada pasien lain yang masih berstatus Sedang Operasi di kamar ini. Tandai Selesai bila sudah."
                              >
                                ⚠ +{lainSedang.length} belum ditandai selesai
                              </span>
                            )}
                          </p>
                          {sorot ? (
                            <>
                              <p className="mt-0.5 font-bold text-ink-900 uppercase truncate">{sorot.namaPasien}</p>
                              <p className="text-sm text-ink-600 truncate">
                                {sorot.jamMulai}–{jamSelesai(sorot)} · {sorot.dpjp}
                              </p>
                            </>
                          ) : (
                            <p className="mt-0.5 text-sm text-ink-600">Seluruh operasi hari ini telah selesai.</p>
                          )}
                        </>
                      ) : (
                        <p className="text-sm text-ink-400 text-center">Tidak ada jadwal hari ini</p>
                      )}
                    </div>

                    {/* Progres hari ini */}
                    <div className="space-y-1.5">
                      <div className="flex h-2 rounded-full overflow-hidden bg-ink-100">
                        {daftar.length > 0 &&
                          ['Selesai', 'Berlangsung', 'Terjadwal'].map((st) =>
                            hitung(st) ? (
                              <span
                                key={st}
                                title={`${hitung(st)} ${STATUS_ACARA[st].label}`}
                                className={STATUS_ACARA[st].baris}
                                style={{ width: `${(hitung(st) / daftar.length) * 100}%` }}
                              />
                            ) : null
                          )}
                      </div>
                      <div className="grid grid-cols-3 text-xs font-semibold text-ink-500">
                        <span>
                          <span className="text-[#0073b7]">{hitung('Terjadwal')}</span> menunggu
                        </span>
                        <span className="text-center">
                          <span className="text-[#dd4b39]">{hitung('Berlangsung')}</span> sedang
                        </span>
                        <span className="text-right">
                          <span className="text-[#00a65a]">{hitung('Selesai')}</span> selesai
                        </span>
                      </div>
                    </div>

                    <div className="mt-auto pt-1">{tombolAksi(room.id)}</div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </Panel>

      {/* ===== Petunjuk pemasangan di TV ===== */}
      <div className="rounded-2xl border border-ink-200 bg-ink-50 px-6 py-4 flex items-center gap-4 text-sm text-ink-600">
        <Monitor className="w-5 h-5 text-maroon-800 shrink-0" />
        <p>
          <strong className="text-ink-900">Pasang di TV:</strong> buka link display (tombol <strong>Buka display</strong>{' '}
          atau <strong>salin link</strong>) di browser TV, <strong>login</strong> dengan akun SIM-OK, lalu tekan{' '}
          <strong>F11</strong>. Display wajib login sehingga tidak bisa dilihat orang tanpa akun. Data diperbarui
          otomatis tiap 30 detik.
        </p>
      </div>
    </div>
  );
}
