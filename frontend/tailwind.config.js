/** @type {import('tailwindcss').Config} */

// ============================================================================
// Sistem desain SIM-OK — diturunkan dari logo BROS Hospital.
//
// Logo memakai tiga warna: hijau daun, emas, dan tipografi hijau tua. Palet di
// bawah menambahkan maroon sebagai warna utama tindakan (tombol, menu aktif,
// penanda Cito) sesuai arahan, dengan hijau & emas sebagai pendamping.
//
//   maroon  — warna utama: tombol, menu aktif, penanda darurat (Cito)
//   green   — keadaan positif: operasi berlangsung, selesai, kapasitas sehat
//   gold    — keadaan menunggu: terjadwal, peringatan ringan, aksen logo
//   blue    — warna pendukung di luar logo, khusus pembeda kamar operasi
//   plum    — idem; dipakai OK 3 agar maroon tetap bermakna "tindakan & Cito"
//   ink     — netral hangat kehijauan untuk teks, garis, dan sidebar gelap
// ============================================================================

export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        maroon: {
          50: '#FDF3F4',
          100: '#FAE4E7',
          200: '#F3C9CF',
          300: '#E79DA8',
          400: '#D66A7C',
          500: '#B83A50',
          600: '#9A2438',
          700: '#7E1F2E',
          800: '#5F1623',
          900: '#45101A',
          950: '#2A0A10',
        },
        green: {
          50: '#F0F7F3',
          100: '#DCEDE3',
          200: '#BADBC9',
          300: '#8DC2A6',
          400: '#5BA47F',
          500: '#3A8761',
          600: '#2A6E4E',
          700: '#235840',
          800: '#1D4634',
          900: '#163428',
          950: '#0C1F18',
        },
        gold: {
          50: '#FDF9EC',
          100: '#F9F0CF',
          200: '#F2DF9F',
          300: '#E8C96A',
          400: '#DCB443',
          500: '#C9A227',
          600: '#AC8420',
          700: '#87631C',
          800: '#6D4F1E',
          900: '#5C431D',
          950: '#352410',
        },
        blue: {
          50: '#EFF5FD',
          100: '#D8E7FA',
          200: '#B2CDF3',
          300: '#80ACE8',
          400: '#4C88D6',
          500: '#2A6BBE',
          600: '#1D5FA8',
          700: '#1A4C86',
          800: '#17406E',
          900: '#163552',
          950: '#0D2036',
        },
        plum: {
          50: '#F9F4FB',
          100: '#F2E6F6',
          200: '#E3CBEB',
          300: '#CCA5D9',
          400: '#AE76C1',
          500: '#9253A6',
          600: '#7A3F8C',
          700: '#663475',
          800: '#532D5B',
          900: '#45264B',
          950: '#2B1730',
        },
        ink: {
          50: '#F7F8F7',
          100: '#EEF1F0',
          200: '#DCE1DF',
          300: '#BBC3C0',
          400: '#8E9995',
          500: '#6B7773',
          600: '#525D5A',
          700: '#424B49',
          800: '#2A3331',
          900: '#1A211F',
          950: '#101715',
        },
      },

      fontFamily: {
        sans: [
          'Inter',
          '-apple-system',
          'BlinkMacSystemFont',
          'SF Pro Text',
          'Segoe UI',
          'Roboto',
          'Helvetica Neue',
          'Arial',
          'sans-serif',
        ],
      },

      // Skala dinaikkan supaya tidak ada lagi teks mungil yang sulit dibaca
      // petugas di layar komputer ruang operasi. Ukuran terkecil 13px.
      fontSize: {
        xs: ['0.8125rem', { lineHeight: '1.15rem' }], //  13px (dulu 12)
        sm: ['0.9375rem', { lineHeight: '1.4rem' }], //   15px (dulu 14)
        base: ['1rem', { lineHeight: '1.55rem' }], //     16px
        lg: ['1.125rem', { lineHeight: '1.7rem' }], //    18px
        xl: ['1.3125rem', { lineHeight: '1.85rem' }], //  21px
        '2xl': ['1.625rem', { lineHeight: '2.1rem' }], // 26px
        '3xl': ['2rem', { lineHeight: '2.4rem' }], //     32px
        '4xl': ['2.5rem', { lineHeight: '2.85rem' }], //  40px
        '5xl': ['3.125rem', { lineHeight: '1.1' }], //    50px
      },

      borderRadius: {
        xl: '0.875rem',
        '2xl': '1.125rem',
        '3xl': '1.5rem',
      },

      boxShadow: {
        card: '0 1px 2px rgba(16, 23, 21, 0.04), 0 1px 3px rgba(16, 23, 21, 0.06)',
        lift: '0 4px 12px rgba(16, 23, 21, 0.07), 0 2px 4px rgba(16, 23, 21, 0.04)',
        modal: '0 24px 48px -12px rgba(16, 23, 21, 0.28)',
      },
    },
  },
  plugins: [],
};
