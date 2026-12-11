import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    port: Number(process.env.FORGE_WEB_PORT ?? 5173),
    strictPort: true,
  },
  test: {
    environment: 'jsdom',
    globals: true,
  },
});
