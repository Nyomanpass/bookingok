// Label jenis operasi: Elektif atau Cito (AB-14).
import { AlertTriangle } from 'lucide-react';

export default function JenisBadge({ jenis }) {
  if (jenis === 'Cito') {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-bold uppercase tracking-wider bg-rose-600 text-white shadow-xs">
        <AlertTriangle className="w-3 h-3" />
        CITO
      </span>
    );
  }
  return (
    <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold uppercase tracking-wider bg-slate-100 text-slate-600 border border-slate-200">
      Elektif
    </span>
  );
}
