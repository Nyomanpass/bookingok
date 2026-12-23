// ============================================================================
// Lapisan akses data SIM-OK.
//
// Seluruh data aplikasi berasal dari backend PostgreSQL lewat /api/*.
// TIDAK ADA lagi penyimpanan di localStorage dan TIDAK ADA fallback diam-diam:
// bila server tidak bisa dihubungi, pemanggil akan menerima galat yang jelas,
// bukan "berhasil" palsu (menutup T-04 pada PRD).
// ============================================================================

export class ApiError extends Error {
  constructor(status, message) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }

  // true bila penyebabnya jaringan/server mati, bukan penolakan dari aplikasi.
  get offline() {
    return this.status === 0;
  }
}

const PESAN_OFFLINE =
  'Tidak dapat terhubung ke server SIM-OK. Periksa koneksi jaringan, ' +
  'lalu muat ulang halaman.';

async function apiRequest(path, options = {}) {
  let res;
  try {
    res = await fetch(path, {
      credentials: 'include',
      headers:
        options.body !== undefined ? { 'Content-Type': 'application/json' } : undefined,
      ...options,
    });
  } catch {
    throw new ApiError(0, PESAN_OFFLINE);
  }

  // 204 / badan kosong
  if (res.status === 204) return null;

  const contentType = res.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
    // Backend selalu membalas JSON (lihat error handler di server/index.js).
    // Bila sampai di sini, yang menjawab bukan backend SIM-OK — misalnya proxy
    // atau halaman galat server web.
    // Kasus paling sering: proxy Vite hidup tetapi backend di baliknya mati,
    // sehingga yang kembali adalah halaman galat proxy, bukan JSON.
    if (res.status >= 500) {
      throw new ApiError(
        res.status,
        'Backend SIM-OK tidak merespons. Pastikan servernya berjalan ' +
          '(jalankan "npm run dev" di folder proyek), lalu coba lagi.'
      );
    }

    throw new ApiError(
      res.status,
      `Server membalas dengan format tak terduga (HTTP ${res.status}). ` +
        `Pastikan backend SIM-OK berjalan.`
    );
  }

  const data = await res.json();

  if (!res.ok) {
    throw new ApiError(res.status, data?.error || `Terjadi kesalahan server (HTTP ${res.status}).`);
  }

  return data;
}

const kirim = (metode) => (path, body) =>
  apiRequest(path, {
    method: metode,
    body: body === undefined ? undefined : JSON.stringify(body),
  });

const post = kirim('POST');
const put = kirim('PUT');
const patch = kirim('PATCH');
const hapus = kirim('DELETE');

// --- Autentikasi ------------------------------------------------------------
export const api = {
  login: (email, password) => post('/api/login', { email, password }),
  logout: () => post('/api/logout'),

  // Mengembalikan { user } — user null bila belum login (bukan galat).
  session: () => apiRequest('/api/session'),
  gantiPasswordSaya: (passwordBaru, konfirmasi) =>
    post('/api/akun/password', { passwordBaru, konfirmasi }),

  // --- Data referensi (kamar, unit, spesialisasi, penjamin, slot jam) ------
  referensi: () => apiRequest('/api/referensi'),
  master: (jenis) => apiRequest(`/api/master/${encodeURIComponent(jenis)}`),
  buatMaster: (jenis, data) => post(`/api/master/${encodeURIComponent(jenis)}`, data),
  ubahMaster: (jenis, id, data) => put(`/api/master/${encodeURIComponent(jenis)}/${encodeURIComponent(id)}`, data),
  toggleMaster: (jenis, id) => patch(`/api/master/${encodeURIComponent(jenis)}/${encodeURIComponent(id)}/toggle`),
  hapusMaster: (jenis, id) => hapus(`/api/master/${encodeURIComponent(jenis)}/${encodeURIComponent(id)}`),

  // --- Booking ------------------------------------------------------------
  bookings: (filter) => {
    const qs = filter ? `?${new URLSearchParams(filter)}` : '';
    return apiRequest(`/api/bookings${qs}`);
  },
  buatBooking: (booking) => post('/api/bookings', booking),
  ubahBooking: (id, booking) => put(`/api/bookings/${encodeURIComponent(id)}`, booking),
  ubahStatusBooking: (id, status, alasan) =>
    patch(`/api/bookings/${encodeURIComponent(id)}/status`, { status, alasan }),
  pindahJadwalBooking: (id, jadwal) =>
    patch(`/api/bookings/${encodeURIComponent(id)}/jadwal`, jadwal),
  hapusBooking: (id) => hapus(`/api/bookings/${encodeURIComponent(id)}`),

  // --- Display Acara OK (layar TV, wajib login) ---------------------------
  dataDisplay: (kode, tanggal) => {
    const qs = tanggal ? `?${new URLSearchParams({ tanggal })}` : '';
    return apiRequest(`/api/display/data/${encodeURIComponent(kode)}${qs}`);
  },

  // --- Akun unit (Admin) --------------------------------------------------
  users: () => apiRequest('/api/users'),
  buatUser: (user) => post('/api/users', user),
  ubahUser: (id, data) => put(`/api/users/${id}`, data),
  resetPasswordUser: (id, password) => post(`/api/users/${id}/reset-password`, { password }),
  toggleUser: (id) => patch(`/api/users/${id}/toggle`),
  hapusUser: (id) => hapus(`/api/users/${id}`),

  // --- Master DPJP --------------------------------------------------------
  dpjp: () => apiRequest('/api/dpjp'),
  buatDpjp: (data) => post('/api/dpjp', data),
  ubahDpjp: (id, data) => put(`/api/dpjp/${id}`, data),
  toggleDpjp: (id) => patch(`/api/dpjp/${id}/toggle`),
  hapusDpjp: (id) => hapus(`/api/dpjp/${id}`),
};

// Mengubah galat apa pun menjadi kalimat yang layak ditampilkan ke petugas.
export function pesanGalat(err) {
  if (err instanceof ApiError) return err.message;
  return err?.message || 'Terjadi kesalahan yang tidak diketahui.';
}
