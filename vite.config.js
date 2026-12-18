import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { pdfWorksheetAssets } from './scripts/pdfWorksheetAssets.mjs';

// FRONTEND_PORT moves the dev server off 3000 (npm run dev and npm run dev:client both
// read it). Sign-in and the classroom socket follow whatever port the page is on; only
// Google needs the new origin registered for the web client.
export const FRONTEND_PORT = Number(process.env.FRONTEND_PORT) || 3000;

export default defineConfig({
  plugins: [react(), pdfWorksheetAssets()],
  server: {
    port: FRONTEND_PORT,
    strictPort: true,
    // Google popup sign-in on HTTP localhost uses these development-only headers.
    headers: {
      'Cross-Origin-Opener-Policy': 'same-origin-allow-popups',
      'Referrer-Policy': 'no-referrer-when-downgrade',
    },
    // Preserve the browser Host so backend same-site checks and cookies work
    // for sign-in, sign-out and API requests through the local development server.
    proxy: {
      '/api': { target: 'http://127.0.0.1:8080' },
      '/auth': { target: 'http://127.0.0.1:8080' },
      '/ws': { target: 'ws://127.0.0.1:8080', ws: true },
    },
  },
  test: { environment: 'node' },
});
