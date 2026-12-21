// Real-browser check of the ready-made lessons: Included lessons lists them, "Use this lesson"
// opens the tutor's copy in the classroom, each step loads its tiles and sound boxes, and This
// lesson offers the step's mouth card, word pictures, starter worksheet and game in one tap.
// The classroom's Lesson plans list opens one too. Memory adapters only: no database or cloud.
// Run after npm run build: node scripts/check-ready-lessons.mjs [--browser msedge] [--output DIR]
import assert from 'node:assert/strict';
import http from 'node:http';
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import { createApp } from '../server/index.js';
import { attachRealtime } from '../server/realtime.js';
import { memoryLessons } from '../server/lessons/lessonFixtures.js';
import { withStarterLessons } from '../server/starterLessons/index.js';
import { withStarterWorksheets } from '../server/starterWorksheets/index.js';

const args = process.argv.slice(2);
const channel = args.includes('--browser') ? args[args.indexOf('--browser') + 1] : undefined;
const root = fileURLToPath(new URL('../', import.meta.url));
const out = args.includes('--output') ? resolve(args[args.indexOf('--output') + 1]) : mkdtempSync(join(tmpdir(), 'mpt-ready-lessons-'));
mkdirSync(out, { recursive: true });
const report = { cases: [], pageErrors: [] };

const templates = withStarterLessons(null);
const owners = new Set(['owner-a', 'owner-b']);
const { lessons } = memoryLessons({ templates, ownerExists: async (owner) => owners.has(owner) });
const accounts = { clientId: null, tutorFor: async (token) => {
  const id = token === 'cookie-a' ? 'owner-a' : token === 'cookie-b' ? 'owner-b' : null;
  return id ? { id, name: id, email: `${id}@example.test`, roles: ['owner'], picture: '', subscription: null } : null;
} };
// One mouth card in the cloud library, as the live library has them.
const photo = readFileSync(join(root, 'src/whiteboard/fixtures/lip-biter-240.jpg'));
const mouth = { id: 'phoneme-short-a', title: 'Short A Sound', sounds: ['a'], ipa: 'æ', collection: 'Phoneme Articulation', kind: 'phoneme', w: 240, h: 240, regions: [] };
const library = withStarterWorksheets({ list: async () => [mouth], image: async (id) => (id === mouth.id ? { ...mouth, bytes: photo } : null) });

let server, realtime, browser;
const connections = new Set(), origins = new Set();
const pictures = Object.fromEntries(['beginWrite', 'add', 'get', 'isTutor'].map((method) => [method, (...a) => realtime.pictures[method](...a)]));
const app = createApp({ accounts, templates, lessons, pictures, library });
server = http.createServer(app);
server.on('connection', (socket) => { connections.add(socket); socket.once('close', () => connections.delete(socket)); });
realtime = attachRealtime(server, { allowedOrigins: origins, maxRoomsPerIp: 100, canStartLesson: async () => ({ ok: true }) });
await new Promise((done) => server.listen(0, '127.0.0.1', done));
const base = `http://127.0.0.1:${server.address().port}`;
origins.add(base);

async function check(name, page, action) {
  const item = { name };
  report.cases.push(item);
  try { Object.assign(item, await action()); item.passed = true; }
  catch (error) { item.passed = false; item.error = error.stack; await page.screenshot({ path: join(out, `failure-${report.cases.length}.png`) }).catch(() => {}); }
  writeFileSync(join(out, 'report.json'), JSON.stringify(report, null, 2));
  console.log(JSON.stringify({ name, passed: item.passed }));
  if (!item.passed) throw new Error(item.error);
}
async function instrument(page) {
  page.on('pageerror', (error) => report.pageErrors.push(error.message));
  await page.addInitScript(() => {
    window.lessonSent = []; window.lessonReceived = [];
    const Native = window.WebSocket;
    window.WebSocket = class extends Native {
      constructor(...a) { super(...a); this.addEventListener('message', (event) => { try { window.lessonReceived.push(JSON.parse(event.data)); } catch { /* not JSON */ } }); }
      send(data) { try { window.lessonSent.push(JSON.parse(data)); } catch { /* not JSON */ } super.send(data); }
    };
  });
}
const liveRoom = async (page) => realtime.rooms.get(await page.evaluate(() => window.lessonReceived.find((msg) => msg.t === 'room').code));
const until = async (test, message, timeout = 15000) => { const end = Date.now() + timeout; while (Date.now() < end) { if (await test()) return; await new Promise((done) => setTimeout(done, 50)); } assert.fail(message); };
const row = (page) => page.locator('[data-this-lesson-row]').first();
async function closeGuide(page) {
  const guide = page.locator('[data-tutor-guide]');
  if (await guide.getAttribute('data-state') === 'open') await guide.getByRole('button', { name: 'Close tutor guide', exact: true }).click();
  await page.waitForFunction(() => document.querySelector('[data-tutor-guide]')?.getAttribute('data-state') === 'closed');
}
const step = (page, n) => row(page).locator('[data-lesson-item="step"]').nth(n);

try {
  browser = await chromium.launch({ headless: true, ...(channel ? { channel } : {}) });
  const viewport = { width: 1440, height: 900 };
  const tutorContext = await browser.newContext({ viewport }), studentContext = await browser.newContext({ viewport }), secondContext = await browser.newContext({ viewport });
  await tutorContext.addCookies([{ name: 'mpt_session', value: 'cookie-a', url: base, httpOnly: true, sameSite: 'Lax' }]);
  await secondContext.addCookies([{ name: 'mpt_session', value: 'cookie-b', url: base, httpOnly: true, sameSite: 'Lax' }]);
  const tutor = await tutorContext.newPage(), student = await studentContext.newPage(), second = await secondContext.newPage();
  for (const page of [tutor, student, second]) await instrument(page);
  let room;

  await check('Included lessons lists all 14 ready-made lessons in teaching order', tutor, async () => {
    await tutor.goto(`${base}/lessons`);
    const included = tutor.getByRole('region', { name: 'Included lessons', exact: true });
    await included.getByRole('heading', { name: 'Short a: cat, map, bag', exact: true }).waitFor();
    const titles = await included.locator('h3').allInnerTexts();
    assert.equal(titles.length, 14);
    assert.equal(titles.at(-1), 'Bossy r: car, fork, bird, turtle');
    await tutor.screenshot({ path: join(out, 'included-lessons.png'), fullPage: true });
    return { lessons: titles.length };
  });

  await check('Use this lesson opens the copy in the classroom with step 1 loaded', tutor, async () => {
    const card = tutor.locator('article', { has: tutor.getByRole('heading', { name: 'Short a: cat, map, bag', exact: true }) });
    await card.getByRole('button', { name: 'Use this lesson', exact: true }).click();
    await tutor.waitForURL(/\/whiteboard\/teach\?lesson=/);
    await tutor.waitForFunction(() => document.querySelectorAll('[data-letter-tile]').length === 9);
    room = await liveRoom(tutor);
    assert.deepEqual([...room.board.tiles.values()].map((tile) => tile.text), 'a m s t p c h b g'.split(' '));
    await student.goto(`${base}/whiteboard/${room.code}`);
    await tutor.waitForFunction(() => window.lessonReceived.some((msg) => msg.t === 'presence' && msg.student));
    return { tiles: 9 };
  });

  await check('Warm up offers the mouth card and keyword picture, one tap each', tutor, async () => {
    await closeGuide(tutor);
    await row(tutor).locator('[data-lesson-item="mouth"]').waitFor();
    assert.equal(await row(tutor).locator('[data-lesson-item="mouth"]').getAttribute('aria-label'), 'Add the mouth card Short A Sound');
    await tutor.waitForFunction(() => document.querySelector('[data-this-lesson-row]')?.querySelectorAll('[data-lesson-item="card"]').length === 1);
    await row(tutor).locator('[data-lesson-item="mouth"]').click();
    await until(() => [...room.pictures.values()].some((p) => p.library === mouth.id), 'The mouth card reaches the room');
    await row(tutor).locator('[data-lesson-item="card"]').click();
    await until(() => [...room.pictures.values()].some((p) => p.library === 'sound-apple'), 'The keyword picture reaches the room');
    await tutor.screenshot({ path: join(out, 'warm-up.png') });
    return { mouthCard: true, keywordPicture: true };
  });

  await check('Build words loads its tile bank, 3 sound boxes and 7 word pictures', tutor, async () => {
    await step(tutor, 1).click();
    await until(() => room.board.boxes === 3 && room.board.tiles.size === 11, 'Build loads 11 tiles and 3 boxes');
    await tutor.waitForFunction(() => document.querySelector('[data-this-lesson-row]')?.querySelectorAll('[data-lesson-item="card"]').length === 7);
    await student.waitForFunction(() => document.querySelectorAll('[data-letter-tile]').length === 11);
    return { tiles: 11, boxes: 3, pictures: 7 };
  });

  await check('Dictation gives sound boxes and no answer tiles; the words stay private', tutor, async () => {
    await step(tutor, 2).click();
    await until(() => room.board.boxes === 3 && room.board.tiles.size === 0, 'Dictation has boxes and no tiles');
    const seen = await student.evaluate(() => JSON.stringify(window.lessonReceived) + document.body.textContent);
    for (const secret of ['Sam has a fat cat', 'Model: Show the mouth card', 'cab']) assert(!seen.includes(secret), `Student must not see ${secret}`);
    return { boxes: 3, privateWords: true };
  });

  await check('Worksheet step opens the starter worksheet in one tap', tutor, async () => {
    await step(tutor, 3).click();
    const sheet = row(tutor).locator('[data-lesson-item="worksheet"]');
    await sheet.waitFor();
    assert.equal(await sheet.getAttribute('aria-label'), 'Open the worksheet Short a words');
    await sheet.click();
    await until(() => ['starter-short-a-1', 'starter-short-a-2'].every((id) => [...room.pictures.values()].some((p) => p.library === id)), 'Both worksheet pages join the lesson');
    await tutor.locator('[data-worksheet-pane], #tutor-picture-library').first().waitFor({ state: 'visible' });
    await tutor.screenshot({ path: join(out, 'worksheet.png') });
    const close = tutor.getByRole('button', { name: 'Close worksheet', exact: true });
    if (await close.isVisible()) await close.click(); else await tutor.keyboard.press('Escape');
    return { pages: 2 };
  });

  await check('Game step starts Phoneme Pop in one tap', tutor, async () => {
    await step(tutor, 4).click();
    const game = row(tutor).locator('[data-lesson-item="game"]');
    await game.waitFor();
    assert.equal(await game.getAttribute('aria-label'), 'Start Phoneme Pop');
    await game.click();
    await tutor.waitForFunction(() => window.lessonSent.some((msg) => msg.t === 'game' && msg.game?.kind === 'phoneme'));
    await student.waitForFunction(() => window.lessonReceived.some((msg) => msg.game?.kind === 'phoneme'));
    await tutor.screenshot({ path: join(out, 'game.png') });
    return { started: 'phoneme' };
  });

  await check('Lesson plans in the classroom opens a ready-made lesson in one tap, and its ladder game starts with the lesson chain', second, async () => {
    await second.goto(`${base}/whiteboard/teach`);
    await second.waitForFunction(() => window.lessonReceived.some((msg) => msg.t === 'room'));
    const open = second.locator('[data-dock-lesson]').first();
    await open.click();
    const ready = second.locator('[data-ready-lesson="ready-digraphs-sh-ch-th"]');
    await ready.waitFor();
    await second.screenshot({ path: join(out, 'lesson-plans.png') });
    await ready.click();
    await second.waitForFunction(() => document.querySelectorAll('[data-letter-tile]').length === 8);
    const live = await liveRoom(second);
    assert.deepEqual([...live.board.tiles.values()].map((tile) => tile.text), 'sh ch th a e i o u'.split(' '));
    // The tutor guide offers the step's game too; go to the last step and start it there.
    const panel = second.getByRole('region', { name: 'Prepared lesson', exact: true });
    await panel.getByRole('combobox', { name: 'Lesson activity', exact: true }).selectOption('4');
    await panel.getByRole('button', { name: 'Activity page is open', exact: true }).waitFor();
    await panel.locator('[data-step-tool="game"]').click();
    await second.waitForFunction(() => window.lessonSent.some((msg) => msg.t === 'game' && msg.game?.chain === 'ship'));
    return { tiles: 8, ladderChain: 'ship' };
  });
  assert.deepEqual(report.pageErrors, [], 'No page errors');
  console.log(`All ${report.cases.length} checks passed. Screenshots in ${out}`);
} finally {
  await browser?.close();
  realtime?.close?.();
  for (const socket of connections) socket.destroy();
  await new Promise((done) => server.close(done));
}
