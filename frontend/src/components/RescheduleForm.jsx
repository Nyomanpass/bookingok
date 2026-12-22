// Form "Pindah Jadwal" di dalam modal detail tindakan.
//
// Petugas memilih tanggal, kamar, jam mulai, dan durasi baru. Slot yang sudah
// dipakai booking lain ditampilkan terblokir dan tombol simpan dimatikan bila
// pilihan bentrok. Pengecekan ini hanya pemberitahuan awal: keputusan akhir
// tetap di server (constraint EXCLUDE PostgreSQL), sehingga dua petugas yang
// memindahkan ke slot yang sama bersamaan tetap tidak bisa lolos berdua.
import { useMemo, useState } from 'react';
import { CalendarClock, LoaderCircle, AlertTriangle } from 'lucide-react';
import { useReferensi } from '../lib/referensi.js';
import {
  formatHour,
  formatDateIndo,
  getEndHour,
  getLocalTodayString,
  getOccupiedSlotHours,
  parseStartHour,
} from '../lib/waktu.js';
import Dropdown from './Dropdown.jsx';

const BATAS_SELESAI = 22; // jam operasional berakhir 22:00

export default function RescheduleForm({ schedule, schedules, onSubmit, onCancel }) {
  const { rooms, slotHours, durationOptions } = useReferensi();
  const [form, setForm] = useState({
    tanggal: schedule.tanggal,
    roomId: schedule.roomId,
    jamMulai: schedule.jamMulai,
    durasiJam: Number(schedule.durasiJam) || 1,
  });
  const [alasan, setAlasan] = useState('');
  const [menyimpan, setMenyimpan] = useState(false);
  const [galat, setGalat] = useState('');

  const kamar = rooms.find((r) => r.id === form.roomId);
  const slotKamar = useMemo(
    () => slotHours.filter((h) => !kamar || (h >= kamar.slotStart && h <= kamar.slotEnd)),
    [slotHours, kamar]
  );

  // Booking lain di kamar & tanggal tujuan. Booking ini sendiri dikecualikan
  // supaya memperpanjang/menggeser sedikit di slot yang sama tetap bisa.
  const jadwalLain = useMemo(
    () =>
      schedules
        .filter(
          (s) =>
            s.id !== schedule.id &&
            s.tanggal === form.tanggal &&
            s.roomId === form.roomId &&
            s.status !== 'Dibatalkan'
        )
        .sort((a, b) => a.jamMulai.localeCompare(b.jamMulai)),
    [schedules, schedule.id, form.tanggal, form.roomId]
  );

  const jamTerisi = useMemo(() => {
    const peta = new Map();
    jadwalLain.forEach((item) => getOccupiedSlotHours(item).forEach((h) => peta.set(h, item)));
    return peta;
  }, [jadwalLain]);

  const mulai = parseStartHour(form.jamMulai);
  const selesai = getEndHour(form.jamMulai, form.durasiJam);
  const jamDipilih = useMemo(() => {
    const set = new Set();
    for (let h = mulai; h < selesai; h++) set.add(h);
    return set;
  }, [mulai, selesai]);

  const bentrok = useMemo(
    () => [...jamDipilih].map((h) => jamTerisi.get(h)).find(Boolean),
    [jamDipilih, jamTerisi]
  );
  const lewatJamOperasional = selesai > BATAS_SELESAI;
  const diLuarSlotKamar = kamar && (mulai < kamar.slotStart || mulai > kamar.slotEnd);
  const tidakBerubah =
    form.tanggal === schedule.tanggal &&
    form.roomId === schedule.roomId &&
    form.jamMulai === schedule.jamMulai &&
    Number(form.durasiJam) === Number(schedule.durasiJam);

  let masalah = '';
  if (!form.tanggal) masalah = 'Pilih tanggal tujuan.';
  else if (bentrok)
    masalah = `Bentrok dengan ${bentrok.namaPasien} (${bentrok.jamMulai} – ${formatHour(
      getEndHour(bentrok.jamMulai, bentrok.durasiJam)
    )}). Pilih slot lain.`;
  else if (lewatJamOperasional) masalah = 'Operasi berakhir melewati 22:00. Kurangi durasi atau majukan jam mulai.';
  else if (diLuarSlotKamar) masalah = `Jam mulai di luar jam layanan ${kamar.shortName || kamar.id}.`;
  else if (tidakBerubah) masalah = 'Belum ada perubahan dari jadwal saat ini.';

  const ubah = (field, value) => {
    setGalat('');
    setForm((prev) => {
      const next = { ...prev, [field]: value };
      if (field === 'roomId') {
        const r = rooms.find((x) => x.id === value);
        const h = parseStartHour(prev.jamMulai);
        if (r && (h < r.slotStart || h > r.slotEnd)) next.jamMulai = formatHour(r.slotStart);
      }
      return next;
    });
  };

  const kirim = async (event) => {
    event.preventDefault();
    if (masalah || menyimpan) return;
    setMenyimpan(true);
    setGalat('');
    try {
      const berhasil = await onSubmit({ ...form, alasan: alasan.trim() });
      if (berhasil === false) {
        setGalat('Jadwal belum dipindah. Periksa pesan kesalahan lalu coba lagi.');
      }
    } finally {
      setMenyimpan(false);
    }
  };

  return (
    <form
      onSubmit={kirim}
      onKeyDown={(event) => {
        if (event.key === 'Escape' && !menyimpan) {
          event.stopPropagation();
          onCancel();
        }
      }}
      aria-label="Pindah jadwal tindakan"
      aria-busy={menyimpan}
      className="mt-2 rounded-xl border border-ink-200 bg-ink-50/60 p-4 space-y-4"
    >
      <div className="flex items-start gap-3">
        <div className="rounded-xl bg-ink-100 p-2 text-ink-700 shrink-0">
          <CalendarClock className="w-5 h-5" aria-hidden="true" />
        </div>
        <div>
          <h4 className="font-bold text-ink-900">Pindah jadwal tindakan</h4>
          <p className="mt-1 text-sm text-ink-600">
            Pilih slot baru untuk <strong>{schedule.namaPasien}</strong>. Slot yang sudah terisi
            booking lain tidak dapat dipilih.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] gap-5">
        {/* Kolom kiri — pilihan jadwal baru */}
        <div className="space-y-4 min-w-0">
          <div>
            <label htmlFor="pindah-tanggal" className="block text-sm font-semibold text-ink-700 mb-1.5">Tanggal</label>
            <input
              id="pindah-tanggal"
              type="date"
              value={form.tanggal}
              min={getLocalTodayString(0)}
              disabled={menyimpan}
              onChange={(e) => ubah('tanggal', e.target.value)}
              className="w-full px-4 py-3 rounded-xl border border-ink-300 bg-white text-base focus:outline-none focus:ring-2 focus:ring-maroon-600"
            />
          </div>
          <div>
            <label className="block text-sm font-semibold text-ink-700 mb-1.5">Kamar operasi</label>
            <Dropdown
              aria-label="Kamar operasi tujuan"
              value={form.roomId}
              onChange={(e) => ubah('roomId', e.target.value)}
              className="w-full px-4 py-3 rounded-xl border border-ink-300 bg-white text-base focus:outline-none focus:ring-2 focus:ring-maroon-600"
            >
              {rooms.map((r) => (
                <option key={r.id} value={r.id}>{r.name}</option>
              ))}
            </Dropdown>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-semibold text-ink-700 mb-1.5">Jam mulai</label>
              <Dropdown
                aria-label="Jam mulai baru"
                value={form.jamMulai}
                onChange={(e) => ubah('jamMulai', e.target.value)}
                className="w-full px-4 py-3 rounded-xl border border-ink-300 bg-white text-base focus:outline-none focus:ring-2 focus:ring-maroon-600"
              >
                {slotKamar.map((h) => (
                  <option key={h} value={formatHour(h)} disabled={jamTerisi.has(h)}>
                    {formatHour(h)} {jamTerisi.has(h) ? '(Terisi)' : '(Kosong)'}
                  </option>
                ))}
              </Dropdown>
            </div>
            <div>
              <label className="block text-sm font-semibold text-ink-700 mb-1.5">Durasi</label>
              <Dropdown
                aria-label="Durasi baru"
                value={form.durasiJam}
                onChange={(e) => ubah('durasiJam', Number(e.target.value))}
                className="w-full px-4 py-3 rounded-xl border border-ink-300 bg-white text-base focus:outline-none focus:ring-2 focus:ring-maroon-600"
              >
                {durationOptions.map((jam) => (
                  <option key={jam} value={jam}>{jam} jam</option>
                ))}
              </Dropdown>
            </div>
          </div>

          {/* Ringkasan dari → menjadi */}
          <div className="rounded-xl border border-ink-200 bg-white divide-y divide-ink-100 text-sm">
            <div className="p-3">
              <p className="text-xs font-semibold uppercase tracking-wide text-ink-400">Jadwal lama</p>
              <p className="mt-0.5 font-semibold text-ink-500 line-through decoration-ink-300">
                {schedule.roomId} · {formatDateIndo(schedule.tanggal)} · {schedule.jamMulai}–{formatHour(getEndHour(schedule.jamMulai, schedule.durasiJam))}
              </p>
            </div>
            <div className="p-3">
              <p className="text-xs font-semibold uppercase tracking-wide text-green-700">Jadwal baru</p>
              <p className="mt-0.5 font-bold text-ink-900">
                {form.roomId} · {formatDateIndo(form.tanggal)} · {form.jamMulai}–{formatHour(selesai)}
                <span className="ml-1 font-normal text-ink-500">({form.durasiJam} jam)</span>
              </p>
            </div>
          </div>

          <div>
            <label htmlFor="pindah-alasan" className="block text-sm font-semibold text-ink-700 mb-1.5">
              Alasan pindah jadwal <span className="font-normal text-ink-400">(opsional)</span>
            </label>
            <textarea
              id="pindah-alasan"
              rows={3}
              value={alasan}
              disabled={menyimpan}
              onChange={(e) => setAlasan(e.target.value)}
              placeholder="Mis. permintaan DPJP, pasien belum siap, kamar dipakai cito..."
              className="block w-full rounded-xl border border-ink-300 bg-white px-4 py-2.5 text-sm placeholder:text-ink-400 focus:border-maroon-500 focus:ring-2 focus:ring-maroon-100 focus:outline-none resize-y"
            />
          </div>
        </div>

        {/* Kolom kanan — peta slot kamar tujuan */}
        <div className="min-w-0 rounded-xl border border-ink-200 bg-white p-4 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h5 className={`text-base font-bold ${kamar?.accentText || 'text-ink-900'}`}>
                Peta slot {kamar?.shortName || form.roomId}
              </h5>
              <p className="text-sm text-ink-500">{formatDateIndo(form.tanggal)}</p>
            </div>
            <span className="shrink-0 px-3 py-1 rounded-full text-sm font-bold bg-green-50 text-green-800 border border-green-200">
              {slotKamar.filter((h) => !jamTerisi.has(h)).length} kosong
            </span>
          </div>

          <div className="grid grid-cols-3 sm:grid-cols-4 xl:grid-cols-5 gap-2">
            {slotKamar.map((h) => {
              const terisi = jamTerisi.get(h);
              const dipilih = jamDipilih.has(h);
              let kelas = 'border-green-200 bg-green-50 text-green-800 hover:bg-green-100 cursor-pointer';
              let label = 'Kosong';
              if (terisi && dipilih) {
                kelas = 'border-maroon-700 bg-maroon-700 text-white ring-2 ring-maroon-300';
                label = 'Bentrok';
              } else if (terisi) {
                kelas = 'border-ink-300 bg-ink-100 text-ink-500 cursor-not-allowed';
                label = 'Terisi';
              } else if (dipilih) {
                kelas = 'border-green-700 bg-green-700 text-white shadow-card';
                label = 'Dipilih';
              }
              return (
                <button
                  key={h}
                  type="button"
                  disabled={Boolean(terisi) || menyimpan}
                  title={terisi ? `Terisi: ${terisi.namaPasien}` : `Mulai pukul ${formatHour(h)}`}
                  onClick={() => ubah('jamMulai', formatHour(h))}
                  className={`py-3 px-2 rounded-xl border text-center transition-colors ${kelas}`}
                >
                  <div className="text-base font-bold leading-tight">{formatHour(h)}</div>
                  <div className="text-xs opacity-90 leading-tight mt-0.5">{label}</div>
                </button>
              );
            })}
          </div>

          <div className="pt-3 border-t border-ink-200">
            <h6 className="text-sm font-semibold text-ink-500 mb-2">
              Sudah terjadwal di kamar ini ({jadwalLain.length})
            </h6>
            {jadwalLain.length === 0 ? (
              <p className="py-4 text-center text-sm text-ink-400 rounded-xl border border-dashed border-ink-200">
                Belum ada jadwal lain — seluruh slot masih kosong.
              </p>
            ) : (
              <ul className="space-y-1.5">
                {jadwalLain.map((item) => (
                  <li key={item.id} className="flex items-center justify-between gap-3 px-3 py-2 rounded-lg bg-ink-50 border border-ink-200 text-sm">
                    <span className="font-semibold text-ink-900 truncate">{item.namaPasien}</span>
                    <span className="shrink-0 font-mono text-ink-600">
                      {item.jamMulai}–{formatHour(getEndHour(item.jamMulai, item.durasiJam))}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>

      {(masalah || galat) && (
        <p role="alert" className="flex items-start gap-2 text-sm text-maroon-700">
          <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
          <span>{galat || masalah}</span>
        </p>
      )}

      <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
        <button
          type="button"
          onClick={onCancel}
          disabled={menyimpan}
          className="px-4 py-2.5 rounded-xl border border-ink-300 bg-white text-ink-700 font-semibold hover:bg-ink-50 disabled:opacity-50 cursor-pointer"
        >
          Kembali
        </button>
        <button
          type="submit"
          disabled={menyimpan || Boolean(masalah)}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-ink-900 text-white font-semibold hover:bg-ink-800 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
        >
          {menyimpan && <LoaderCircle className="w-4 h-4 animate-spin" aria-hidden="true" />}
          {menyimpan ? 'Menyimpan...' : 'Simpan jadwal baru'}
        </button>
      </div>
    </form>
  );
}
