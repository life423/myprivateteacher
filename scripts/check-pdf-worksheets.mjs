// Real-browser check of PDF worksheet import: a generated three-page PDF is imported by the
// tutor and every page must land on the board at a readable size without covering another.
// Uses the same isolated setup as check-whiteboard.mjs: in-memory services, real sockets.
// Usage: npm run build && node scripts/check-pdf-worksheets.mjs [--browser chrome|msedge|chromium] [--output DIR]
import assert from 'node:assert/strict';
import http from 'node:http';
import { existsSync, mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import { createApp } from '../server/index.js';
import { attachRealtime } from '../server/realtime.js';

let browserName = 'chrome', output;
const args = process.argv.slice(2);
for (let i = 0; i < args.length; i += 1) {
  if (args[i] === '--browser') browserName = args[++i];
  else if (args[i] === '--output') output = args[++i];
  else throw new Error(`Unknown option: ${args[i]}`);
}
const root = fileURLToPath(new URL('../', import.meta.url));
assert(existsSync(join(root, 'dist/index.html')), 'Run npm run build first.');
const out = output ? resolve(output) : mkdtempSync(join(tmpdir(), 'mpt-pdf-'));
mkdirSync(out, { recursive: true });
const PAGES = 3;

let realtime;
const pictures = Object.fromEntries(['beginWrite', 'add', 'get', 'isTutor'].map(m => [m, (...a) => realtime.pictures[m](...a)]));
const app = createApp({ pictures, library: { list: async () => [], image: async () => null }, words: { bank: async () => ({ levels: [], words: {} }) } });
const server = http.createServer(app);
const allowedOrigins = new Set();
realtime = attachRealtime(server, { allowedOrigins, maxRoomsPerIp: 100, canStartLesson: async () => ({ ok: true }) });
await new Promise((done, fail) => { server.once('error', fail); server.listen(0, '127.0.0.1', done); });
const base = `http://127.0.0.1:${server.address().port}`;
allowedOrigins.add(base);
const browser = await chromium.launch({ channel: browserName === 'chromium' ? undefined : browserName,
  args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] });
const errors = [];
try {
  // A real multi-page PDF, made by the browser's own print engine.
  const maker = await browser.newPage();
  await maker.setContent(`<style>section{height:9.5in;page-break-after:always;font:28px sans-serif;padding:.5in}h1{font-size:48px}</style>${
    Array.from({ length: PAGES }, (_, i) => `<section><h1>Worksheet page ${i + 1}</h1><p>Circle the short a words.</p><p>cat &nbsp; hat &nbsp; map</p></section>`).join('')}`);
  const pdfPath = join(out, 'worksheet.pdf');
  writeFileSync(pdfPath, await maker.pdf({ format: 'Letter' }));
  await maker.close();

  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  context.setDefaultTimeout(15_000);
  const tutor = await context.newPage();
  const student = await context.newPage();
  for (const page of [tutor, student]) {
    page.on('pageerror', e => errors.push(e.message));
    await page.addInitScript(() => {
      window.smokeSent = []; window.smokeReceived = [];
      const Native = window.WebSocket;
      window.WebSocket = class extends Native {
        constructor(...a) { super(...a); if (this.url.endsWith('/ws')) window.smokeSocket = this; this.addEventListener('message', e => { try { window.smokeReceived.push(JSON.parse(e.data)); } catch {} }); }
        send(d) { try { window.smokeSent.push(JSON.parse(d)); } catch {} super.send(d); }
      };
    });
  }
  await tutor.goto(`${base}/whiteboard/teach`);
  const { code, reason } = await (await tutor.waitForFunction(() => window.smokeReceived.find(m => m.t === 'room' || m.t === 'error'))).jsonValue();
  assert(code, 'Cannot start test room: ' + reason);
  await student.goto(`${base}/whiteboard/${code}`);
  await tutor.waitForFunction(() => window.smokeReceived.some(m => m.t === 'presence' && m.student));
  for (const page of [tutor, student]) for (const b of await page.getByRole('button', { name: 'Close this message', exact: true }).all()) if (await b.isVisible()) await b.click();
  await tutor.bringToFront();

  await tutor.getByRole('tab', { name: 'Worksheets' }).first().click();
  await tutor.locator('input[type=file][accept*="pdf"]').setInputFiles(pdfPath);
  const dialog = tutor.locator('dialog[data-pdf-import]');
  await dialog.waitFor();
  for (let p = 1; p <= PAGES; p += 1) await dialog.getByLabel(`Select page ${p}`, { exact: true }).check();
  await dialog.getByRole('button', { name: `Import ${PAGES} pages` }).click();
  await dialog.getByRole('button', { name: 'Done' }).waitFor({ timeout: 30_000 });
  await dialog.getByRole('button', { name: 'Done' }).click();
  await tutor.waitForFunction(n => window.smokeReceived.filter(m => m.t === 'piece:add' || (m.t === 'piece' && m.piece)).length >= n || false, PAGES, { timeout: 5000 }).catch(() => {});
  await tutor.waitForTimeout(800);

  // Board geometry as both screens' server state reports it.
  const pieces = await tutor.evaluate(() => {
    const snapshot = [...window.smokeReceived].reverse();
    const byId = new Map();
    for (const m of window.smokeReceived) {
      if (m.piece?.id) byId.set(m.piece.id, m.piece);
      for (const p of m.pieces || m.board?.pieces || []) if (p?.id) byId.set(p.id, p);
    }
    void snapshot;
    return [...byId.values()].map(({ id, x, y, w, h }) => ({ id, x, y, w, h }));
  });
  writeFileSync(join(out, 'pieces.json'), JSON.stringify(pieces, null, 2));
  assert.equal(pieces.length, PAGES, `expected ${PAGES} pages on the board, got ${pieces.length}`);
  const boardHeight = 952;
  assert(pieces.some(p => p.h > boardHeight * 0.6), `the first page should be large, got heights ${pieces.map(p => Math.round(p.h))}`);
  for (const p of pieces) assert(p.w > 220, `every page should be bigger than the old 220-unit cap, got ${Math.round(p.w)}`);
  const overlap = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
  for (let a = 0; a < pieces.length; a += 1) for (let b = a + 1; b < pieces.length; b += 1) {
    assert(!overlap(pieces[a], pieces[b]), `pages ${a + 1} and ${b + 1} overlap`);
  }
  await tutor.locator('body').click({ position: { x: 5, y: 5 } }).catch(() => {});
  await tutor.screenshot({ path: join(out, 'tutor.png') });
  await student.bringToFront();
  await student.screenshot({ path: join(out, 'student.png') });
  assert.deepEqual(errors, [], 'page errors');
  console.log(JSON.stringify({ ok: true, out, pieces: pieces.map(p => ({ w: Math.round(p.w), h: Math.round(p.h), x: Math.round(p.x), y: Math.round(p.y) })) }));
  await context.close();
} finally {
  await browser.close();
  await new Promise(done => server.close(done));
  process.exit(process.exitCode || 0);
}
