// ============================================================================
// Menggeser tabel lebar ke samping dengan cara menyeretnya memakai tetikus.
//
// Matriks kalender slot lebih lebar daripada layar. Wadahnya memang sudah
// bisa digulir, tetapi di macOS batang gulir mendatar tersembunyi sampai
// disentuh, sehingga tabelnya terlihat seperti terpotong begitu saja dan
// petugas tidak tahu masih ada kolom di sebelah kanan.
//
// Hook ini menambahkan:
//   - seret untuk menggeser (khusus tetikus; sentuhan tetap memakai gulir
//     bawaan peramban yang sudah punya momentum)
//   - penanda apakah masih ada isi di kiri / kanan, untuk bayangan tepi
//   - pembatalan klik yang tidak disengaja setelah menyeret, supaya tidak
//     membuka detail jadwal padahal pengguna hanya ingin menggeser
// ============================================================================

import { useCallback, useEffect, useRef, useState } from 'react';

// Jarak seret minimum sebelum gerakan dianggap "menggeser", bukan "mengklik".
const AMBANG_GESER = 4;

export function useGeserMendatar() {
  const ref = useRef(null);
  const [menggeser, setMenggeser] = useState(false);
  const [adaKiri, setAdaKiri] = useState(false);
  const [adaKanan, setAdaKanan] = useState(false);
  // Ukuran gulir dipantau supaya batang geser buatan sendiri bisa
  // menggambarkan posisi & porsi isi yang sedang terlihat.
  const [ukuran, setUkuran] = useState({ posisi: 0, tampak: 0, isi: 0 });

  const seret = useRef({ aktif: false, mulaiX: 0, mulaiScroll: 0, bergerak: false });

  const periksaTepi = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    const sisaKanan = el.scrollWidth - el.clientWidth - el.scrollLeft;
    setAdaKiri(el.scrollLeft > 1);
    setAdaKanan(sisaKanan > 1);
    setUkuran({ posisi: el.scrollLeft, tampak: el.clientWidth, isi: el.scrollWidth });
  }, []);

  // Pantau posisi gulir & perubahan ukuran wadah
  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;

    periksaTepi();
    el.addEventListener('scroll', periksaTepi, { passive: true });

    const pengamat = new ResizeObserver(periksaTepi);
    pengamat.observe(el);

    return () => {
      el.removeEventListener('scroll', periksaTepi);
      pengamat.disconnect();
    };
  }, [periksaTepi]);

  // Gerakan & pelepasan dipantau di tingkat jendela supaya geseran tidak
  // terputus ketika kursor keluar dari area tabel.
  useEffect(() => {
    if (!menggeser) return undefined;

    const saatGerak = (e) => {
      const el = ref.current;
      if (!el || !seret.current.aktif) return;
      const dx = e.clientX - seret.current.mulaiX;
      if (Math.abs(dx) > AMBANG_GESER) seret.current.bergerak = true;
      // Koordinat pointer memakai ukuran visual, scrollLeft memakai ukuran layout.
      const skala = el.offsetWidth > 0 ? el.getBoundingClientRect().width / el.offsetWidth : 1;
      el.scrollLeft = seret.current.mulaiScroll - dx / (skala || 1);
    };

    const saatLepas = () => {
      seret.current.aktif = false;
      setMenggeser(false);
    };

    window.addEventListener('pointermove', saatGerak);
    window.addEventListener('pointerup', saatLepas);
    window.addEventListener('pointercancel', saatLepas);
    return () => {
      window.removeEventListener('pointermove', saatGerak);
      window.removeEventListener('pointerup', saatLepas);
      window.removeEventListener('pointercancel', saatLepas);
    };
  }, [menggeser]);

  const onPointerDown = useCallback((e) => {
    // Sentuhan & pena dibiarkan memakai gulir bawaan peramban.
    if (e.pointerType !== 'mouse' || e.button !== 0) return;
    const el = ref.current;
    if (!el) return;
    seret.current = {
      aktif: true,
      mulaiX: e.clientX,
      mulaiScroll: el.scrollLeft,
      bergerak: false,
    };
    setMenggeser(true);
  }, []);

  // Dipasang pada fase tangkap supaya sempat menahan klik sebelum tombol slot
  // di dalam tabel menerimanya.
  const onClickCapture = useCallback((e) => {
    if (!seret.current.bergerak) return;
    e.preventDefault();
    e.stopPropagation();
    seret.current.bergerak = false;
  }, []);

  // Memindahkan posisi gulir ke nilai tertentu (dipakai batang geser).
  const geserKe = useCallback((px) => {
    const el = ref.current;
    if (!el) return;
    const maks = el.scrollWidth - el.clientWidth;
    el.scrollLeft = Math.max(0, Math.min(maks, px));
  }, []);

  // Menggeser relatif terhadap posisi sekarang (dipakai tombol panah).
  const geserSejauh = useCallback((px) => {
    const el = ref.current;
    if (!el) return;
    el.scrollBy({ left: px, behavior: 'smooth' });
  }, []);

  return {
    ref,
    menggeser,
    adaKiri,
    adaKanan,
    ukuran,
    geserKe,
    geserSejauh,
    // Disebar langsung ke elemen wadah: <div {...sifatWadah}>
    sifatWadah: { ref, onPointerDown, onClickCapture },
  };
}
