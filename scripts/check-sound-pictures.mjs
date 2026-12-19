// Real-browser check of the sound pictures (server/starterPictures) in the tutor's picture
// library: on a laptop, a desktop and an iPad, the tutor finds them by set, sees each word as
// sound-coloured letter tiles, puts one on the board and gives another to the student, who sees
// both. Same isolated setup as check-pdf-worksheets.mjs: in-memory services, real sockets.
// Usage: npm run build && node scripts/check-sound-pictures.mjs [--browser chrome|msedge|chromium] [--output DIR]
import assert from 'node:assert/strict';
import http from 'node:http';
import { existsSync, mkdirSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import { createApp } from '../server/index.js';
import { attachRealtime } from '../server/realtime.js';
import { withStarterWorksheets } from '../server/starterWorksheets/index.js';

let browserName = 'chrome', output;
const args = process.argv.slice(2);
for (let i = 0; i < args.length; i += 1) {
  if (args[i] === '--browser') browserName = args[++i];
  else if (args[i] === '--output') output = args[++i];
  else throw new Error(`Unknown option: ${args[i]}`);
}
const root = fileURLToPath(new URL('../', import.meta.url));
assert(existsSync(join(root, 'dist/index.html')), 'Run npm run build first.');
const out = output ? resolve(output) : mkdtempSync(join(tmpdir(), 'mpt-sound-pictures-'));
mkdirSync(out, { recursive: true });

let realtime;
const pictures = Object.fromEntries(['beginWrite', 'add', 'get', 'isTutor'].map(m => [m, (...a) => realtime.pictures[m](...a)]));
const app = createApp({ pictures, library: withStarterWorksheets(null), words: { bank: async () => ({ levels: [], words: {} }) } });
const server = http.createServer(app);
const allowedOrigins = new Set();
realtime = attachRealtime(server, { allowedOrigins, maxRoomsPerIp: 100, canStartLesson: async () => ({ ok: true }) });
await new Promise((done, fail) => { server.once('error', fail); server.listen(0, '127.0.0.1', done); });
const base = `http://127.0.0.1:${server.address().port}`;
allowedOrigins.add(base);
const browser = await chromium.launch({ channel: browserName === 'chromium' ? undefined : browserName,
  args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] });

const SCREENS = [
  { name: 'laptop', viewport: { width: 1366, height: 768 } },
  { name: 'desktop', viewport: { width: 1920, height: 1080 } },
  { name: 'ipad', viewport: { width: 1180, height: 820 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2,
    userAgent: 'Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1' },
];
const results = [];
try {
  for (const screen of SCREENS) {
    const { name, ...options } = screen;
    const errors = [];
    const context = await browser.newContext(options);
    globalThis.failureShot = async () => { for (const [i, page] of context.pages().entries()) await page.screenshot({ path: join(out, `${name}-failure-${i}.png`) }).catch(() => {}); };
    context.setDefaultTimeout(15_000);
    const tutor = await context.newPage();
    const student = await context.newPage();
    for (const page of [tutor, student]) {
      page.on('pageerror', e => errors.push(e.message));
      await page.addInitScript(() => {
        window.smokeReceived = [];
        const Native = window.WebSocket;
        window.WebSocket = class extends Native {
          constructor(...a) { super(...a); this.addEventListener('message', e => { try { window.smokeReceived.push(JSON.parse(e.data)); } catch {} }); }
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
    const tap = (locator) => (options.hasTouch ? locator.tap() : locator.click());

    // The dock's Materials, then Pictures: every library card, the sound pictures included.
    await tap(tutor.getByRole('tab', { name: 'Materials' }).first());
    await tap(tutor.getByRole('radio', { name: 'Pictures' }).first());
    const shelf = tutor.locator('[data-shelf-library]').first();
    const ship = shelf.locator('[data-library-card="sound-ship"]');
    await ship.scrollIntoViewIfNeeded();
    // The word reads as letter tiles in the sound colours: sh white, i amber, p white.
    const tiles = await ship.locator('[data-word-tiles] > span').evaluateAll(spans => spans.map(s => [s.textContent, getComputedStyle(s).backgroundColor]));
    assert.deepEqual(tiles, [['sh', 'rgb(255, 255, 255)'], ['i', 'rgb(253, 230, 138)'], ['p', 'rgb(255, 255, 255)']]);
    assert.equal(await ship.locator('[data-word-tiles]').getAttribute('aria-label'), 'ship');
    await ship.locator('img').waitFor(); // its picture loads from the library
    const box = await ship.boundingBox();
    assert(box.width >= 100, `card too narrow: ${box.width}`);
    await tutor.screenshot({ path: join(out, `${name}-dock.png`) });

    // Add it to the board: the student sees the picture too, as a library card, not an upload.
    await tap(ship.getByRole('button', { name: 'Add ship', exact: true }));
    await student.waitForFunction(() => window.smokeReceived.some(m => m.t === 'pic:add' && m.pic?.library === 'sound-ship'));
    // Give a vowel team picture straight to the student.
    const boat = shelf.locator('[data-library-card="sound-boat"]');
    await boat.scrollIntoViewIfNeeded();
    const boatTiles = await boat.locator('[data-word-tiles] > span').evaluateAll(spans => spans.map(s => [s.textContent, getComputedStyle(s).backgroundColor]));
    assert.deepEqual(boatTiles[1], ['oa', 'rgb(191, 219, 254)']);
    await tap(boat.getByRole('button', { name: 'Give boat to student' }));
    await student.waitForFunction(() => window.smokeReceived.some(m => m.t === 'pic:add' && m.pic?.library === 'sound-boat'));

    // See all: the sets are in teaching order and filter the library.
    await tap(tutor.locator('[data-browse-all]').first());
    const select = tutor.getByRole('combobox', { name: 'Card collection' }).last();
    if (!(await select.isVisible())) await tap(tutor.getByRole('button', { name: /Filter & share/ }).last());
    const sets = (await select.locator('option').allTextContents()).filter(t => t.startsWith('Sound pictures'));
    assert.deepEqual(sets, ['Sound pictures: letter keywords', 'Sound pictures: short vowel words', 'Sound pictures: digraphs', 'Sound pictures: blends', 'Sound pictures: magic e', 'Sound pictures: vowel teams', 'Sound pictures: r-controlled vowels']);
    await select.selectOption('Sound pictures: digraphs');
    const dialog = tutor.getByRole('dialog').last();
    await tutor.waitForTimeout(300);
    const shown = await dialog.locator('[data-library-card]').evaluateAll(cards => cards.map(c => c.dataset.libraryCard));
    assert.equal(shown.length, 12, `digraph cards: ${shown}`);
    assert(shown.every(id => id.startsWith('sound-')));
    await tutor.screenshot({ path: join(out, `${name}-browse.png`) });

    await student.bringToFront();
    await student.waitForTimeout(800);
    await student.screenshot({ path: join(out, `${name}-student.png`) });
    assert.deepEqual(errors, [], 'page errors');
    results.push(name);
    await context.close();
  }
  console.log(JSON.stringify({ ok: true, out, screens: results }));
} catch (error) {
  console.error(error);
  await globalThis.failureShot?.();
  process.exitCode = 1;
} finally {
  await browser.close();
  await new Promise(done => server.close(done));
  process.exit(process.exitCode || 0);
}
