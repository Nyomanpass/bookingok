// ============================================================================
// Acara OK — konfigurasi layar display (TV) jadwal operasi.
//
// Warna status SENGAJA tidak memakai palet maroon aplikasi, melainkan warna
// papan informasi OK yang sudah dikenal petugas:
//   biru  = Menunggu Operasi   (status Terjadwal)
//   merah = Sedang Operasi     (status Berlangsung)
//   hijau = Selesai Operasi    (status Selesai)
// Booking berstatus Dibatalkan tidak ditampilkan di layar display.
//
// Kelas ditulis utuh (bukan dirangkai) agar ikut ter-compile oleh Tailwind.
// ============================================================================

export const WARNA_ACARA = {
  merahHeader: 'bg-[#dd4b39]',
  navy: 'bg-[#001f3f]',
};

//   baris  = warna penuh (lencana, keterangan warna, denah)
//   lembut = warna latar baris tabel display (versi muda dari warna yang sama)
export const STATUS_ACARA = {
  Terjadwal: {
    label: 'Menunggu Operasi',
    baris: 'bg-[#0073b7]',
    titik: 'bg-[#0073b7]',
    lembut: 'bg-white', // polos, tanpa belang zebra agar tidak memusingkan
  },
  Berlangsung: {
    label: 'Sedang Operasi',
    baris: 'bg-[#dd4b39]',
    titik: 'bg-[#dd4b39]',
    lembut: 'bg-[#fde3e1]',
  },
  Selesai: {
    label: 'Selesai Operasi',
    baris: 'bg-[#00a65a]',
    titik: 'bg-[#00a65a]',
    lembut: 'bg-[#dff5e8]',
  },
};


export const URUTAN_STATUS_ACARA = ['Terjadwal', 'Berlangsung', 'Selesai'];

// Layar display umum (tidak terikat satu kamar).
//   lingkup  'hari'    = hanya tanggal terpilih
//            'pekan'   = tanggal terpilih + 6 hari berikutnya
//   ringkas  true      = tanpa nama & data klinis pasien (layar dilihat umum)
//   filterTanggal true = ada pilihan tanggal di atas tabel (default: hari ini)
export const DISPLAY_UMUM = [
  {
    kode: 'ruang-dokter',
    nama: 'Display Ruang Dokter',
    keterangan: 'Seluruh kamar operasi hari ini, lengkap dengan data klinis.',
    lingkup: 'hari',
    ringkas: false,
  },
  {
    kode: 'ruang-tunggu',
    nama: 'Display Ruang Tunggu',
    keterangan: 'Untuk keluarga pasien: jadwal, tindakan, operator & ruang OK — tanpa nama & data klinis pasien.',
    lingkup: 'hari',
    ringkas: true,
  },
  {
    kode: 'info-pasien',
    nama: 'Informasi Pasien Operasi',
    keterangan: 'Jadwal operasi seluruh kamar per tanggal (bisa difilter) — tanpa nama & data klinis pasien.',
    lingkup: 'hari',
    ringkas: true,
    filterTanggal: true,
  },
];

// Alamat halaman display (wajib login; bila belum, tampil halaman login).
// Dibuka di tab baru sehingga bisa dipasang layar penuh (F11) di TV ruangan.
export function urlDisplay(kode) {
  const url = new URL(window.location.href);
  url.search = `?${new URLSearchParams({ display: kode })}`;
  url.hash = '';
  return url.toString();
}

export function bacaKodeDisplay() {
  return new URLSearchParams(window.location.search).get('display');
}

// Memilih pasien yang disorot untuk satu kamar pada satu hari.
//   - Bila ada yang "Berlangsung": ambil yang PALING AKHIR diubah menjadi
//     Berlangsung (statusSejak terbaru). Sisanya dikembalikan di `lainSedang`
//     sebagai tanda petugas lupa menandai pasien sebelumnya "Selesai".
//   - Bila tidak ada: pasien "Terjadwal" berikutnya (jam paling awal).
//   - Bila semua selesai / kosong: pasien null.
export function pilihPasienKamar(daftar) {
  const sedang = daftar
    .filter((s) => s.status === 'Berlangsung')
    .sort(
      (a, b) =>
        (b.statusSejak || '').localeCompare(a.statusSejak || '') || b.jamMulai.localeCompare(a.jamMulai)
    );
  if (sedang.length) return { pasien: sedang[0], kondisi: 'Berlangsung', lainSedang: sedang.slice(1) };

  const berikut = daftar
    .filter((s) => s.status === 'Terjadwal')
    .sort((a, b) => a.jamMulai.localeCompare(b.jamMulai))[0];
  if (berikut) return { pasien: berikut, kondisi: 'Terjadwal', lainSedang: [] };

  return { pasien: null, kondisi: daftar.length ? 'Selesai' : null, lainSedang: [] };
}
