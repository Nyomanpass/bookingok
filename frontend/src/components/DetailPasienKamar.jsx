// Display per kamar (Acara OK): detail SATU pasien yang sedang dioperasi di
// kamar itu, besar dan jelas agar dokter/perawat bisa memastikan identitas
// pasien sebelum & selama tindakan.
//
// Aturan pemilihan pasien ada di lib/acaraOk.js (pilihPasienKamar):
//   - lebih dari satu "Berlangsung" -> yang PALING AKHIR diubah menjadi
//     Berlangsung, disertai peringatan agar pasien sebelumnya ditandai Selesai;
//   - tidak ada yang berlangsung -> pasien berikutnya (Menunggu Operasi).
import { AlertTriangle, ArrowRight, CheckCircle2, Clock, PlayCircle } from 'lucide-react';
import { getEndHour } from '../lib/waktu.js';
import { STATUS_ACARA, pilihPasienKamar } from '../lib/acaraOk.js';

const jamSelesai = (s) => `${String(getEndHour(s.jamMulai, s.durasiJam)).padStart(2, '0')}:00`;
const isi = (v, satuan = '') => (!v || v === '-' ? '-' : `${v}${satuan}`);

// '2026-12-23T10:35:30' -> '10.35'
const jamDari = (iso) => (iso ? iso.slice(11, 16).replace(':', '.') : '');

// Tabel label–isi: satu baris per data, urut dari atas ke bawah, ukuran huruf
// seragam supaya semua isi (nama pasien maupun nama dokter) sama mudah dibaca.
function TabelDetail({ judul, baris }) {
  return (
    <section className="rounded-xl border border-ink-200 overflow-hidden flex flex-col min-w-0">
      <h3 className="bg-maroon-800 text-white text-lg font-bold px-5 py-2.5 border-b-2 border-gold-400">
        {judul}
      </h3>
      <table className="w-full table-fixed border-collapse">
        <colgroup>
          <col style={{ width: '36%' }} />
          <col />
        </colgroup>
        <tbody>
          {baris.map(([label, nilai, sorot]) => (
            <tr key={label} className="border-b border-ink-200 last:border-b-0">
              <th
                scope="row"
                className="bg-ink-50 text-left align-top px-5 py-3 text-lg font-semibold text-ink-600 border-r border-ink-200"
              >
                {label}
              </th>
              <td
                className={`px-5 py-3 align-top text-xl font-bold break-words leading-snug ${
                  sorot ? 'text-maroon-800 uppercase' : 'text-ink-900'
                }`}
              >
                {nilai}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

export default function DetailPasienKamar({ kamar, daftar }) {
  const { pasien, kondisi, lainSedang } = pilihPasienKamar(daftar);
  const berikut =
    kondisi === 'Berlangsung'
      ? daftar
          .filter((s) => s.status === 'Terjadwal')
          .sort((a, b) => a.jamMulai.localeCompare(b.jamMulai))[0]
      : null;

  // ---- Tidak ada pasien untuk disorot --------------------------------------
  if (!pasien) {
    const selesaiSemua = kondisi === 'Selesai';
    return (
      <main className="flex-1 min-h-0 p-4">
        <div className="h-full bg-white rounded-2xl shadow-lift border border-ink-200/70 grid place-items-center text-center p-10">
          <div className="space-y-4">
            {selesaiSemua ? (
              <CheckCircle2 className="w-20 h-20 mx-auto text-[#00a65a]" />
            ) : (
              <Clock className="w-20 h-20 mx-auto text-ink-300" />
            )}
            <p className="text-4xl font-extrabold text-ink-900">
              {selesaiSemua ? 'Seluruh operasi hari ini telah selesai' : 'Tidak ada jadwal operasi hari ini'}
            </p>
            <p className="text-xl text-ink-500">
              {kamar.shortName} · {kamar.specialty}
            </p>
          </div>
        </div>
      </main>
    );
  }

  const sedang = kondisi === 'Berlangsung';
  const IkonStatus = sedang ? PlayCircle : Clock;

  return (
    <main className="flex-1 min-h-0 p-4">
      <div className="h-full flex flex-col bg-white rounded-2xl shadow-lift border border-ink-200/70 overflow-hidden">
        {/* ===== Pita status ===== */}
        <div className={`${STATUS_ACARA[kondisi].baris} text-white px-6 py-4 flex items-center justify-between gap-4`}>
          <div className="flex items-center gap-4 min-w-0">
            <IkonStatus className={`w-10 h-10 shrink-0 ${sedang ? 'animate-pulse' : ''}`} />
            <div className="min-w-0">
              <p className="text-3xl font-extrabold uppercase tracking-wide">
                {sedang ? 'Sedang Operasi' : 'Menunggu Operasi — pasien berikutnya'}
              </p>
              {sedang && pasien.statusSejak && (
                <p className="text-lg font-semibold text-white/90">Dimulai pukul {jamDari(pasien.statusSejak)}</p>
              )}
            </div>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            {pasien.jenis === 'Cito' && (
              <span className="px-3 py-1 rounded-lg bg-white text-[#dd4b39] text-lg font-extrabold">CITO</span>
            )}
            <div className="text-right leading-tight">
              <p className="text-sm font-semibold text-white/80">Jadwal</p>
              <p className="text-2xl font-extrabold tabular-nums">
                {pasien.jamMulai}–{jamSelesai(pasien)}
              </p>
            </div>
            <span className={`px-4 py-2 rounded-xl text-xl font-extrabold ${kamar.accentBg} text-white ring-2 ring-white/70`}>
              {kamar.shortName}
            </span>
          </div>
        </div>

        {/* ===== Peringatan: lebih dari satu pasien "Sedang Operasi" ===== */}
        {lainSedang.length > 0 && (
          <div className="bg-gold-50 border-b-2 border-gold-300 px-6 py-3 flex items-start gap-3 text-gold-900">
            <AlertTriangle className="w-6 h-6 shrink-0 mt-0.5" />
            <p className="text-lg font-semibold">
              Perhatian: {lainSedang.length} pasien lain di {kamar.shortName} masih berstatus Sedang Operasi (
              {lainSedang.map((s) => s.namaPasien.toUpperCase()).join(', ')}). Bila operasinya sudah selesai,
              tandai <strong>Selesai</strong> di SIM-OK. Yang tampil di layar ini adalah pasien yang terakhir
              dimulai.
            </p>
          </div>
        )}

        {/* ===== Detail pasien & operasi: dua tabel berdampingan ===== */}
        <div className="flex-1 min-h-0 overflow-y-auto p-5">
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-5 items-start">
            <TabelDetail
              judul="Data Pasien"
              baris={[
                ['Nama pasien', pasien.namaPasien, true],
                ['No. RM', pasien.noRM],
                ['Umur', isi(pasien.usia)],
                ['Jenis kelamin', isi(pasien.gender)],
                ['Berat / Tinggi', `${isi(pasien.beratKg, ' kg')} / ${isi(pasien.tinggiCm, ' cm')}`],
                ['Unit asal', isi(pasien.unitAsal)],
                ['Penjamin', isi(pasien.penjamin)],
              ]}
            />
            <TabelDetail
              judul="Data Operasi"
              baris={[
                ['Diagnosa', isi(pasien.diagnosis)],
                ['Tindakan', isi(pasien.tindakan)],
                ['Operator (DPJP)', isi(pasien.dpjp)],
                ['Anestesiolog', isi(pasien.dokterAnestesi)],
                ['Dokter anak', isi(pasien.dokterAnak)],
                ['Prioritas', pasien.jenis || '-'],
                ['Keterangan', pasien.catatan || '-'],
              ]}
            />
          </div>
        </div>

        {/* ===== Pasien berikutnya (ringkas) ===== */}
        {berikut && (
          <div className="shrink-0 border-t border-ink-200 bg-ink-50 px-6 py-3 flex items-center gap-3 text-lg">
            <ArrowRight className="w-5 h-5 text-[#0073b7] shrink-0" />
            <span className="font-bold text-[#0073b7] shrink-0">Berikutnya:</span>
            <span className="truncate text-ink-800">
              <strong className="tabular-nums">{berikut.jamMulai}</strong> · {berikut.namaPasien.toUpperCase()} ·{' '}
              {berikut.tindakan} · {berikut.dpjp}
            </span>
          </div>
        )}
      </div>
    </main>
  );
}
