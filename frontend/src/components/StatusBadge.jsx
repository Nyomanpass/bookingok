// Label status tindakan: Terjadwal / Berlangsung / Selesai / Dibatalkan.
import {
  Clock,
  CheckCircle2,
  XCircle,
  PlayCircle,
} from 'lucide-react';

export default function StatusBadge({ status }) {
  const styles = {
    Terjadwal: {
      bg: 'bg-sky-50 text-sky-700 border-sky-200',
      dot: 'bg-sky-500',
      icon: Clock,
    },
    Berlangsung: {
      bg: 'bg-emerald-50 text-emerald-700 border-emerald-200',
      dot: 'bg-emerald-500 animate-ping',
      icon: PlayCircle,
    },
    Selesai: {
      bg: 'bg-slate-100 text-slate-700 border-slate-200',
      dot: 'bg-slate-500',
      icon: CheckCircle2,
    },
    Dibatalkan: {
      bg: 'bg-rose-50 text-rose-700 border-rose-200',
      dot: 'bg-rose-500',
      icon: XCircle,
    },
  };

  const current = styles[status] || styles.Terjadwal;

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border ${current.bg}`}
    >
      <span className={`w-1.5 h-1.5 rounded-full ${current.dot}`} />
      {status}
    </span>
  );
}
