import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv } from 'vite';

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  // PORT backend dibaca dari backend/.env supaya kedua sisi tidak bisa
  // berbeda pendapat soal nomor port.
  // fileURLToPath (bukan .pathname) agar jalurnya benar juga di Windows;
  // .pathname menghasilkan "/C:/..." yang terbaca sebagai "C:\C:\...".
  const nodeEnvSebelum = process.env.VITE_USER_NODE_ENV;
  const env = loadEnv(mode, fileURLToPath(new URL('../backend', import.meta.url)), '');
  // loadEnv ikut menyerap NODE_ENV milik backend/.env (mis. "development")
  // sehingga `vite build` menghasilkan bundel mode development. Frontend
  // hanya butuh PORT dari berkas itu, jadi NODE_ENV-nya dibuang lagi.
  if (nodeEnvSebelum === undefined) delete process.env.VITE_USER_NODE_ENV;
  const portBackend = env.PORT || '3001';

  // Penanda versi build. Setiap `npm run build` (setiap redeploy) menghasilkan
  // nilai baru. Nilai ini ditanam ke dalam kode frontend DAN ditulis ke
  // dist/version.json, sehingga tab yang masih memakai kode lama bisa tahu
  // bahwa server sudah menyajikan versi yang lebih baru.
  const buildId = process.env.BUILD_ID || new Date().toISOString();

  return {
    plugins: [
      react(),
      {
        name: 'sim-ok-version-json',
        apply: 'build',
        generateBundle() {
          this.emitFile({
            type: 'asset',
            fileName: 'version.json',
            source: JSON.stringify({ buildId }),
          });
        },
      },
    ],

    define: {
      __BUILD_ID__: JSON.stringify(buildId),
    },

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
