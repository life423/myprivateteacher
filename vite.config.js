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
  // scripts/prerender.mjs reads the manifest to preload each public page's code, then removes it.
  build: {
    manifest: true,
    rolldownOptions: {
      output: {
        // Icons and the public site's shared parts (header, footer, landing blocks) in two
        // files, instead of dozens of tiny ones a page waits on one after another.
        manualChunks(id) {
          if (id.includes('/node_modules/lucide-react/')) return 'icons';
          if (/\/src\/(landing\/(SiteHeader|SiteFooter|ClosingCta|LessonJoinForm|blocks|ui|useCueAudio|facts)|account\/(AccountMenu|account)|games\/catalog)\.jsx?$/.test(id)) return 'site';
          return undefined;
        },
      },
    },
  },
  test: { environment: 'node' },
});
