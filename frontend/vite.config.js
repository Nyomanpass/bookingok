import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv } from 'vite';

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  // PORT backend dibaca dari backend/.env supaya kedua sisi tidak bisa
  // berbeda pendapat soal nomor port.
  // fileURLToPath (bukan .pathname) agar jalurnya benar juga di Windows;
  // .pathname menghasilkan "/C:/..." yang terbaca sebagai "C:\C:\...".
  const env = loadEnv(mode, fileURLToPath(new URL('../backend', import.meta.url)), '');
  const portBackend = env.PORT || '3001';

  return {
    plugins: [react()],

    server: {
      port: 5173,
      // Semua permintaan /api/* diteruskan ke backend Express. Dengan begitu
      // frontend dan API tampak berada di satu origin, sehingga cookie sesi
      // httpOnly (SameSite=Strict) ikut terkirim seperti di produksi.
      proxy: {
        '/api': {
          target: `http://localhost:${portBackend}`,
          changeOrigin: true,
        },
      },
    },

    build: {
      outDir: 'dist',
      // Backend menyajikan folder ini apa adanya saat NODE_ENV=production.
      emptyOutDir: true,
    },
  };
});
