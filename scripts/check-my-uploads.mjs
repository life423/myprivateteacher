// Real-browser check of My uploads: on a laptop and an iPad, a signed-in tutor opens My uploads
// beside Mouth cards and Word pictures, uploads pictures and a PDF, makes and renames a folder,
// moves a picture into it (drag on the laptop, Move to… on the iPad), drops a file from the
// computer, adds a picture to the board (the student gets it), renames with F2, deletes with
// the Delete key, and finds everything still there after a reload.
// In-memory account, uploads and services; real sockets and a real browser.
// Usage: npm run build && node scripts/check-my-uploads.mjs [--browser chrome|msedge|chromium] [--output DIR]
import assert from 'node:assert/strict';
import http from 'node:http';
import { existsSync, mkdirSync, mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import { createApp } from '../server/index.js';
import { attachRealtime } from '../server/realtime.js';
import { withStarterWorksheets } from '../server/starterWorksheets/index.js';
import { memoryUploads } from '../server/uploads/uploadFixtures.js';

let browserName = 'chrome', output;
const args = process.argv.slice(2);
for (let i = 0; i < args.length; i += 1) {
  if (args[i] === '--browser') browserName = args[++i];
  else if (args[i] === '--output') output = args[++i];
  else throw new Error(`Unknown option: ${args[i]}`);
}
const root = fileURLToPath(new URL('../', import.meta.url));
assert(existsSync(join(root, 'dist/index.html')), 'Run npm run build first.');
const out = output ? resolve(output) : mkdtempSync(join(tmpdir(), 'mpt-my-uploads-'));
mkdirSync(out, { recursive: true });

const photo = readFileSync(join(root, 'src/whiteboard/fixtures/lip-biter-240.jpg'));
const pdf = readFileSync(join(root, 'public/starter-worksheets/short-a.pdf'));
let realtime;
const pictures = Object.fromEntries(['beginWrite', 'add', 'get', 'isTutor'].map(m => [m, (...a) => realtime.pictures[m](...a)]));
const mouthCards = ['Lip Popper', 'Lip Biter'].map((title, i) => ({ id: `mouth-${i + 1}`, title, collection: 'Mouth Pictures', w: 240, h: 240, sounds: [], regions: [] }));
const mouthLibrary = { list: async () => mouthCards, image: async (id) => { const card = mouthCards.find((c) => c.id === id); return card ? { ...card, bytes: photo } : null; } };
const accounts = { tutorFor: async (token) => (token && token.startsWith('tutor-') ? { id: token, name: 'Test tutor', email: 'tutor@example.test' } : null), isActive: async () => true };
const { uploads } = memoryUploads();
const app = createApp({ pictures, accounts, uploads, library: withStarterWorksheets(mouthLibrary), words: { bank: async () => ({ levels: [], words: {} }) } });
const server = http.createServer(app);
const allowedOrigins = new Set();
realtime = attachRealtime(server, { allowedOrigins, maxRoomsPerIp: 100, canStartLesson: async () => ({ ok: true }) });
await new Promise((done, fail) => { server.once('error', fail); server.listen(0, '127.0.0.1', done); });
const base = `http://127.0.0.1:${server.address().port}`;
allowedOrigins.add(base);
const browser = await chromium.launch({ channel: browserName === 'chromium' ? undefined : browserName, args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] });

const IPAD = 'Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1';
const SCREENS = [
  { name: 'laptop', viewport: { width: 1366, height: 768 } },
  { name: 'ipad', viewport: { width: 1180, height: 820 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2, userAgent: IPAD },
];
const results = [];
try {
  for (const screen of SCREENS) {
    const { name, ...options } = screen;
    const touch = Boolean(options.hasTouch);
    const errors = [];
    const context = await browser.newContext(options);
    await context.addCookies([{ name: 'mpt_session', value: `tutor-${name}`, url: base }]);
    globalThis.failureShot = async () => { for (const [i, page] of context.pages().entries()) await page.screenshot({ path: join(out, `${name}-failure-${i}.png`) }).catch(() => {}); };
    context.setDefaultTimeout(15_000);
    const tutor = await context.newPage();
    const student = await (await browser.newContext({ viewport: { width: 1280, height: 800 } })).newPage();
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
    const tap = (locator) => (touch ? locator.tap() : locator.click());

    // Materials → Pictures: My uploads is the third kind, after Mouth cards and Word pictures.
    await tap(tutor.getByRole('tab', { name: 'Materials' }).first());
    await tap(tutor.getByRole('radio', { name: 'Pictures' }).first());
    const shelf = tutor.locator('[data-shelf-library]').first();
    const kinds = shelf.getByRole('radiogroup', { name: 'Picture kind' });
    await kinds.waitFor();
    assert.deepEqual(await kinds.getByRole('radio').allTextContents(), ['Mouth cards', 'Word pictures', 'My uploads']);
    await tap(kinds.getByRole('radio', { name: 'My uploads' }));
    const panel = shelf.locator('[data-my-uploads]');
    await panel.getByText('Drop pictures or PDFs here').waitFor();
    await tutor.screenshot({ path: join(out, `${name}-empty.png`) });

    // Upload two pictures and a PDF with the file picker.
    await panel.locator('input[type=file]').setInputFiles([
      { name: 'cat.jpg', mimeType: 'image/jpeg', buffer: photo },
      { name: 'map.jpg', mimeType: 'image/jpeg', buffer: photo },
      { name: 'CVC packet.pdf', mimeType: 'application/pdf', buffer: pdf },
    ]);
    await panel.getByText('3 files added to My uploads.').waitFor();
    const names = () => panel.locator('[data-upload-item]').evaluateAll((tiles) => tiles.map((tile) => tile.querySelector('span[title]')?.title));
    assert.deepEqual(await names(), ['cat.jpg', 'CVC packet.pdf', 'map.jpg']);

    // A new folder starts with its name ready to type.
    await tap(panel.locator('[data-uploads-new-folder]'));
    const nameBox = panel.getByRole('textbox', { name: /New name for/ });
    await nameBox.waitFor();
    await nameBox.fill('Short a');
    await nameBox.press('Enter');
    await panel.locator('[data-upload-type="folder"]').getByText('Short a').waitFor();
    assert.deepEqual(await names(), ['Short a', 'cat.jpg', 'CVC packet.pdf', 'map.jpg']);

    const tile = (label) => panel.locator('[data-upload-item]').filter({ has: tutor.locator(`span[title="${label}"]`) });
    // Move cat.jpg into the folder: dragged on the laptop, Move to… on the iPad.
    if (touch) {
      await tap(tile('cat.jpg').locator('[data-upload-menu]'));
      await tap(tutor.getByRole('menuitem', { name: 'Move to…' }));
      await tap(tutor.getByRole('dialog', { name: 'Move to' }).getByRole('button', { name: 'Short a' }));
    } else {
      await tile('cat.jpg').dragTo(tile('Short a'));
    }
    await panel.getByText('1 moved to Short a.').waitFor();
    assert.deepEqual(await names(), ['Short a', 'CVC packet.pdf', 'map.jpg']);
    await tutor.screenshot({ path: join(out, `${name}-top.png`) });

    // Into the folder (double-click on the laptop, the menu on the iPad), then add the picture.
    if (touch) { await tap(tile('Short a').locator('[data-upload-menu]')); await tap(tutor.getByRole('menuitem', { name: 'Open' })); }
    else await tile('Short a').dblclick();
    await panel.getByRole('navigation', { name: 'Folder path' }).getByRole('button', { name: 'Short a' }).waitFor();
    assert.deepEqual(await names(), ['cat.jpg']);
    await tile('cat.jpg').locator('img').waitFor();
    await tap(tile('cat.jpg').locator('[data-upload-add]'));
    await student.waitForFunction(() => window.smokeReceived.some((m) => m.t === 'pic:add' && m.pic?.title === 'cat.jpg'));
    await panel.getByText('cat.jpg added to the board.').waitFor();

    // A file dropped from the computer lands in the open folder.
    await panel.evaluate(async (node, b64) => {
      const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
      const data = new DataTransfer();
      data.items.add(new File([bytes], 'hat.jpg', { type: 'image/jpeg' }));
      for (const type of ['dragenter', 'dragover', 'drop']) node.dispatchEvent(new DragEvent(type, { bubbles: true, cancelable: true, dataTransfer: data }));
    }, photo.toString('base64'));
    await panel.getByText('1 file added to Short a.').waitFor();
    assert.deepEqual(await names(), ['cat.jpg', 'hat.jpg']);

    // Rename with F2 (laptop) or the menu (iPad); delete with the Delete key or the menu.
    if (touch) { await tap(tile('hat.jpg').locator('[data-upload-menu]')); await tap(tutor.getByRole('menuitem', { name: 'Rename' })); }
    else { await tile('hat.jpg').click(); await tutor.keyboard.press('F2'); }
    const rename = panel.getByRole('textbox', { name: 'New name for hat.jpg' });
    await rename.waitFor();
    assert.equal(await rename.evaluate((input) => input.value.slice(input.selectionStart, input.selectionEnd)), 'hat'); // the extension stays
    await rename.fill('sun hat.jpg');
    await rename.press('Enter');
    await tile('sun hat.jpg').waitFor();
    if (touch) { await tap(tile('sun hat.jpg').locator('[data-upload-menu]')); await tap(tutor.getByRole('menuitem', { name: 'Delete' })); }
    else { await tile('sun hat.jpg').click(); await tutor.keyboard.press('Delete'); }
    await tap(tutor.locator('[data-confirm-delete]'));
    await panel.getByText('1 deleted.').waitFor();
    assert.deepEqual(await names(), ['cat.jpg']);
    await tutor.screenshot({ path: join(out, `${name}-folder.png`) });

    // Up to the top; the PDF opens as a worksheet.
    await tap(panel.getByRole('button', { name: 'Up one folder' }));
    await tile('CVC packet.pdf').waitFor();
    await tap(tile('CVC packet.pdf').locator('[data-upload-add]'));
    await tutor.waitForFunction(() => window.smokeReceived.some((m) => m.t === 'pic:add' && m.pic?.material === 'worksheet'), null, { timeout: 30_000 });
    await tutor.screenshot({ path: join(out, `${name}-worksheet.png`) });

    // Everything is still there after a reload (it lives in the account, not the lesson).
    const { items } = await uploads.list(`tutor-${name}`);
    assert.deepEqual(items.map((item) => item.name).sort(), ['CVC packet.pdf', 'Short a', 'cat.jpg', 'map.jpg']);
    assert.deepEqual(errors, [], 'page errors');
    results.push(name);
    await student.context().close();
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
