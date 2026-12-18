// Label status tindakan: Terjadwal / Berlangsung / Selesai / Dibatalkan.
//
// Pembedaan warna mengikuti maknanya, bukan sekadar variasi:
//   gold  = menunggu dikerjakan      green = sedang berlangsung
//   ink   = sudah selesai (arsip)    maroon dicoret = dibatalkan
//
// Catatan: "Dibatalkan" memakai maroon LEMBUT + teks dicoret, sedangkan
// penanda Cito memakai maroon PEKAT berisi penuh — supaya keduanya tidak
// tertukar saat dibaca sekilas di tabel jadwal.
import { CheckCircle2, Clock, PlayCircle, XCircle } from 'lucide-react';

const GAYA = {
  Terjadwal: {
    kelas: 'bg-gold-50 text-gold-800 border-gold-200',
    ikon: Clock,
    coret: false,
  },
  Berlangsung: {
    kelas: 'bg-green-50 text-green-800 border-green-200',
    ikon: PlayCircle,
    coret: false,
    denyut: true,
  },
  Selesai: {
    kelas: 'bg-ink-100 text-ink-700 border-ink-300',
    ikon: CheckCircle2,
    coret: false,
  },
  Dibatalkan: {
    kelas: 'bg-maroon-50 text-maroon-700 border-maroon-200',
    ikon: XCircle,
    coret: true,
  },
};

export default function StatusBadge({ status }) {
  const gaya = GAYA[status] || GAYA.Terjadwal;
  const Ikon = gaya.ikon;

  return (
    <span
      className={`inline-flex items-center gap-1.5 pl-2 pr-3 py-1 rounded-full
        text-sm font-semibold border whitespace-nowrap ${gaya.kelas}`}
    >
      <span className="relative grid place-items-center w-4 h-4 shrink-0">
        {gaya.denyut && (
          <span className="absolute inset-0 rounded-full bg-green-400/50 animate-ping" />
        )}
        <Ikon className="relative w-4 h-4" />
      </span>
      <span className={gaya.coret ? 'line-through decoration-maroon-400' : undefined}>
        {status}
      </span>
    </span>
  );
}
