import { useEffect, useRef, useState } from 'react';
import { Trash2, LoaderCircle } from 'lucide-react';
import { formatDateIndo } from '../lib/waktu.js';

export default function DeleteScheduleDialog({ schedule, onClose, onConfirm }) {
  const dialog = useRef(null);
  const sedangMenghapus = useRef(false);
  const [menghapus, setMenghapus] = useState(false);
  const [galat, setGalat] = useState('');

  useEffect(() => {
    const element = dialog.current;
    element.showModal();
    return () => element.close();
  }, []);

  const hapus = async () => {
    if (sedangMenghapus.current) return;
    sedangMenghapus.current = true;
    setMenghapus(true);
    setGalat('');
    try {
      const berhasil = await onConfirm(schedule.id);
      if (berhasil) onClose();
      else setGalat('Jadwal belum berhasil dihapus. Pastikan Anda masuk sebagai Admin dan koneksi tersedia, lalu coba lagi.');
    } catch {
      setGalat('Jadwal belum berhasil dihapus. Silakan coba lagi.');
    } finally {
      sedangMenghapus.current = false;
      setMenghapus(false);
    }
  };

  return (
    <dialog
      ref={dialog}
      aria-labelledby="judul-hapus-jadwal"
      aria-describedby="pesan-hapus-jadwal"
      aria-busy={menghapus}
      onCancel={(event) => {
        event.preventDefault();
        if (!sedangMenghapus.current) onClose();
      }}
      className="m-auto w-[calc(100%-2rem)] max-w-lg max-h-[calc(100dvh-2rem)] overflow-y-auto rounded-2xl border border-ink-200 bg-white p-0 text-ink-900 shadow-2xl backdrop:bg-ink-900/60 backdrop:backdrop-blur-sm"
    >
      <div className="p-5 sm:p-6">
        <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-maroon-50 text-maroon-700">
          <Trash2 className="h-6 w-6" aria-hidden="true" />
        </div>
        <h2 id="judul-hapus-jadwal" className="text-lg font-bold">Yakin ingin menghapus jadwal ini?</h2>
        <p id="pesan-hapus-jadwal" className="mt-2 text-sm text-ink-600">
          Jadwal akan dihapus dari daftar dan slotnya tersedia kembali. Tindakan ini tidak dapat dibatalkan melalui aplikasi.
        </p>
        <div className="mt-4 rounded-xl border border-ink-200 bg-ink-50 p-3 text-sm break-words">
          <p className="font-bold">{schedule.namaPasien}</p>
          <p className="mt-1 text-ink-600">{schedule.id}</p>
          {schedule.tanggal && <p className="text-ink-600">{formatDateIndo(schedule.tanggal)} · {schedule.jamMulai} · {schedule.roomId}</p>}
          <p className="mt-1 text-ink-700">{schedule.tindakan}</p>
        </div>
        {galat && <p role="alert" className="mt-3 text-sm text-maroon-700">{galat}</p>}
      </div>
      <div className="flex flex-col-reverse gap-2 border-t border-ink-200 bg-ink-50 px-5 py-4 sm:flex-row sm:justify-end sm:px-6">
        <button type="button" onClick={onClose} disabled={menghapus}
          className="rounded-xl border border-ink-300 bg-white px-4 py-2.5 text-sm font-semibold hover:bg-ink-100 disabled:opacity-50 cursor-pointer">
          Batal
        </button>
        <button type="button" onClick={hapus} disabled={menghapus}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-maroon-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-maroon-800 disabled:opacity-60 disabled:cursor-wait cursor-pointer">
          {menghapus ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
          {menghapus ? 'Menghapus...' : 'Ya, hapus jadwal'}
        </button>
      </div>
    </dialog>
  );
}
