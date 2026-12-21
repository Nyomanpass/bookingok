// ============================================================================
// Batang geser mendatar buatan sendiri untuk tabel yang lebih lebar dari layar.
//
// Batang gulir bawaan berperilaku berbeda-beda: di macOS ia tersembunyi sampai
// disentuh, sedangkan di Windows tampilannya bergantung pengaturan sistem dan
// peramban. Untuk papan jadwal yang dipakai banyak komputer berbeda di rumah
// sakit, cara menggesernya harus sama di mana pun — maka batangnya digambar
// sendiri dan selalu tampak.
//
// Batang bawaan disembunyikan lewat kelas .geser-mendatar di index.css.
// ============================================================================

import { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

const LEBAR_PEGANGAN_MIN = 48; // piksel — tetap bisa diraih walau isinya panjang

export default function BilahGeser({ ukuran, geserKe, geserSejauh, adaKiri, adaKanan, controlsId = 'matriks-slot' }) {
  const jalurRef = useRef(null);
  const [menyeret, setMenyeret] = useState(false);
  const seret = useRef({ mulaiX: 0, mulaiPosisi: 0, lebarJalur: 0, lebarPegangan: 0 });

  const { posisi, tampak, isi } = ukuran;
  const maksGulir = Math.max(0, isi - tampak);

  // Tidak ada yang tersembunyi -> batang tidak perlu ditampilkan.
  const perluBatang = maksGulir > 1 && tampak > 0;

  const rasioTampak = isi > 0 ? Math.min(1, tampak / isi) : 1;
  const persenPegangan = rasioTampak * 100;
  const persenPosisi = maksGulir > 0 ? (posisi / maksGulir) * 100 : 0;

  const pindahkanDariX = useCallback(
    (clientX) => {
      const jalur = jalurRef.current;
      if (!jalur) return;
      const kotak = jalur.getBoundingClientRect();
      const skala = jalur.offsetWidth > 0 ? kotak.width / jalur.offsetWidth : 1;
      const lebarPegangan = Math.max(LEBAR_PEGANGAN_MIN * skala, kotak.width * rasioTampak);
      const ruangGerak = Math.max(1, kotak.width - lebarPegangan);
      // Titik yang ditekan dianggap sebagai tengah pegangan.
      const kiriPegangan = clientX - kotak.left - lebarPegangan / 2;
      geserKe((Math.max(0, Math.min(ruangGerak, kiriPegangan)) / ruangGerak) * maksGulir);
    },
    [geserKe, maksGulir, rasioTampak]
  );

  // Seret pegangan — dipantau di tingkat jendela agar tidak terputus saat
  // kursor keluar dari area batang.
  useEffect(() => {
    if (!menyeret) return undefined;

    const saatGerak = (e) => {
      const { mulaiX, mulaiPosisi, lebarJalur, lebarPegangan } = seret.current;
      const ruangGerak = Math.max(1, lebarJalur - lebarPegangan);
      const dx = e.clientX - mulaiX;
      geserKe(mulaiPosisi + (dx / ruangGerak) * maksGulir);
    };
    const saatLepas = () => setMenyeret(false);

    window.addEventListener('pointermove', saatGerak);
    window.addEventListener('pointerup', saatLepas);
    window.addEventListener('pointercancel', saatLepas);
    return () => {
      window.removeEventListener('pointermove', saatGerak);
      window.removeEventListener('pointerup', saatLepas);
      window.removeEventListener('pointercancel', saatLepas);
    };
  }, [menyeret, geserKe, maksGulir]);

  if (!perluBatang) return null;

  const mulaiSeretPegangan = (e) => {
    e.stopPropagation();
    const jalur = jalurRef.current;
    if (!jalur) return;
    const kotak = jalur.getBoundingClientRect();
    const skala = jalur.offsetWidth > 0 ? kotak.width / jalur.offsetWidth : 1;
    seret.current = {
      mulaiX: e.clientX,
      mulaiPosisi: posisi,
      lebarJalur: kotak.width,
      lebarPegangan: Math.max(LEBAR_PEGANGAN_MIN * skala, kotak.width * rasioTampak),
    };
    setMenyeret(true);
  };

  const kelasTombol =
    'shrink-0 p-2 rounded-lg border border-ink-200 bg-white text-ink-600 ' +
    'hover:bg-ink-100 hover:text-ink-900 disabled:opacity-35 ' +
    'disabled:cursor-not-allowed cursor-pointer transition-colors';

  return (
    <div
      className="print:hidden sticky bottom-0 z-30 flex items-center gap-3 px-4 py-3
        rounded-b-2xl border-t border-ink-200 bg-ink-50/95 backdrop-blur
        supports-[backdrop-filter]:bg-ink-50/80"
    >
      <button
        type="button"
        onClick={() => geserSejauh(-tampak * 0.8)}
        disabled={!adaKiri}
        title="Geser ke kiri"
        aria-label="Geser ke kiri"
        className={kelasTombol}
      >
        <ChevronLeft className="w-4 h-4" />
      </button>

      {/* Jalur — diklik untuk melompat ke bagian itu */}
      <div
        ref={jalurRef}
        onPointerDown={(e) => pindahkanDariX(e.clientX)}
        className="relative flex-1 h-3 rounded-full bg-ink-200 cursor-pointer"
        role="scrollbar"
        aria-controls={controlsId}
        aria-label="Geser tabel mendatar"
        tabIndex={0}
        onKeyDown={(e) => {
          const langkah = { ArrowLeft: -80, ArrowRight: 80, PageUp: -tampak, PageDown: tampak };
          if (e.key in langkah) { e.preventDefault(); geserKe(posisi + langkah[e.key]); }
          if (e.key === 'Home') { e.preventDefault(); geserKe(0); }
          if (e.key === 'End') { e.preventDefault(); geserKe(maksGulir); }
        }}
        aria-orientation="horizontal"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(persenPosisi)}
      >
        <div
          onPointerDown={mulaiSeretPegangan}
          style={{
            width: `max(${LEBAR_PEGANGAN_MIN}px, ${persenPegangan}%)`,
            left: `calc((100% - max(${LEBAR_PEGANGAN_MIN}px, ${persenPegangan}%)) * ${persenPosisi / 100})`,
          }}
          className={`absolute top-0 h-3 rounded-full transition-colors ${
            menyeret ? 'bg-ink-600 cursor-grabbing' : 'bg-ink-400 hover:bg-ink-500 cursor-grab'
          }`}
        />
      </div>

      <button
        type="button"
        onClick={() => geserSejauh(tampak * 0.8)}
        disabled={!adaKanan}
        title="Geser ke kanan"
        aria-label="Geser ke kanan"
        className={kelasTombol}
      >
        <ChevronRight className="w-4 h-4" />
      </button>

      <span className="shrink-0 text-sm text-ink-500 tabular-nums w-14 text-right">
        {Math.round(((posisi + tampak) / Math.max(1, isi)) * 100)}%
      </span>
    </div>
  );
}
