import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, '..', ''); // shared .env at the project root
  return {
    envDir: '..',
    plugins: [react()],
    server: {
      // In development, /api/xyz is forwarded to the server's /xyz (no CORS trouble).
      proxy: { '/api': { target: env.VITE_PROXY_TARGET || 'http://localhost:4000', rewrite: (p) => p.replace(/^\/api/, '') } },
    },
  };
});
