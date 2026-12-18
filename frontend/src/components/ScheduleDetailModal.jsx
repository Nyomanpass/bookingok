// Modal detail satu tindakan operasi, termasuk aksi ubah status & hapus.
import { Trash2, X, Info } from 'lucide-react';
import { useReferensi } from '../lib/referensi.js';
import { formatHour, getEndHour, formatDateIndo } from '../lib/waktu.js';
import {
  STATUS_VALUES,
  TRANSISI_SAH,
  alasanTidakBoleh,
  bolehPindah,
} from '../lib/status.js';
import StatusBadge from './StatusBadge.jsx';
import JenisBadge from './JenisBadge.jsx';

export default function ScheduleDetailModal({ schedule, onClose, onUpdateStatus, onDeleteSchedule }) {
  const { rooms } = useReferensi();
  const roomObj = rooms.find((r) => r.id === schedule.roomId);
  const endJam = formatHour(getEndHour(schedule.jamMulai, schedule.durasiJam));

  // Pembatalan wajib disertai alasan — backend menolak bila kosong, dan
  // alasannya ikut tercatat di tabel riwayat status.
  const mintaUbahStatus = (statusBaru) => {
    if (statusBaru !== 'Dibatalkan') {
      onUpdateStatus(schedule.id, statusBaru);
      return;
    }

    const alasan = window.prompt(
      `Alasan pembatalan operasi ${schedule.namaPasien} (${schedule.id}):`
    );
    if (alasan === null) return; // petugas menekan Batal
    if (!alasan.trim()) {
      window.alert('Alasan pembatalan wajib diisi.');
      return;
    }
    onUpdateStatus(schedule.id, statusBaru, alasan.trim());
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-2xl max-w-lg w-full overflow-hidden border border-slate-200">
        {/* Header Modal */}
        <div className={`${roomObj?.accentBg || 'bg-teal-700'} text-white px-6 py-4 flex items-center justify-between`}>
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
            className="p-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-white transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Isi Detail */}
        <div className="p-6 space-y-4 text-sm">
          <div className="flex items-center justify-between bg-slate-50 p-3 rounded-xl border border-slate-200">
            <div>
              <p className="text-xs text-slate-500">Kamar &amp; Slot Waktu</p>
              <p className="font-bold text-slate-900">
                {roomObj?.name} • {schedule.jamMulai} – {endJam} ({schedule.durasiJam} Slot / Jam)
              </p>
              <p className="text-xs text-slate-600">{formatDateIndo(schedule.tanggal)}</p>
            </div>
            <StatusBadge status={schedule.status} />
          </div>

          <div className="grid grid-cols-2 gap-3 text-xs">
            <div className="p-3 rounded-xl border border-slate-200">
              <span className="text-slate-400 block">No. Rekam Medis</span>
              <span className="font-mono font-bold text-sm text-slate-900">{schedule.noRM}</span>
            </div>
            <div className="p-3 rounded-xl border border-slate-200">
              <span className="text-slate-400 block">Usia / Penjamin</span>
              <span className="font-semibold text-slate-900">
                {schedule.usia} • {schedule.penjamin}
              </span>
            </div>
            <div className="p-3 rounded-xl border border-slate-200 col-span-2">
              <span className="text-slate-400 block">Unit Asal</span>
              <span className="font-bold text-slate-900">{schedule.unitAsal}</span>
            </div>
            <div className="p-3 rounded-xl border border-slate-200 col-span-2">
              <span className="text-slate-400 block">Rencana Tindakan</span>
              <span className="font-bold text-teal-800 text-sm">{schedule.tindakan}</span>
              <span className="text-slate-500 block mt-0.5">
                Diagnosis: {schedule.diagnosis || '-'}
              </span>
            </div>
            <div className="p-3 rounded-xl border border-slate-200 col-span-2">
              <span className="text-slate-400 block">Dokter Penanggung Jawab Pelayanan (DPJP)</span>
              <span className="font-bold text-slate-900 text-sm">{schedule.dpjp}</span>
            </div>
            <div className="p-3 rounded-xl border border-teal-100 bg-teal-50/60 col-span-2">
              <span className="text-teal-700 font-semibold block">Petugas &amp; Email Unit Penginput</span>
              <span className="font-bold text-slate-900">
                {schedule.inputBy || 'Petugas Unit'}
              </span>{' '}
              <span className="text-slate-600">
                ({schedule.inputEmail || schedule.inputUnit || '-'})
              </span>
            </div>
          </div>

          {schedule.catatan && (
            <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900">
              <p className="font-bold flex items-center gap-1 mb-0.5">
                <Info className="w-3.5 h-3.5" /> Catatan Persiapan:
              </p>
              <p>{schedule.catatan}</p>
            </div>
          )}

          {/* Kontrol Ubah Status — hanya transisi yang sah yang bisa ditekan */}
          <div className="pt-2 border-t border-slate-200">
            <p className="text-xs font-bold text-slate-700 mb-2">Ubah Status Tindakan:</p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {STATUS_VALUES.map((st) => {
                const iniStatusSekarang = schedule.status === st;
                const boleh = bolehPindah(schedule.status, st);

                return (
                  <button
                    key={st}
                    type="button"
                    disabled={!boleh}
                    title={boleh ? `Ubah status menjadi "${st}"` : alasanTidakBoleh(schedule.status, st)}
                    onClick={() => mintaUbahStatus(st)}
                    className={`py-2 px-2.5 rounded-xl text-xs font-semibold border transition-all ${
                      iniStatusSekarang
                        ? 'bg-slate-900 text-white border-slate-900'
                        : boleh
                          ? 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50 cursor-pointer'
                          : 'bg-slate-50 text-slate-300 border-slate-200 cursor-not-allowed'
                    }`}
                  >
                    {st}
                  </button>
                );
              })}
            </div>
            {TRANSISI_SAH[schedule.status].length === 0 && (
              <p className="text-[11px] text-slate-500 mt-2 leading-relaxed">
                Status &ldquo;{schedule.status}&rdquo; bersifat final — tidak dapat diubah lagi
                demi menjaga jejak rekam medis.
              </p>
            )}
          </div>
        </div>

        {/* Footer Modal */}
        <div className="px-6 py-3.5 bg-slate-50 border-t border-slate-200 flex items-center justify-between">
          <button
            onClick={() => onDeleteSchedule(schedule.id)}
            className="flex items-center gap-1.5 text-xs font-semibold text-rose-600 hover:text-rose-700 cursor-pointer"
          >
            <Trash2 className="w-4 h-4" />
            <span>Hapus Jadwal</span>
          </button>
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-900 text-white text-xs font-semibold cursor-pointer"
          >
            Tutup
          </button>
        </div>
      </div>
    </div>
  );
}
