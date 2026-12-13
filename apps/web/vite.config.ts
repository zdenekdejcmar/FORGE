import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createLogger, defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const instagramTlsDir = process.env.FORGE_INSTAGRAM_TLS_DIR;
const localApi = 'http://127.0.0.1:3001';
const localLogger = instagramTlsDir ? createLogger() : undefined;
if (localLogger) {
  const error = localLogger.error.bind(localLogger);
  localLogger.error = (message, options) => {
    // Vite includes the raw request URL in proxy errors, including the OAuth code.
    if (message.includes('http proxy error:')) error('The local FORGE API proxy request failed.');
    else error(message, options);
  };
}

export default defineConfig({
  plugins: [react()],
  customLogger: localLogger,
  server: instagramTlsDir ? {
    host: '127.0.0.1',
    port: 5174,
    strictPort: true,
    https: {
      key: readFileSync(join(instagramTlsDir, 'localhost-key.pem')),
      cert: readFileSync(join(instagramTlsDir, 'localhost-cert.pem')),
    },
    proxy: {
      '^/api(?:/|$)': { target: localApi, rewrite: path => path.replace(/^\/api/, '') },
      '^/connected-realms/instagram/callback(?:\\?|$)': { target: localApi },
    },
  } : {
    port: Number(process.env.FORGE_WEB_PORT ?? 5173),
    strictPort: true,
  },
  test: {
    environment: 'jsdom',
    globals: true,
  },
});
