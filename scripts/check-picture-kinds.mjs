// Real-browser check of the Mouth cards | Word pictures switch in the tutor's picture library:
// on a laptop, a desktop and an iPad, the tutor flips between the two kinds, filters the word
// pictures by set, gives one of each to the student, and the choice is remembered.
// Same isolated setup as check-sound-pictures.mjs: in-memory services, real sockets.
// Usage: npm run build && node scripts/check-picture-kinds.mjs [--browser chrome|msedge|chromium] [--output DIR]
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

let browserName = 'chrome', output;
const args = process.argv.slice(2);
for (let i = 0; i < args.length; i += 1) {
  if (args[i] === '--browser') browserName = args[++i];
  else if (args[i] === '--output') output = args[++i];
  else throw new Error(`Unknown option: ${args[i]}`);
}
const root = fileURLToPath(new URL('../', import.meta.url));
assert(existsSync(join(root, 'dist/index.html')), 'Run npm run build first.');
const out = output ? resolve(output) : mkdtempSync(join(tmpdir(), 'mpt-picture-kinds-'));
mkdirSync(out, { recursive: true });

let realtime;
const pictures = Object.fromEntries(['beginWrite', 'add', 'get', 'isTutor'].map(m => [m, (...a) => realtime.pictures[m](...a)]));
// A few mouth-card fixtures beside the built-in word pictures, using the small test photo.
const bytes = readFileSync(join(root, 'src/whiteboard/fixtures/lip-biter-240.jpg'));
const mouthCards = ['Lip Popper', 'Lip Biter', 'Tongue Peeker', 'Snake Sound'].map((title, i) => ({ id: `mouth-${i + 1}`, title, collection: 'Mouth Pictures', w: 240, h: 240,
  sounds: [], regions: [{ id: 'mouth', name: 'Photo', kind: 'photo', x: 12, y: 48, w: 132, h: 152 }] }));
const mouthLibrary = { list: async () => mouthCards, image: async (id) => { const card = mouthCards.find((c) => c.id === id); return card ? { ...card, bytes } : null; } };
const app = createApp({ pictures, library: withStarterWorksheets(mouthLibrary), words: { bank: async () => ({ levels: [], words: {} }) } });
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
  { name: 'ipad-upright', viewport: { width: 820, height: 1180 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2,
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

    // The dock's Materials, then Pictures: the library opens on the mouth cards.
    await tap(tutor.getByRole('tab', { name: 'Materials' }).first());
    await tap(tutor.getByRole('radio', { name: 'Pictures' }).first());
    const shelf = tutor.locator('[data-shelf-library]').first();
    const kinds = shelf.getByRole('radiogroup', { name: 'Picture kind' });
    await kinds.waitFor();
    const ids = () => shelf.locator('[data-library-card]').evaluateAll((cards) => cards.map((c) => c.dataset.libraryCard));
    assert.equal(await kinds.getByRole('radio', { name: 'Mouth cards' }).getAttribute('aria-checked'), 'true');
    await shelf.locator('[data-library-card="mouth-1"]').waitFor();
    let shown = await ids();
    assert.deepEqual(shown, ['mouth-1', 'mouth-2', 'mouth-3', 'mouth-4'], `mouth view: ${shown}`);
    // One Add per mouth card, for the whole card: no Mouth / Diagram / Both / Card row.
    assert.equal(await shelf.getByRole('radiogroup', { name: 'Place as' }).count(), 0);
    assert.equal((await shelf.getByRole('button', { name: 'Add Lip Popper', exact: true }).textContent()).trim(), 'Add');
    await tutor.screenshot({ path: join(out, `${name}-mouth.png`) });
    await tap(shelf.getByRole('button', { name: 'Add Lip Popper', exact: true }));
    await student.waitForFunction(() => window.smokeReceived.some((m) => m.t === 'pic:add' && m.pic?.library === 'mouth-1'));

    // Word pictures: only the drawings, with a chip for each teaching set.
    await tap(kinds.getByRole('radio', { name: 'Word pictures' }));
    await shelf.locator('[data-library-card="sound-apple"]').waitFor();
    shown = await ids();
    assert(shown.length > 100 && shown.every((id) => id.startsWith('sound-')), `word view: ${shown.length}`);
    assert.equal(await shelf.getByRole('radiogroup', { name: 'Place as' }).count(), 0);
    const sets = shelf.getByRole('radiogroup', { name: 'Word picture sets' });
    assert.deepEqual(await sets.getByRole('radio').allTextContents(), ['All', 'Letter keywords', 'Short vowel words', 'Digraphs', 'Blends', 'Magic e', 'Vowel teams', 'R-controlled vowels']);
    await tap(sets.getByRole('radio', { name: 'Digraphs' }));
    await tutor.waitForTimeout(200);
    shown = await ids();
    assert.equal(shown.length, 12, `digraphs: ${shown}`);
    assert.equal(await tutor.evaluate(() => localStorage.getItem('mpt.teacher.pictureKind')), 'words');
    await shelf.locator('[data-library-card="sound-ship"]').scrollIntoViewIfNeeded();
    await shelf.locator('[data-library-card="sound-ship"] img').waitFor();
    await tutor.screenshot({ path: join(out, `${name}-words.png`) });

    // Put ship on the board and give another digraph straight to the student.
    await tap(shelf.locator('[data-library-card="sound-ship"]').getByRole('button', { name: 'Add ship', exact: true }));
    await student.waitForFunction(() => window.smokeReceived.some((m) => m.t === 'pic:add' && m.pic?.library === 'sound-ship'));
    const other = shown.find((id) => id !== 'sound-ship');
    await tap(shelf.locator(`[data-library-card="${other}"]`).locator('[data-card-give]'));
    await student.waitForFunction((id) => window.smokeReceived.some((m) => m.t === 'pic:add' && m.pic?.library === id), other);

    // See all opens on the kind used last; switching back gives a mouth card.
    await tap(tutor.locator('[data-browse-all]').first());
    const dialog = tutor.getByRole('dialog').last();
    const dialogKinds = dialog.getByRole('radiogroup', { name: 'Picture kind' });
    await dialogKinds.waitFor();
    assert.equal(await dialogKinds.getByRole('radio', { name: 'Word pictures' }).getAttribute('aria-checked'), 'true');
    await tap(dialogKinds.getByRole('radio', { name: 'Mouth cards' }));
    await dialog.locator('[data-library-card="mouth-2"]').waitFor();
    assert.equal(await dialog.locator('[data-library-card^="sound-"]').count(), 0);
    await tap(dialog.locator('[data-library-card="mouth-2"]').locator('[data-card-give]'));
    await student.waitForFunction(() => window.smokeReceived.some((m) => m.t === 'pic:add' && m.pic?.library === 'mouth-2'));
    assert.equal(await tutor.evaluate(() => localStorage.getItem('mpt.teacher.pictureKind')), 'mouth');
    await tutor.screenshot({ path: join(out, `${name}-dialog.png`) });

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
