// Modal detail satu tindakan operasi, termasuk aksi ubah status & hapus.
import { Trash2, X, Info, CircleAlert, LoaderCircle, CalendarClock, Pencil } from 'lucide-react';
import { useCallback, useRef, useState } from 'react';
import { useReferensi } from '../lib/referensi.js';
import { formatHour, getEndHour, formatDateIndo } from '../lib/waktu.js';
import {
  STATUS_VALUES,
  alasanTidakBoleh,
  bolehPindah,
} from '../lib/status.js';
import StatusBadge from './StatusBadge.jsx';
import JenisBadge from './JenisBadge.jsx';
import RescheduleForm from './RescheduleForm.jsx';

export default function ScheduleDetailModal({ schedule, schedules = [], onClose, onUpdateStatus, onReschedule, onEdit, onDeleteSchedule }) {
  const [menyimpan, setMenyimpan] = useState(false);
  const [formPindah, setFormPindah] = useState(false);
  const bolehPindahJadwal = schedule.status === 'Terjadwal' && Boolean(onReschedule);
  const [formPembatalan, setFormPembatalan] = useState(false);
  const [alasanPembatalan, setAlasanPembatalan] = useState('');
  const [galatPembatalan, setGalatPembatalan] = useState('');
  const tombolPembatalan = useRef(null);
  const fokusAlasan = useCallback((node) => {
    if (node) node.focus();
  }, []);
  const sedangMenyimpan = useRef(false);
  const { allRooms: rooms } = useReferensi();
  const roomObj = rooms.find((r) => r.id === schedule.roomId);
  const endJam = formatHour(getEndHour(schedule.jamMulai, schedule.durasiJam));

  // Pembatalan wajib disertai alasan — backend menolak bila kosong, dan
  // alasannya ikut tercatat di tabel riwayat status.
  const mintaUbahStatus = async (statusBaru, alasan) => {
    if (sedangMenyimpan.current || !bolehPindah(schedule.status, statusBaru)) return;
    if (statusBaru === 'Dibatalkan' && alasan === undefined) {
      setGalatPembatalan('');
      setFormPembatalan(true);
      return;
    }
    sedangMenyimpan.current = true;
    setMenyimpan(true);
    try {
      const berhasil = await onUpdateStatus(schedule.id, statusBaru, alasan?.trim());
      if (statusBaru === 'Dibatalkan') {
        if (berhasil === false) {
          setGalatPembatalan('Pembatalan belum tersimpan. Periksa pesan kesalahan dan coba lagi.');
        } else {
          setFormPembatalan(false);
          setAlasanPembatalan('');
          setGalatPembatalan('');
        }
      }
    } catch {
      setGalatPembatalan('Perubahan belum tersimpan. Silakan coba lagi.');
    } finally {
      sedangMenyimpan.current = false;
      setMenyimpan(false);
    }
  };

  const kembaliDariPembatalan = () => {
    if (sedangMenyimpan.current) return;
    setFormPembatalan(false);
    setGalatPembatalan('');
    requestAnimationFrame(() => tombolPembatalan.current?.focus());
  };

  const konfirmasiPembatalan = (event) => {
    event.preventDefault();
    if (!alasanPembatalan.trim()) {
      setGalatPembatalan('Isi alasan pembatalan terlebih dahulu.');
      return;
    }
    setGalatPembatalan('');
    void mintaUbahStatus('Dibatalkan', alasanPembatalan);
  };

  return (
    <div className="fixed inset-0 z-50 bg-ink-900/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div
        className={`bg-white rounded-2xl shadow-2xl w-full flex flex-col overflow-hidden border border-ink-200 transition-[max-width] duration-200 ${
          formPindah
            ? 'max-w-6xl h-[calc(100dvh-2rem)]'
            : 'max-w-4xl max-h-[calc(100dvh-2rem)]'
        }`}
      >
        {/* Header Modal */}
        <div className={`${roomObj?.accentBg || 'bg-maroon-700'} text-white px-6 py-4 flex shrink-0 items-center justify-between gap-4`}>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold uppercase tracking-wider bg-white/20 px-2.5 py-0.5 rounded">
                {schedule.id}
              </span>
              <JenisBadge jenis={schedule.jenis} />
            </div>
            <h3 className="text-lg font-bold mt-1">{schedule.namaPasien}</h3>
          </div>
          <button
            onClick={onClose}
            disabled={menyimpan}
            aria-label="Tutup detail tindakan"
            className="p-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-white transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Isi Detail */}
        <div className="p-4 sm:p-6 space-y-4 text-sm min-h-0 overflow-y-auto break-words">
          <div className="flex flex-wrap items-center justify-between gap-3 bg-ink-50 p-3 rounded-xl border border-ink-200">
            <div>
              <p className="font-bold text-ink-900">
                {roomObj?.name} • {schedule.jamMulai} – {endJam} ({schedule.durasiJam} Slot / Jam)
              </p>
              <p className="text-sm text-ink-600">{formatDateIndo(schedule.tanggal)}</p>
            </div>
            <div className="flex items-center gap-2">
              <StatusBadge status={schedule.status} />
              {onEdit && schedule.status !== 'Dibatalkan' && !formPindah && !formPembatalan && (
                <button
                  type="button"
                  onClick={() => onEdit(schedule)}
                  disabled={menyimpan}
                  title="Edit data booking di halaman booking"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-maroon-200 bg-maroon-50 text-sm font-semibold text-maroon-800 hover:bg-maroon-100 cursor-pointer"
                >
                  <Pencil className="w-4 h-4" aria-hidden="true" />
                  Edit
                </button>
              )}
              {bolehPindahJadwal && !formPindah && !formPembatalan && (
                <button
                  type="button"
                  onClick={() => setFormPindah(true)}
                  disabled={menyimpan}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-ink-300 bg-white text-sm font-semibold text-ink-800 hover:bg-ink-100 cursor-pointer"
                >
                  <CalendarClock className="w-4 h-4" aria-hidden="true" />
                  Pindah Jadwal
                </button>
              )}
            </div>
          </div>

          {!formPindah && (<>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm [&>div]:min-w-0">
            <div className="p-3 rounded-xl border border-ink-200">
              <span className="text-ink-400 block">No. Rekam Medis</span>
              <span className="font-mono font-bold text-sm text-ink-900">{schedule.noRM}</span>
            </div>
            <div className="p-3 rounded-xl border border-ink-200">
              <span className="text-ink-400 block">Usia / Penjamin</span>
              <span className="font-semibold text-ink-900">
                {schedule.usia} • {schedule.penjamin}
              </span>
            </div>
            <div className="p-3 rounded-xl border border-ink-200">
              <span className="text-ink-400 block">Unit Asal</span>
              <span className="font-bold text-ink-900">{schedule.unitAsal}</span>
            </div>
            <div className="p-3 rounded-xl border border-ink-200">
              <span className="text-ink-400 block">Rencana Tindakan</span>
              <span className="font-bold text-maroon-800 text-sm">{schedule.tindakan}</span>
              <span className="text-ink-500 block mt-0.5">
                Diagnosis: {schedule.diagnosis || '-'}
              </span>
            </div>
            <div className="p-3 rounded-xl border border-ink-200">
              <span className="text-ink-400 block">Dokter Penanggung Jawab Pelayanan (DPJP)</span>
              <span className="font-bold text-ink-900 text-sm">{schedule.dpjp}</span>
            </div>
            <div className="p-3 rounded-xl border border-ink-200">
              <span className="text-ink-400 block">Fisik (Berat / Tinggi / Gender)</span>
              <span className="font-semibold text-ink-900">
                {schedule.beratKg ? `${schedule.beratKg} kg` : '-'} •{' '}
                {schedule.tinggiCm ? `${schedule.tinggiCm} cm` : '-'} • {schedule.gender || '-'}
              </span>
            </div>
            <div className="p-3 rounded-xl border border-ink-200">
              <span className="text-ink-400 block">Dokter Anak / Anestesiolog</span>
              <span className="font-semibold text-ink-900">
                {schedule.dokterAnak || '-'} • {schedule.dokterAnestesi || '-'}
              </span>
            </div>
            <div className="p-3 rounded-xl border border-gold-200 bg-gold-50">
              <span className="text-gold-900 font-semibold block">Petugas &amp; Email Unit Penginput</span>
              <span className="font-bold text-ink-900">
                {schedule.inputBy || 'Petugas Unit'}
              </span>{' '}
              <span className="text-ink-600">
                ({schedule.inputEmail || schedule.inputUnit || '-'})
              </span>
            </div>
          </div>

          {schedule.catatan && (
            <div className="p-3 rounded-xl bg-gold-50 border border-gold-200 text-sm text-gold-900">
              <p className="font-bold flex items-center gap-1 mb-0.5">
                <Info className="w-3.5 h-3.5" /> Catatan Persiapan:
              </p>
              <p>{schedule.catatan}</p>
            </div>
          )}
          </>)}

          {/* Kontrol Ubah Status — hanya transisi yang sah yang bisa ditekan */}
          <div className="pt-2 border-t border-ink-200">
            {formPindah ? (
              <RescheduleForm
                schedule={schedule}
                schedules={schedules}
                onCancel={() => setFormPindah(false)}
                onSubmit={async (jadwalBaru) => {
                  const berhasil = await onReschedule(schedule.id, jadwalBaru);
                  if (berhasil !== false) setFormPindah(false);
                  return berhasil;
                }}
              />
            ) : formPembatalan ? (
              <form
                onSubmit={konfirmasiPembatalan}
                onKeyDown={(event) => {
                  if (event.key === 'Escape') {
                    event.stopPropagation();
                    kembaliDariPembatalan();
                  }
                }}
                className="mt-2 rounded-xl border border-maroon-200 bg-maroon-50/60 p-4 space-y-3"
                aria-label="Pembatalan tindakan"
                aria-busy={menyimpan}
              >
                <div className="flex items-start gap-3">
                  <div className="rounded-xl bg-maroon-100 p-2 text-maroon-700 shrink-0">
                    <CircleAlert className="w-5 h-5" aria-hidden="true" />
                  </div>
                  <div>
                    <h4 className="font-bold text-maroon-800">Batalkan tindakan operasi?</h4>
                    <p className="mt-1 text-sm text-ink-600">
                      Pembatalan untuk <strong>{schedule.namaPasien}</strong> akan dicatat beserta alasannya.
                      Slot jadwal ini akan tersedia kembali.
                    </p>
                  </div>
                </div>
                <div>
                  <label htmlFor="alasan-pembatalan" className="block text-sm font-semibold text-ink-800 mb-1.5">
                    Alasan pembatalan <span className="text-maroon-600">(wajib)</span>
                  </label>
                  <textarea
                    id="alasan-pembatalan"
                    ref={fokusAlasan}
                    rows={3}
                    value={alasanPembatalan}
                    disabled={menyimpan}
                    aria-required="true"
                    aria-invalid={Boolean(galatPembatalan)}
                    aria-describedby={galatPembatalan ? 'galat-pembatalan' : 'petunjuk-pembatalan'}
                    onChange={(event) => {
                      setAlasanPembatalan(event.target.value);
                      setGalatPembatalan('');
                    }}
                    placeholder="Tuliskan alasan pembatalan secara jelas..."
                    className="block w-full rounded-xl border border-ink-300 bg-white px-3 py-2.5 text-sm text-ink-900 placeholder:text-ink-400 focus:border-maroon-500 focus:ring-2 focus:ring-maroon-100 focus:outline-none resize-y disabled:opacity-60"
                  />
                  {galatPembatalan ? (
                    <p id="galat-pembatalan" role="alert" className="mt-1.5 text-sm text-maroon-700">{galatPembatalan}</p>
                  ) : (
                    <p id="petunjuk-pembatalan" className="mt-1.5 text-xs text-ink-500">Status berubah setelah Anda mengonfirmasi pembatalan.</p>
                  )}
                </div>
                <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
                  <button type="button" onClick={kembaliDariPembatalan} disabled={menyimpan}
                    className="px-4 py-2.5 rounded-xl border border-ink-300 bg-white text-ink-700 font-semibold hover:bg-ink-50 disabled:opacity-50 cursor-pointer">
                    Kembali
                  </button>
                  <button type="submit" disabled={menyimpan}
                    className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-maroon-700 text-white font-semibold hover:bg-maroon-800 disabled:opacity-60 disabled:cursor-wait cursor-pointer">
                    {menyimpan && <LoaderCircle className="w-4 h-4 animate-spin" aria-hidden="true" />}
                    {menyimpan ? 'Menyimpan...' : 'Konfirmasi pembatalan'}
                  </button>
                </div>
              </form>
            ) : (
            <>
            <p className="text-sm font-bold text-ink-700 mb-2">Ubah Status Tindakan:</p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {STATUS_VALUES.map((st) => {
                const iniStatusSekarang = schedule.status === st;
                const boleh = bolehPindah(schedule.status, st);

                return (
                  <button
                    key={st}
                    ref={st === 'Dibatalkan' ? tombolPembatalan : undefined}
                    type="button"
                    disabled={menyimpan || !boleh}
                    title={boleh ? `Ubah status menjadi "${st}"` : alasanTidakBoleh(schedule.status, st)}
                    onClick={() => mintaUbahStatus(st)}
                    className={`py-2 px-2.5 rounded-xl text-sm font-semibold border transition-all ${
                      iniStatusSekarang
                        ? 'bg-ink-900 text-white border-ink-900'
                        : boleh
                          ? 'bg-white text-ink-700 border-ink-300 hover:bg-ink-50 cursor-pointer'
                          : 'bg-ink-50 text-ink-300 border-ink-200 cursor-not-allowed'
                    }`}
                  >
                    {st}
                  </button>
                );
              })}
            </div>
            {menyimpan && (
              <p className="text-sm text-ink-500 mt-2" role="status">Menyimpan perubahan status...</p>
            )}
            </>
            )}
          </div>
        </div>

        {/* Footer Modal */}
        <div className="px-6 py-3.5 bg-ink-50 border-t border-ink-200 flex shrink-0 items-center justify-between">
          <button
            onClick={() => onDeleteSchedule(schedule.id)}
            disabled={menyimpan || formPembatalan || formPindah}
            className="flex items-center gap-1.5 text-sm font-semibold text-maroon-600 hover:text-maroon-700 cursor-pointer"
          >
            <Trash2 className="w-4 h-4" />
            <span>Hapus Jadwal</span>
          </button>
          <button
            onClick={onClose}
            disabled={menyimpan}
            className="px-4 py-2 rounded-xl bg-ink-800 hover:bg-ink-900 text-white text-sm font-semibold cursor-pointer"
          >
            Tutup
          </button>
        </div>
      </div>
    </div>
  );
}
