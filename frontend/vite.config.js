import { defineConfig, loadEnv } from 'vite';
import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import basicSsl from '@vitejs/plugin-basic-ssl';

export default defineConfig(({ mode, command }) => {
  const settings = loadEnv(mode, fileURLToPath(new URL('.', import.meta.url)), '');
  const localHttps = command === 'serve' && settings.DEV_HTTPS === 'true';
  return {
    plugins: [react(), ...(localHttps ? [basicSsl()] : [])],
    server: {
      port: 5173,
      strictPort: true,
      // The browser talks to one HTTPS origin; Vite forwards API calls locally.
      // This keeps session cookies working without a second HTTPS server.
      proxy: { '/api': { target: 'http://127.0.0.1:5000', changeOrigin: false } },
    },
    preview: { port: 4173, strictPort: true },
  };
});
