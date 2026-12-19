// Real-browser check of PDF worksheet import: a generated three-page PDF is imported by the
// tutor and every page must land on the board at a readable size without covering another.
// Uses the same isolated setup as check-whiteboard.mjs: in-memory services, real sockets.
// Usage: npm run build && node scripts/check-pdf-worksheets.mjs [--browser chrome|msedge|chromium] [--output DIR]
import assert from 'node:assert/strict';
import http from 'node:http';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import { createApp } from '../server/index.js';
import { attachRealtime } from '../server/realtime.js';
import { withStarterWorksheets } from '../server/starterWorksheets/index.js';
import { MAX_WORKSHEET_PAGES } from '../shared/pieces.js';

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
const PAGES = 3; // whole pages put on the board
const PDF_PAGES = 12; // more than the old 8-upload limit for the whole lesson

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
const errors = [];
try {
  // A real multi-page PDF, made by the browser's own print engine.
  const maker = await browser.newPage();
  await maker.setContent(`<style>section{height:9.5in;page-break-after:always;font:28px sans-serif;padding:.5in}h1{font-size:48px}</style>${
    Array.from({ length: PDF_PAGES }, (_, i) => `<section><h1>Worksheet page ${i + 1}</h1><p>Circle the short a words.</p><p>cat &nbsp; hat &nbsp; map</p></section>`).join('')}`);
  const pdfPath = join(out, 'worksheet.pdf');
  writeFileSync(pdfPath, await maker.pdf({ format: 'Letter' }));
  await maker.close();

  // The worksheet list: the teaching dock's Library, then Sheets.
  const openSheets = async (page) => {
    await page.getByRole('tab', { name: 'Materials' }).first().click();
    await page.getByRole('radio', { name: 'Sheets' }).first().click();
    await page.locator('[data-browse-all]').first().click();
  };
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  globalThis.failureShot = async () => { for (const [i, page] of context.pages().entries()) await page.screenshot({ path: join(out, `failure-${i}.png`) }).catch(() => {}); };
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

  // The short way in: drop the PDF onto the lesson. Every page imports with no questions and
  // page 1 opens beside the board, ready to read together or Magic select. Zero clicks so far.
  const pdfBase64 = readFileSync(pdfPath).toString('base64');
  await tutor.evaluate(async (data) => {
    const bytes = Uint8Array.from(atob(data), c => c.charCodeAt(0));
    const transfer = new DataTransfer();
    transfer.items.add(new File([bytes], 'worksheet.pdf', { type: 'application/pdf' }));
    const target = document.querySelector('main.wb-board') || document.body;
    for (const type of ['dragenter', 'dragover']) target.dispatchEvent(new DragEvent(type, { bubbles: true, cancelable: true, dataTransfer: transfer }));
    await new Promise(r => setTimeout(r, 50));
    if (!document.querySelector('[data-drop-hint]')) throw new Error('no drop hint while dragging a file');
    target.dispatchEvent(new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer: transfer }));
  }, pdfBase64);
  // Dropped on the lesson, it goes straight to Side by side for both of you as soon as page 1
  // is in: zero clicks. The rest keep arriving behind a small progress bar, not a window.
  const pane = tutor.locator('[data-worksheet-pane]');
  await student.locator('[data-sheet-area=side] [data-worksheet-view=student]').waitFor({ timeout: 30_000 });
  await tutor.locator('[data-worksheet-view=tutor]').waitFor();
  assert.equal(await tutor.locator('dialog[data-pdf-import][open]').count(), 0, 'no import window over the lesson once page 1 is in');
  const pagesIn = () => tutor.evaluate(() => new Set(window.smokeReceived.filter(m => m.t === 'pic:add' && m.pic?.material === 'worksheet').map(m => m.pic.id)).size);
  assert((await pagesIn()) < PDF_PAGES, 'page 1 is shared before every page has arrived');
  await tutor.locator('[data-pdf-import-progress]').waitFor();
  assert.equal(await pane.count(), 0, 'no library opens along the way');
  await tutor.screenshot({ path: join(out, 'tutor-page1-while-importing.png') });
  await student.screenshot({ path: join(out, 'student-page1-while-importing.png') });
  await tutor.waitForFunction(n => new Set(window.smokeReceived.filter(m => m.t === 'pic:add' && m.pic?.material === 'worksheet').map(m => m.pic.id)).size >= n, PDF_PAGES, { timeout: 60_000 });
  await tutor.locator('[data-pdf-import-progress]').waitFor({ state: 'detached' });
  assert.equal(await pane.count(), 0, 'no library opens along the way');
  await tutor.locator('[data-background-import]').waitFor({ state: 'detached' });
  assert.equal(await tutor.locator('[data-drop-hint]').count(), 0, 'the drop hint goes away');
  assert.equal(await tutor.evaluate(() => window.smokeSent.filter(m => m.t === 'piece:add').length), 0, 'nothing is dumped on the board');
  // Page turns in the shared view go through the whole PDF.
  const tutorShared = tutor.locator('[data-worksheet-view=tutor]');
  await tutorShared.getByRole('button', { name: 'Next page' }).click();
  await student.locator('[data-worksheet-view=student] h2', { hasText: 'Page 2' }).waitFor();
  await tutor.screenshot({ path: join(out, 'tutor-after-drop.png') });
  await tutorShared.getByRole('button', { name: 'Stop sharing the worksheet' }).click();
  await student.locator('[data-worksheet-view]').waitFor({ state: 'detached' });
  // Uploading from inside the library stays private, with page turns in the pane.
  await openSheets(tutor);
  await pane.waitFor();
  // The whole PDF is one worksheet card, not a card per page.
  assert.equal(await pane.getByRole('button', { name: /^Choose a part of worksheet \(Page/ }).count(), 0, 'no card per page');
  await pane.getByRole('button', { name: 'Open worksheet', exact: true }).click();
  // Selecting starts off: nothing lights up under the mouse until Magic select is turned on.
  for (const name of ['Magic select', 'Draw a box']) assert.equal(await pane.getByRole('button', { name }).getAttribute('aria-pressed'), 'false', `${name} starts off`);
  await pane.locator('[data-page-nav]').getByText(`Page 1 of ${PDF_PAGES}`).waitFor();
  await pane.getByRole('button', { name: 'Next page' }).click();
  await pane.locator('[data-page-nav]').getByText(`Page 2 of ${PDF_PAGES}`).waitFor();
  await pane.getByRole('button', { name: 'Previous page' }).click();
  await pane.locator('[data-page-nav]').getByText(`Page 1 of ${PDF_PAGES}`).waitFor();
  await pane.locator('[data-worksheet-share]').waitFor();
  // Whole pages still go on the board large and apart, one tap each, from the pane.
  await pane.getByRole('button', { name: 'Close worksheet' }).click();
  await pane.waitFor({ state: 'detached' });
  await openSheets(tutor);
  await pane.waitFor();
  // A whole packet does not use up the picture uploads.
  assert.match(await pane.getByText(/^\d+\/\d+/).first().innerText(), new RegExp(`^${PDF_PAGES}/${MAX_WORKSHEET_PAGES}`));
  await pane.getByRole('button', { name: 'Open worksheet', exact: true }).click();
  for (let p = 1; p <= PAGES; p += 1) {
    await pane.locator('[data-page-nav]').getByText(`Page ${p} of ${PDF_PAGES}`).waitFor();
    await pane.getByRole('button', { name: 'Add worksheet to board' }).click();
    await tutor.waitForFunction(n => window.smokeSent.filter(m => m.t === 'piece:add').length >= n, p, { timeout: 5000 });
    if (p < PAGES) {
      if (!(await pane.isVisible())) { await openSheets(tutor); await pane.waitFor(); await pane.getByRole('button', { name: 'Open worksheet', exact: true }).click(); }
      while (!(await pane.locator('[data-page-nav]').getByText(`Page ${p + 1} of ${PDF_PAGES}`).isVisible())) await pane.getByRole('button', { name: 'Next page' }).click();
    }
  }
  await tutor.waitForFunction(n => window.smokeSent.filter(m => m.t === 'piece:add').length >= n, PAGES, { timeout: 5000 });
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
  // Opening a page puts it beside the board for the tutor only: the board shrinks rather than
  // being covered, the video stays visible, and no window blocks the lesson.
  await tutor.bringToFront();
  if (await pane.isVisible()) {
    await pane.getByRole('button', { name: 'Close worksheet' }).click();
    await pane.waitFor({ state: 'detached' });
  }
  const boardBefore = await tutor.locator('main.wb-board').boundingBox();
  await openSheets(tutor);
  await pane.waitFor();
  await pane.getByRole('button', { name: 'Open worksheet', exact: true }).click();
  assert.equal(await tutor.locator('#tutor-picture-library[role=dialog]').isVisible(), false, 'the worksheet window should not open on a wide screen');
  assert.match(await pane.locator('[data-worksheet-privacy]').innerText(), /Only you/);
  const boardAfter = await tutor.locator('main.wb-board').boundingBox();
  const paneBox = await pane.boundingBox();
  assert(paneBox.width >= 260, `the worksheet should be wide, got ${paneBox.width}`);
  assert(await tutor.getByRole('button', { name: 'Start video' }).isVisible(), 'video stays visible');
  assert.equal(await student.locator('[data-worksheet-pane]').count(), 0, 'the student does not get the pane');
  await tutor.waitForTimeout(500);
  await tutor.screenshot({ path: join(out, 'tutor-worksheet-pane.png') });
  // The pages scroll as one strip, full width with gaps, and the page in view is the current one.
  const strip = pane.locator('[data-editor-preview]');
  assert.equal(await pane.locator('[data-page-strip] [data-page-id]').count(), PDF_PAGES, 'every page is in the strip');
  const firstPage = await pane.locator('[data-page-strip] [data-page-id]').first().boundingBox();
  const stripBox = await strip.boundingBox();
  assert(firstPage.width >= stripBox.width - 24, `pages fill the panel's width: ${firstPage.width} of ${stripBox.width}`);
  assert(firstPage.y - stripBox.y < 12, 'no empty space above the page');
  assert(await pane.getByRole('button', { name: 'Add worksheet to board' }).isVisible(), 'the button says worksheet');
  const label = () => pane.locator('[data-page-nav]').innerText();
  await strip.evaluate(el => { const page = el.querySelectorAll('[data-page-id]')[2]; el.scrollTo({ top: el.scrollTop + page.getBoundingClientRect().top - el.getBoundingClientRect().top }); });
  await tutor.waitForFunction(() => document.querySelector('[data-worksheet-pane] [data-page-nav]')?.innerText.includes('Page 3 of'));
  await pane.getByRole('button', { name: 'Next page' }).click();
  await tutor.waitForFunction(() => document.querySelector('[data-worksheet-pane] [data-page-nav]')?.innerText.includes('Page 4 of'));
  await tutor.waitForTimeout(700);
  const fourth = await pane.locator('[data-current-page]').boundingBox();
  assert(Math.abs(fourth.y - stripBox.y) < 30, `the arrow scrolls page 4 to the top: ${fourth.y} vs ${stripBox.y}`);
  await tutor.screenshot({ path: join(out, 'tutor-page-strip.png') });
  await strip.evaluate(el => el.scrollTo({ top: 0 }));
  await tutor.waitForFunction(() => document.querySelector('[data-worksheet-pane] [data-page-nav]')?.innerText.includes('Page 1 of'));
  assert.match(await label(), /Page 1 of/);
  // The header wraps whole buttons, never a label onto two lines.
  for (const b of await pane.locator('[data-editor-header] button').all()) {
    const h = (await b.boundingBox())?.height || 0;
    assert(h <= 48, `a header button wrapped its label: ${await b.innerText()} (${h}px)`);
  }
  // Magic Select opens the page big in its own window; parts are added from there.
  await pane.getByRole('button', { name: 'Magic select' }).click();
  const big = tutor.locator('[data-big-page]');
  await big.waitFor();
  await tutor.waitForTimeout(800);
  const preview = big.locator('[data-editor-preview] img').first();
  const box = await preview.boundingBox();
  assert(box.height > 900 * 0.6, `the page is big: ${box.height}px tall`);
  await tutor.mouse.click(box.x + box.width * 0.3, box.y + box.height * 0.09);
  await tutor.waitForTimeout(300);
  await tutor.screenshot({ path: join(out, 'tutor-magic-select.png') });
  for (const size of [{ width: 1280, height: 720 }, { width: 1920, height: 1080 }, { width: 1440, height: 900 }]) {
    await tutor.setViewportSize(size);
    await tutor.waitForTimeout(400);
    const at = await big.getByRole('button', { name: /to board/i }).last().boundingBox();
    assert(at && at.y >= 0 && at.y + at.height <= size.height, `Add to board in view at ${size.width}x${size.height}: ${JSON.stringify(at)}`);
    const page = await preview.boundingBox();
    assert(page.height >= size.height * 0.45 || page.width >= size.width * 0.6, `the page stays big at ${size.width}x${size.height}`);
    await tutor.screenshot({ path: join(out, `tutor-big-${size.width}x${size.height}.png`) });
  }
  const before = await tutor.evaluate(() => window.smokeSent.filter(m => m.t === 'piece:add').length);
  await big.getByRole('button', { name: 'Add selected part to board' }).click();
  await tutor.waitForFunction(n => window.smokeSent.filter(m => m.t === 'piece:add').length > n, before);
  assert(await big.isVisible(), 'the big page stays open for the next part');
  await big.locator('[data-big-page-done]').click();
  await big.waitFor({ state: 'detached' });
  assert(await pane.isVisible(), 'the pane stays open after adding a part');
  assert(await pane.getByRole('button', { name: 'Magic select' }).isVisible(), 'the page stays open for the next part');
  await tutor.screenshot({ path: join(out, 'tutor-part-added.png') });
  await pane.getByRole('button', { name: 'Close worksheet' }).click();
  await pane.waitFor({ state: 'detached' });
  const boardClosed = await tutor.locator('main.wb-board').boundingBox();
  // Reading it together. Side by side: both boards make room; only the tutor has a handle.
  const studentBoard = async () => (await student.locator('main.wb-board').boundingBox()).width;
  const studentBoardBefore = await studentBoard();
  await openSheets(tutor);
  await pane.waitFor();
  await pane.getByRole('button', { name: 'Open worksheet', exact: true }).click();
  await pane.locator('[data-worksheet-share]').getByRole('button', { name: 'Side by side' }).click();
  const tutorView = tutor.locator('[data-worksheet-view=tutor]');
  const studentView = student.locator('[data-worksheet-view=student]');
  await tutorView.waitFor();
  await studentView.waitFor();
  await student.locator('[data-worksheet-view=student] img').evaluate(img => img.complete || new Promise(done => img.addEventListener('load', done, { once: true })));
  assert(await studentBoard() < studentBoardBefore, 'the student board makes room for the worksheet');
  assert.equal(await student.locator('[data-sheet-divider=tutor]').count(), 0, 'the student gets no divider handle');
  const paneWidth = async (page) => (await page.locator('[data-sheet-pane]').boundingBox()).width;
  const studentPaneBefore = await paneWidth(student);
  const handle = tutor.locator('[data-sheet-divider=tutor]');
  const h = await handle.boundingBox();
  await tutor.mouse.move(h.x + h.width / 2, h.y + h.height / 2);
  await tutor.mouse.down();
  await tutor.mouse.move(h.x - 200, h.y + h.height / 2, { steps: 6 });
  await tutor.mouse.up();
  await student.waitForFunction(w => document.querySelector('[data-sheet-pane]').getBoundingClientRect().width > w + 40, studentPaneBefore);
  // Scrolling: the student follows the tutor's place on the page.
  const scrollTo = (page, f) => page.locator('[data-worksheet-scroll]').evaluate((el, f) => { el.scrollTop = f * (el.scrollHeight - el.clientHeight); el.dispatchEvent(new Event('scroll')); }, f);
  const placeOf = page => page.locator('[data-worksheet-scroll]').evaluate(el => el.scrollHeight - el.clientHeight > 0 ? el.scrollTop / (el.scrollHeight - el.clientHeight) : -1);
  assert((await placeOf(tutor)) >= 0, 'the page should be taller than the pane, so there is something to scroll');
  await scrollTo(tutor, 0.6);
  await student.waitForFunction(() => { const el = document.querySelector('[data-worksheet-scroll]'); return Math.abs(el.scrollTop / (el.scrollHeight - el.clientHeight) - 0.6) < 0.05; });
  await tutor.screenshot({ path: join(out, 'side-tutor.png') });
  await student.screenshot({ path: join(out, 'side-student.png') });
  // The student can't wander unless the tutor allows it.
  await student.locator('[data-worksheet-scroll]').hover();
  await student.mouse.wheel(0, -600);
  await student.waitForTimeout(300);
  assert(Math.abs((await placeOf(student)) - 0.6) < 0.05, 'a locked student page stays with the tutor');
  await tutorView.locator('[data-student-scroll]').click();
  await student.waitForTimeout(300);
  await student.mouse.wheel(0, -600);
  await student.locator('[data-worksheet-back]').waitFor();
  await student.screenshot({ path: join(out, 'side-student-free.png') });
  await student.locator('[data-worksheet-back]').click();
  await student.locator('[data-worksheet-following]').waitFor();
  await student.waitForFunction(() => { const el = document.querySelector('[data-worksheet-scroll]'); return Math.abs(el.scrollTop / (el.scrollHeight - el.clientHeight) - 0.6) < 0.05; });
  // Full view: the worksheet replaces the whiteboard on both screens.
  const toggle = tutorView.locator('[data-full-view-toggle]');
  assert.equal(await toggle.innerText(), 'Full view');
  await toggle.click();
  await student.locator('[data-sheet-area=full]').waitFor();
  // The same button, in the same place, now leads back out.
  assert.equal(await toggle.innerText(), 'Exit full view');
  for (const size of [{ width: 1076, height: 1180 }, { width: 1024, height: 768 }, { width: 1440, height: 900 }]) {
    await tutor.setViewportSize(size);
    await tutor.waitForTimeout(300);
    const at = await toggle.boundingBox();
    assert(at && at.y >= 0 && at.y + at.height <= size.height && at.x + at.width <= size.width, `Exit full view is on screen without scrolling at ${size.width}x${size.height}`);
    await tutor.screenshot({ path: join(out, `full-tutor-${size.width}x${size.height}.png`) });
  }
  const cover = await student.locator('[data-sheet-pane]').boundingBox();
  const under = await student.locator('[data-sheet-board]').boundingBox();
  assert(cover.width >= under.width - 2 && cover.height >= under.height - 2, 'full view covers the whole board area');
  await tutor.screenshot({ path: join(out, 'full-tutor.png') });
  await student.screenshot({ path: join(out, 'full-student.png') });
  // A student who reloads (or joins late) lands back in the shared worksheet.
  await student.reload();
  await student.locator('[data-worksheet-view=student]').waitFor();
  assert.equal(await student.locator('[data-sheet-area=full]').count(), 1);
  // iPad and phone students: the same shared worksheet, laid out for the screen.
  for (const [name, size] of [['ipad', { width: 820, height: 1180 }], ['phone', { width: 393, height: 852 }]]) {
    await student.setViewportSize(size);
    if ((await toggle.innerText()) === 'Exit full view') await toggle.click();
    await student.locator('[data-sheet-area=side] [data-worksheet-view=student]').waitFor();
    await student.waitForTimeout(400);
    const board = await student.locator('main').first().boundingBox();
    const sheetBox = await student.locator('[data-worksheet-view=student]').boundingBox();
    assert(sheetBox.y >= board.y + board.height - 4, `${name}: the worksheet stacks under the board`);
    await student.screenshot({ path: join(out, `${name}-side-student.png`) });
    await toggle.click();
    await student.locator('[data-worksheet-view=student]').waitFor();
    await student.waitForTimeout(400);
    await student.screenshot({ path: join(out, `${name}-full-student.png`) });
    const tutorPlace = await placeOf(tutor);
    await student.waitForFunction(f => { const el = document.querySelector('[data-worksheet-scroll]'); const room = el.scrollHeight - el.clientHeight; return room <= 0 || Math.abs(el.scrollTop / room - f) < 0.05; }, tutorPlace, { timeout: 4000 })
      .catch(async () => { throw new Error(`${name}: student place ${await placeOf(student)} vs tutor ${tutorPlace}`); });
  }
  await student.setViewportSize({ width: 1440, height: 900 });
  // Writing on the shared page, in Full view: the tutor with the rail's Draw, live on the student's page.
  if ((await toggle.innerText()) !== 'Exit full view') await toggle.click();
  await student.locator('[data-sheet-area=full]').waitFor();
  await scrollTo(tutor, 0);
  await student.waitForTimeout(400);
  const inkBox = page => page.locator('[data-worksheet-ink]');
  const scribble = async (page, from, to, steps = 8) => {
    const b = await inkBox(page).boundingBox();
    const view = await page.locator('[data-worksheet-scroll]').boundingBox();
    const y0 = Math.max(view.y + 40, b.y + 40);
    await page.mouse.move(b.x + b.width * from, y0);
    await page.mouse.down();
    await page.mouse.move(b.x + b.width * to, y0 + 30, { steps });
    await page.mouse.up();
  };
  const strokesOn = (page, by) => page.locator(`[data-worksheet-ink] polyline[data-ink-by=${by}]`).count();
  await tutor.locator('button', { hasText: /^Draw$/ }).first().click();
  await scribble(tutor, 0.2, 0.6);
  await student.waitForFunction(() => document.querySelectorAll('[data-worksheet-ink] polyline[data-ink-by=tutor]').length === 1);
  // Ink sits on the same words on both screens, whatever their size.
  const placeOnPage = page => page.evaluate(() => {
    const box = document.querySelector('[data-worksheet-ink]').getBoundingClientRect();
    const line = document.querySelector('[data-worksheet-ink] polyline').getBoundingClientRect();
    return [(line.left - box.left) / box.width, (line.top - box.top) / box.width];
  });
  const [tx, ty] = await placeOnPage(tutor), [sx, sy] = await placeOnPage(student);
  assert(Math.abs(tx - sx) < 0.01 && Math.abs(ty - sy) < 0.01, `ink lines up: tutor ${tx},${ty} student ${sx},${sy}`);
  // The student can't write until the tutor turns their tools on.
  await scribble(student, 0.3, 0.5);
  await tutor.waitForTimeout(400);
  assert.equal(await strokesOn(tutor, 'student'), 0, 'no student writing while their tools are off');
  await tutor.getByRole('button', { name: /Lesson controls/ }).click();
  await tutor.getByRole('switch', { name: 'Student tools' }).click();
  await tutor.keyboard.press('Escape');
  await student.locator('button', { hasText: /^Draw$/ }).first().waitFor();
  await student.locator('button', { hasText: /^Draw$/ }).first().click();
  await scribble(student, 0.3, 0.7);
  await tutor.waitForFunction(() => document.querySelectorAll('[data-worksheet-ink] polyline[data-ink-by=student]').length === 1);
  await tutor.screenshot({ path: join(out, 'ink-tutor.png') });
  await student.screenshot({ path: join(out, 'ink-student.png') });
  // A pen (Apple Pencil) writes even in Select mode; here on an iPad-sized student screen.
  await student.setViewportSize({ width: 820, height: 1180 });
  await student.locator('button', { hasText: /^Select$/ }).first().click();
  await student.waitForTimeout(300);
  await inkBox(student).evaluate(el => {
    const r = el.getBoundingClientRect();
    const fire = (type, x, y) => el.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: 7, pointerType: 'pen', isPrimary: true, button: 0, buttons: type === 'pointerup' ? 0 : 1, clientX: r.left + r.width * x, clientY: r.top + 120 + y * 40 }));
    fire('pointerdown', 0.2, 0); for (let i = 1; i <= 6; i++) fire('pointermove', 0.2 + i * 0.08, i / 6); fire('pointerup', 0.7, 1);
  });
  await tutor.waitForFunction(() => document.querySelectorAll('[data-worksheet-ink] polyline[data-ink-by=student]').length === 2);
  assert.equal(await inkBox(student).getAttribute('data-worksheet-ink'), 'pen-ready', 'after a pen, fingers scroll instead of writing');
  await student.screenshot({ path: join(out, 'ink-ipad-student.png') });
  await student.setViewportSize({ width: 1440, height: 900 });
  // Writing stays when the tutor scrolls, and turning the page and back keeps it.
  await scrollTo(tutor, 0.4);
  await tutor.locator('[data-worksheet-view=tutor]').getByRole('button', { name: 'Next page' }).click();
  await student.waitForFunction(() => document.querySelectorAll('[data-worksheet-ink] polyline').length === 0);
  await tutor.locator('[data-worksheet-view=tutor]').getByRole('button', { name: 'Previous page' }).click();
  await student.waitForFunction(() => document.querySelectorAll('[data-worksheet-ink] polyline').length === 3);
  // Erase: the student rubs out only their own writing; the tutor can clear everything.
  await scrollTo(tutor, 0);
  await student.waitForTimeout(300);
  await student.locator('button', { hasText: /^Erase$/ }).first().click();
  await scribble(student, 0.1, 0.9, 30);
  await tutor.waitForFunction(() => document.querySelectorAll('[data-worksheet-ink] polyline[data-ink-by=student]').length < 2);
  assert.equal(await strokesOn(tutor, 'tutor'), 1, 'the student cannot rub out the tutor’s writing');
  await tutor.locator('[data-clear-ink]').click();
  await student.waitForFunction(() => document.querySelectorAll('[data-worksheet-ink] polyline').length === 0);
  // Highlighter: one see-through yellow for both, on the page; Clear writing takes it too.
  await tutor.locator('button', { hasText: /^Highlight$/ }).first().click();
  await scribble(tutor, 0.15, 0.55);
  await student.waitForFunction(() => document.querySelectorAll('[data-worksheet-ink] [data-highlight][data-ink-by=tutor]').length === 1);
  await student.locator('button', { hasText: /^Highlight$/ }).first().click();
  await scribble(student, 0.3, 0.8);
  await tutor.waitForFunction(() => document.querySelectorAll('[data-worksheet-ink] [data-highlight][data-ink-by=student]').length === 1);
  const look = await tutor.locator('[data-worksheet-ink] [data-highlight]').first().evaluate(el => ({ color: el.getAttribute('stroke'), opacity: el.parentElement.getAttribute('opacity') }));
  assert.equal(look.color, '#facc15'); assert(Number(look.opacity) < 0.6, 'highlights are see-through');
  await student.screenshot({ path: join(out, 'highlight-student.png') });
  await student.locator('button', { hasText: /^Erase$/ }).first().click();
  await scribble(student, 0.3, 0.8, 30);
  await tutor.waitForFunction(() => document.querySelectorAll('[data-worksheet-ink] [data-highlight][data-ink-by=student]').length === 0);
  await tutor.locator('[data-clear-ink]').click();
  await student.waitForFunction(() => document.querySelectorAll('[data-worksheet-ink] polyline').length === 0);
  await tutor.locator('button', { hasText: /^Select$/ }).first().click();
  await tutor.getByRole('button', { name: /Lesson controls/ }).click();
  await tutor.getByRole('switch', { name: 'Student tools' }).click();
  await tutor.keyboard.press('Escape');
  await tutorView.getByRole('button', { name: 'Stop sharing the worksheet' }).click();
  await student.locator('[data-worksheet-view]').waitFor({ state: 'detached' });
  // The highlighter on the board too: the student gets a highlighter stroke.
  await tutor.locator('button', { hasText: /^Highlight$/ }).first().click();
  const surface = await tutor.locator('[data-board-surface]').boundingBox();
  await tutor.mouse.move(surface.x + surface.width * 0.3, surface.y + surface.height * 0.45);
  await tutor.mouse.down();
  await tutor.mouse.move(surface.x + surface.width * 0.7, surface.y + surface.height * 0.5, { steps: 10 });
  await tutor.mouse.up();
  await student.waitForFunction(() => window.smokeReceived.some(m => m.t === 's' && m.tool === 'highlighter'));
  await student.waitForTimeout(300);
  await student.screenshot({ path: join(out, 'highlight-board-student.png') });
  await tutor.locator('button', { hasText: /^Undo$/ }).first().click();
  await student.waitForFunction(() => window.smokeReceived.some(m => m.t === 'undo'));
  await tutor.locator('button', { hasText: /^Select$/ }).first().click();
  // Deleting an upload: an X on each page, Undo for a few seconds, then it is gone everywhere.
  await openSheets(tutor);
  await pane.waitFor();
  const last = 'worksheet'; // the whole PDF goes at once, with one Undo
  await pane.getByRole('button', { name: `Delete ${last}` }).click();
  await tutor.locator('[data-remove-undo]').waitFor();
  assert.equal(await pane.getByRole('button', { name: `Delete ${last}` }).count(), 0, 'the page disappears at once');
  await tutor.screenshot({ path: join(out, 'tutor-delete-undo.png') });
  await tutor.locator('[data-remove-undo]').getByRole('button', { name: 'Undo' }).click();
  await pane.getByRole('button', { name: `Delete ${last}` }).waitFor();
  await pane.getByRole('button', { name: `Delete ${last}` }).click();
  await tutor.waitForFunction(() => window.smokeReceived.some(m => m.t === 'pic:remove'), null, { timeout: 10_000 });
  await student.waitForFunction(() => window.smokeReceived.some(m => m.t === 'pic:remove'), null, { timeout: 5_000 });
  await tutor.locator('[data-remove-undo]').waitFor({ state: 'detached' });
  assert.equal(await pane.getByRole('button', { name: `Delete ${last}` }).count(), 0, 'the page stays deleted');
  // Starter worksheets: in every tutor's worksheet library, one tap opens page 1 with all its pages.
  const starters = pane.locator('[data-starter-worksheets]');
  await starters.scrollIntoViewIfNeeded();
  assert((await starters.locator('[data-open-starter]').count()) >= 8, 'every starter worksheet is listed');
  await tutor.screenshot({ path: join(out, 'starter-list.png') });
  const uploads = await pane.getByText(/^\d+\/\d+/).count();
  await starters.getByRole('button', { name: 'Open Short a words' }).click();
  await pane.locator('[data-page-strip] [data-page-id]').nth(1).waitFor({ timeout: 20_000 });
  assert.equal(await pane.locator('[data-page-strip] [data-page-id]').count(), 2, 'both pages of the starter worksheet, and only those');
  await pane.locator('[data-page-strip] img').first().evaluate((img) => img.decode());
  await tutor.screenshot({ path: join(out, 'starter-open.png') });
  await pane.locator('[data-worksheet-share]').getByRole('button', { name: /Side by side/ }).click();
  await student.locator('[data-worksheet-view=student] img').first().waitFor({ timeout: 20_000 });
  await student.waitForFunction(() => [...document.querySelectorAll('[data-worksheet-view=student] img')].some((img) => img.complete && img.naturalWidth === 1275));
  await student.screenshot({ path: join(out, 'starter-student.png') });
  await tutor.locator('[data-worksheet-view=tutor]').getByRole('button', { name: 'Stop sharing the worksheet' }).click();
  await student.locator('[data-worksheet-view]').waitFor({ state: 'detached' });
  // Opening it again reuses the same pages, and they never count as uploads.
  if (await pane.isVisible()) { await pane.getByRole('button', { name: 'Close worksheet' }).click(); await pane.waitFor({ state: 'detached' }); }
  await openSheets(tutor);
  await pane.waitFor();
  assert.equal(await pane.getByText(/^\d+\/\d+/).count(), uploads, 'starter pages are not uploads');
  // The student has none of it until the tutor gives it, and then gets the whole worksheet.
  await student.getByRole('tab', { name: 'Worksheets' }).first().click();
  assert.equal(await student.getByRole('button', { name: 'Open Short a words' }).count(), 0, 'not given yet');
  await starters.locator('xpath=..').getByRole('button', { name: 'Give Short a words to your student' }).first().click().catch(async () => {
    await pane.getByRole('button', { name: 'Give Short a words to your student' }).first().click();
  });
  await student.getByRole('button', { name: 'Open Short a words' }).waitFor();
  await student.getByRole('button', { name: 'Open Short a words' }).locator('img').evaluate(img => img.decode());
  await student.screenshot({ path: join(out, 'starter-given-student.png') });
  await tutor.screenshot({ path: join(out, 'starter-given-tutor.png') });
  await pane.getByRole('button', { name: 'Take Short a words back from your student' }).first().click();
  await student.getByRole('button', { name: 'Open Short a words' }).waitFor({ state: 'detached' });
  // Each starter is also a real PDF, Letter size, to print.
  const pdfHref = await starters.locator('[data-starter-pdf]').first().getAttribute('href');
  const pdfResponse = await fetch(base + pdfHref);
  assert.equal(pdfResponse.headers.get('content-type'), 'application/pdf');
  assert.equal(Buffer.from(await pdfResponse.arrayBuffer()).subarray(0, 5).toString(), '%PDF-');
  const added = await tutor.evaluate(() => window.smokeReceived.filter(m => m.t === 'pic:add' && m.pic?.library?.startsWith('starter-')).length);
  await starters.getByRole('button', { name: 'Open Short a words' }).click();
  await pane.locator('[data-page-strip] [data-page-id]').nth(1).waitFor();
  await tutor.waitForTimeout(500);
  assert.equal(await tutor.evaluate(() => window.smokeReceived.filter(m => m.t === 'pic:add' && m.pic?.library?.startsWith('starter-')).length), added, 'no second copy');
  // From the dock, the first tap on a starter opens it as a worksheet beside the board, never in
  // the picture window, even though its pages are only just joining the lesson.
  if (await pane.isVisible()) { await pane.getByRole('button', { name: 'Close worksheet' }).click(); await pane.waitFor({ state: 'detached' }); }
  await tutor.getByRole('tab', { name: 'Materials' }).first().click();
  await tutor.getByRole('radio', { name: 'Sheets' }).first().click();
  await tutor.locator('[data-library-shelf] [data-open-starter="Digraphs sh, ch, th"]').click();
  await pane.locator('[data-page-strip] [data-page-id]').nth(1).waitFor({ timeout: 20_000 });
  assert.equal(await tutor.getByRole('dialog', { name: 'Picture library' }).count(), 0, 'no picture window');
  assert.equal(await pane.getByRole('button', { name: 'Add worksheet to board' }).count(), 1, 'the worksheet viewer, not the picture one');
  await tutor.screenshot({ path: join(out, 'starter-from-dock.png') });
  // Its card in the dock opens it the same way.
  await pane.getByRole('button', { name: 'Close worksheet' }).click();
  await pane.waitFor({ state: 'detached' });
  await tutor.locator('[data-library-shelf]').getByRole('button', { name: 'Open Digraphs sh, ch, th' }).first().click();
  await pane.locator('[data-page-strip] [data-page-id]').nth(1).waitFor();
  assert.equal(await tutor.getByRole('dialog', { name: 'Picture library' }).count(), 0, 'no picture window from the card');
  // The header's Worksheet button: choose a file and it is shared, one click plus the file window.
  if (await pane.isVisible()) { await pane.getByRole('button', { name: 'Close worksheet' }).click(); await pane.waitFor({ state: 'detached' }); }
  await tutor.locator('[data-share-worksheet]:visible').first().waitFor();
  const shot = join(out, 'header-worksheet.png');
  await student.screenshot({ path: shot });
  await tutor.locator('input[aria-label="Choose a worksheet to share"]').first().setInputFiles(shot);
  await student.locator('[data-worksheet-view=student]').waitFor({ timeout: 20_000 });
  await tutor.locator('[data-worksheet-view=tutor]').getByRole('button', { name: 'Stop sharing the worksheet' }).click();
  assert.deepEqual(errors, [], 'page errors');
  console.log(JSON.stringify({ ok: true, out, pieces: pieces.map(p => ({ w: Math.round(p.w), h: Math.round(p.h), x: Math.round(p.x), y: Math.round(p.y) })) }));
  await context.close();
} catch (error) {
  console.error(error);
  await globalThis.failureShot?.();
  process.exitCode = 1;
} finally {
  await browser.close();
  await new Promise(done => server.close(done));
  process.exit(process.exitCode || 0);
}
