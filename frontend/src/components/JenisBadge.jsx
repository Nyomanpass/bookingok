// Label jenis operasi: Elektif atau Cito (AB-14).
//
// Cito adalah kasus darurat — sengaja dibuat maroon pekat berisi penuh agar
// langsung menarik mata di antara deretan jadwal elektif.
import { AlertTriangle } from 'lucide-react';

export default function JenisBadge({ jenis }) {
  if (jenis === 'Cito') {
    return (
      <span
        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-extrabold
          uppercase tracking-[0.08em] bg-maroon-700 text-white shadow-card whitespace-nowrap"
      >
        <AlertTriangle className="w-3.5 h-3.5" />
        Cito
      </span>
    );
  }

  return (
    <span
      className="inline-flex items-center px-2.5 py-1 rounded-lg text-xs font-bold
        uppercase tracking-[0.08em] bg-ink-100 text-ink-600 border border-ink-200 whitespace-nowrap"
    >
      Elektif
    </span>
  );
}
