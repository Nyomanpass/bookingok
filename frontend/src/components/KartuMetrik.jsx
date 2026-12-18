// ============================================================================
// Kartu metrik: label di atas, angka besar, keterangan singkat di bawah.
//
// Dipakai bersama oleh dashboard harian dan halaman rekap agar angka ringkasan
// tampil seragam di mana pun muncul.
//
// `rapat` dipakai bila kartunya berjejer lima dalam satu baris — angkanya
// diturunkan satu tingkat supaya tidak berdesakan pada layar sempit.
// ============================================================================

const WARNA = {
  maroon: { kotak: 'bg-maroon-50 text-maroon-700', angka: 'text-ink-900' },
  green: { kotak: 'bg-green-50 text-green-700', angka: 'text-green-700' },
  gold: { kotak: 'bg-gold-50 text-gold-700', angka: 'text-ink-900' },
  ink: { kotak: 'bg-ink-100 text-ink-700', angka: 'text-ink-900' },
};

export default function KartuMetrik({
  label,
  nilai,
  keterangan,
  ikon: Ikon,
  warna = 'ink',
  rapat = false,
}) {
  const gaya = WARNA[warna] || WARNA.ink;

  return (
    <div className={`kartu ${rapat ? 'p-5' : 'p-6'}`}>
      <div className="flex items-start justify-between gap-3">
        <p className="text-sm font-semibold text-ink-500 leading-snug">{label}</p>
        <div className={`p-2.5 rounded-xl shrink-0 ${gaya.kotak}`}>
          <Ikon className="w-5 h-5" />
        </div>
      </div>

      <p
        className={`angka font-extrabold ${gaya.angka} ${
          rapat ? 'mt-4 text-3xl' : 'mt-5 text-4xl'
        }`}
      >
        {nilai}
      </p>

      {keterangan && <p className="mt-2 text-sm text-ink-400">{keterangan}</p>}
    </div>
  );
}
