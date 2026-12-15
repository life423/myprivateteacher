import assert from 'node:assert/strict';
import http from 'node:http';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium, expect, firefox, webkit } from '@playwright/test';
import { createApp } from '../server/index.js';
import { attachRealtime } from '../server/realtime.js';
import { DEFAULT_HAND_SIZE, HAND_SCALES } from '../shared/handSizes.js';
import { WORD_BANK, WORD_LEVELS } from '../server/wordBank.js';

// Isolated smoke coverage: real browser, HTTP upload, tutor/student sockets, and
// in-memory fixture services. Only the explicit Relay call uses an external service.
let dev = false, browserName = 'chrome', studentBrowser, output, caseFilter = '';
const args = process.argv.slice(2);
for (let index = 0; index < args.length; index += 1) {
  if (args[index] === '--dev') dev = true;
  else if (args[index] === '--student-browser') studentBrowser = args[++index];
  else if (args[index] === '--browser') browserName = args[++index];
  else if (args[index] === '--output') output = args[++index];
  else if (args[index] === '--filter') caseFilter = args[++index];
  else if (args[index] === '--help') {
    console.log('Usage: node scripts/check-whiteboard.mjs [--dev] [--browser chrome|chromium|webkit|msedge|firefox] [--student-browser chrome|msedge|firefox] [--output DIRECTORY] [--filter CASE-NAME-SUBSTRING]');
    process.exit(0);
  } else throw new Error(`Unknown option: ${args[index]}`);
}
const layoutCase = 'Camera corners and teaching shortcuts';
assert(['chrome', 'chromium', 'webkit', 'msedge', 'firefox'].includes(browserName), 'Unsupported browser');
if (studentBrowser || ['msedge', 'firefox'].includes(browserName)) {
  assert(browserName !== 'webkit' && (!studentBrowser || ['chrome', 'msedge', 'firefox'].includes(studentBrowser)));
  assert(!caseFilter || layoutCase.includes(caseFilter), 'Use the camera and shortcuts scenario for paired desktop browsers');
  caseFilter = layoutCase;
}
const root = fileURLToPath(new URL('../', import.meta.url));
assert(dev || existsSync(join(root, 'dist/index.html')), 'Run npm run build first, or pass --dev.');
const out = output ? resolve(output) : mkdtempSync(join(tmpdir(), 'mpt-whiteboard-'));
mkdirSync(out, { recursive: true });
const report = { browser: browserName, studentBrowser: studentBrowser || browserName, frontend: dev ? 'isolated Vite' : 'production build', fixtureServices: true,
  caseFilter: caseFilter || null, realWebSockets: true, cloudServices: false, actualUserSession: false, cases: [], pageErrors: [],
  limitations: ['Chrome, Edge and Firefox use simulated devices. WebKit uses stand-in tracks for layout only. Physical devices, Google sign-in, billing and cloud storage are not exercised.'] };
let server, vite, realtime, browser, peerBrowser, devTransport;
const pause = ms => new Promise(resolve => setTimeout(resolve, ms));

function launchBrowser(name) {
  if (name === 'webkit') return webkit.launch();
  if (name === 'firefox') return firefox.launch({
    firefoxUserPrefs: { 'media.navigator.streams.fake': true, 'media.navigator.permission.disabled': true },
  });
  return chromium.launch({
    channel: name === 'chromium' ? undefined : name,
    args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'],
  });
}

async function start() {
  const allowedOrigins = new Set();
  const pictures = Object.fromEntries(['beginWrite', 'add', 'get', 'isTutor'].map(method => [method, (...args) => realtime.pictures[method](...args)]));
  // Populate the real Materials components without a database or external images.
  // Every card is explicitly a smoke fixture, using the existing small test photo.
  const bytes = readFileSync(join(root, 'src/whiteboard/fixtures/lip-biter-240.jpg'));
  const cards = Array.from({ length: 28 }, (_, index) => ({ id: `smoke-card-${index + 1}`,
    title: `Smoke card ${String(index + 1).padStart(2, '0')}`, collection: 'Smoke fixtures', w: 240, h: 240,
    regions: [{ id: 'mouth', name: 'Photo', kind: 'photo', x: 12, y: 48, w: 132, h: 152 }] }));
  const words = Object.fromEntries(WORD_LEVELS.map(({ level }) => [level,
    WORD_BANK.filter(item => item.level === level).map(({ word, phonemes, display }) => ({ word, phonemes, display }))]));
  const bank = { levels: WORD_LEVELS.map(item => ({ ...item, count: words[item.level].length })), words };
  const app = createApp({ pictures,
    library: { list: async () => cards, image: async id => { const card = cards.find(item => item.id === id); return card ? { ...card, bytes } : null; } },
    words: { bank: async () => bank } });
  if (dev) {
    const { createServer } = await import('vite');
    const { default: config } = await import('../vite.config.js');
    // Vite's module client still opens a transport with HMR disabled. Give it its
    // own ephemeral socket rather than sharing the app's authenticated /ws route.
    devTransport = http.createServer();
    await new Promise((done, fail) => { devTransport.once('error', fail); devTransport.listen(0, '127.0.0.1', done); });
    vite = await createServer({ ...config, root, configFile: false, cacheDir: join(out, 'vite-cache'),
      server: { ...config.server, middlewareMode: true, hmr: false, ws: { server: devTransport, host: '127.0.0.1', clientPort: devTransport.address().port }, proxy: undefined }, appType: 'spa' });
  }
  server = http.createServer(dev ? (request, response) => {
    if (/^\/(?:api|auth)(?:\/|$)|^\/healthz(?:\?|$)/.test(request.url || '')) app(request, response);
    else vite.middlewares(request, response, () => { response.statusCode = 404; response.end('Not found'); });
  } : app);
  // Only an explicit relay test may contact an external media service. The
  // browser gets the app's short-lived login, never the server secret.
  let turn;
  if (caseFilter === 'Relay call') {
    assert(!dev && browserName === 'chrome', 'Use the built app and Chrome for Relay call');
    const { MPT_TEST_TURN_HOST: host, MPT_TEST_TURN_SECRET: secret } = process.env;
    delete process.env.MPT_TEST_TURN_SECRET;
    assert(host && secret, 'Relay call requires MPT_TEST_TURN_HOST and MPT_TEST_TURN_SECRET');
    turn = { host, secret, tls: process.env.MPT_TEST_TURN_TLS === 'true' };
    report.cloudServices = true;
  }
  realtime = attachRealtime(server, { allowedOrigins, turn, canStartLesson: async () => ({ ok: true }) });
  await new Promise((done, fail) => { server.once('error', fail); server.listen(0, '127.0.0.1', done); });
  const base = `http://127.0.0.1:${server.address().port}`;
  allowedOrigins.add(base);
  browser = await launchBrowser(browserName);
  if (studentBrowser) peerBrowser = await launchBrowser(studentBrowser);
  return base;
}

async function instrument(page) {
  page.on('pageerror', error => report.pageErrors.push(error.message));
  await page.addInitScript(() => {
    window.smokeSent = []; window.smokeReceived = [];
    const Peer = window.RTCPeerConnection;
    if (Peer) window.RTCPeerConnection = class extends Peer {
      constructor(...args) { super(...args); window.connection = this; }
    };
    document.addEventListener('pointerdown', event => { window.smokePointerId = event.pointerId; }, true);
    const Native = window.WebSocket;
    window.WebSocket = class extends Native {
      constructor(...args) { super(...args); if (this.url.endsWith('/ws')) window.smokeSocket = this; this.addEventListener('message', event => { try { window.smokeReceived.push(JSON.parse(event.data)); } catch {} }); }
      send(data) { try { window.smokeSent.push(JSON.parse(data)); } catch {} super.send(data); }
    };
  });
}
async function session(base, mobile, studentViewport) {
  const context = await browser.newContext({ viewport: mobile ? { width: 393, height: 852 } : { width: 1440, height: 900 }, hasTouch: mobile, isMobile: mobile });
  context.setDefaultTimeout(12_000);
  const tutor = await context.newPage();
  const student = peerBrowser ? await peerBrowser.newPage({ viewport: { width: 1440, height: 900 } }) : await context.newPage();
  student.setDefaultTimeout(12_000);
  if (studentViewport) {
    await tutor.setViewportSize({ width: 1440, height: 900 });
    await student.setViewportSize(studentViewport);
  }
  await instrument(tutor); await instrument(student);
  await tutor.goto(`${base}/whiteboard/teach`);
  await tutor.waitForFunction(() => window.smokeReceived.some(message => message.t === 'room'));
  const code = await tutor.evaluate(() => window.smokeReceived.find(message => message.t === 'room').code);
  await student.goto(`${base}/whiteboard/${code}`);
  await tutor.waitForFunction(() => window.smokeReceived.some(message => message.t === 'presence' && message.student));
  for (const page of [tutor, student]) for (const button of await page.getByRole('button', { name: 'Close this message', exact: true }).all()) if (await button.isVisible()) await button.click();
  await tutor.bringToFront();
  return { context, tutor, student, mobile, cdp: mobile && browserName !== 'webkit' ? await context.newCDPSession(tutor) : null };
}
async function point(page, x, y) {
  return page.evaluate(({ x, y }) => { const svg = document.querySelector('[data-board-surface] > svg[role="img"]'); const p = new DOMPoint(x, y).matrixTransform(svg.getScreenCTM()); return { x: p.x, y: p.y }; }, { x, y });
}
async function drag(session, start, end) {
  return dragOnPage(session.tutor, session.cdp, start, end);
}
async function dragOnPage(page, cdp, start, end) {
  if (cdp) {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ ...start, id: 1 }] });
    for (let n = 1; n <= 8; n += 1) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: start.x + (end.x - start.x) * n / 8, y: start.y + (end.y - start.y) * n / 8, id: 1 }] });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  } else {
    await page.mouse.move(start.x, start.y); await page.mouse.down();
    await page.mouse.move(end.x, end.y, { steps: 8 }); await page.mouse.up();
  }
}
async function check(session, name, action, page = session.tutor) {
  if (caseFilter && !name.includes(caseFilter)) return;
  const item = { viewport: session.mobile ? 'phone' : 'desktop', name };
  report.cases.push(item);
  try { Object.assign(item, await action()); item.passed = true; }
  catch (error) {
    item.passed = false; item.error = error.stack; item.scrollCheckpoint = session.scrollCheckpoint;
    if (session.cdp) item.cdpMetrics = await session.cdp.send('Page.getLayoutMetrics').catch(()=>null);
    item.scrollGeometry = await page.evaluate(() => [...document.querySelectorAll('[data-materials-workspace] section[aria-label=Materials], [data-materials-scroll]')].map(element => ({tag:element.tagName,owner:element.hasAttribute('data-materials-scroll'),clientHeight:element.clientHeight,scrollHeight:element.scrollHeight,scrollTop:element.scrollTop,overflow:getComputedStyle(element).overflowY,bounds:element.getBoundingClientRect().toJSON()}))).catch(()=>null);
    await page.screenshot({ path: join(out, `failure-${report.cases.length}.png`) }).catch(() => {});
    writeFileSync(join(out, `failure-${report.cases.length}.json`), JSON.stringify(item,null,2));
  }
}
async function countOnBoth(session, selector, count) {
  for (const page of [session.tutor, session.student]) await page.waitForFunction(({ selector, count }) => document.querySelectorAll(selector).length === count, { selector, count });
}
async function activate(session, locator) {
  if (session.mobile && browserName !== 'webkit') await locator.tap();
  else await locator.click();
}
async function settleSheet(page) {
  // Read final geometry after the user's height transition, including screenshots.
  await page.locator('[data-panel-sheet]').evaluate(async element => {
    await new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)));
    await Promise.all(element.getAnimations().map(animation => animation.finished.catch(() => {})));
  });
}
async function sidebarGeometry(page) {
  return page.evaluate(() => {
    const sheet = document.querySelector('[data-panel-sheet]');
    const bounds = sheet.getBoundingClientRect();
    const content = sheet.querySelector('[data-materials-scroll]');
    const contentBounds = content.getBoundingClientRect();
    const board = document.querySelector('[data-board-surface]').getBoundingClientRect();
    const surface = document.querySelector('[data-board-surface]');
    const paper = surface.querySelector('svg rect.fill-white[rx="20"]')?.getBoundingClientRect() || board;
    let clearBoardTarget = null;
    // Locate an actual unobscured 44px square on the visible paper, not a fixed
    // point which may legitimately be occupied by the repositioned video controls.
    for (let y = Math.max(board.top, paper.top) + 22; y <= Math.min(board.bottom, paper.bottom) - 22 && !clearBoardTarget; y += 22) {
      for (let x = Math.max(board.left, paper.left) + 22; x <= Math.min(board.right, paper.right, bounds.left) - 22; x += 22) {
        if ([-21, 0, 21].every(dx => [-21, 0, 21].every(dy => document.elementFromPoint(x + dx, y + dy)?.closest('[data-board-surface]') === surface))) {
          clearBoardTarget = { x, y, width: 44, height: 44 };
          break;
        }
      }
    }
    const ownsPoint = (element, x, y) => Boolean(element.contains(document.elementFromPoint(x, y)));
    const action = element => {
      const r = element.getBoundingClientRect();
      return { label: element.getAttribute('aria-label') || element.textContent.trim(), x: r.x, y: r.y, width: r.width, height: r.height,
        reachable: ownsPoint(element, r.x + r.width / 2, r.y + r.height / 2) };
    };
    const video = document.querySelector('aside[aria-label="Video call"]');
    const tools = document.querySelector('button[aria-label="Show drawing tools"]');
    return { sheet: { x: bounds.x, y: bounds.y, width: bounds.width, height: bounds.height },
      contentHeight: content.clientHeight,
      contentBottomReachable: ownsPoint(content, contentBounds.x + contentBounds.width / 2, contentBounds.bottom - 6),
      board: { x: board.x, y: board.y, width: board.width, height: board.height },
      boardHitAvailable: Boolean(clearBoardTarget), clearBoardTarget,
      videoActions: [...video.querySelectorAll('button')].filter(button => button.getBoundingClientRect().height > 0).map(action),
      tools: tools && tools.getBoundingClientRect().height > 0 ? action(tools) : null,
      viewportWidth: innerWidth, viewportHeight: innerHeight };
  });
}
function assertNoSidebarOverlap(geometry) {
  assert(geometry.contentBottomReachable, 'The board footer must not cover the Materials scroller');
  for (const control of [...geometry.videoActions, ...(geometry.tools ? [geometry.tools] : [])]) {
    assert(control.reachable, `${control.label} must receive a click at its visible center`);
    assert(control.x >= -1 && control.y >= -1 && control.x + control.width <= geometry.viewportWidth + 1 && control.y + control.height <= geometry.viewportHeight + 1, `${control.label} must fit in the viewport`);
  }
}
async function dismissLibrary(page) {
  const drawer = page.locator('#tutor-picture-library');
  await drawer.getByRole('button', { name: 'Close', exact: true }).click();
  await expect(drawer.locator('[data-library-view]')).toHaveCount(0);
}
async function materials(page, tab) {
  const back = page.locator('[data-materials-workspace]').getByRole('button', { name: 'Return to materials', exact: true });
  if (await back.isVisible()) await back.click();
  if (!await page.getByRole('tab', { name: tab, exact: true }).isVisible()) await page.getByRole('button', { name: 'Materials', exact: true }).click();
  await page.getByRole('tab', { name: tab, exact: true }).click();
}

function lessonSizes(mobile) {
  return mobile
    ? [[320, 568], [352, 760], [353, 760], [360, 800], [375, 667], [393, 852], [430, 932], [449, 900],
       [568, 320], [667, 375], [740, 390], [844, 390], [600, 960], [768, 1024], [820, 1180], [1024, 768]]
    : [[1024, 720], [1280, 800], [1440, 900], [1920, 1080], [2560, 1440]];
}

async function checkSoundBoxView(room) {
  const { tutor, student, mobile } = room;
  const sizes = lessonSizes(mobile);
  const selectCount = async count => {
    await tutor.getByRole('group', { name: 'Sound boxes', exact: true }).getByRole('button', { name: String(count), exact: true }).click();
    await countOnBoth(room, '[data-sound-box]', count);
    await student.bringToFront();
  };
  const verify = async (page, count) => {
    // A rotation can replace the stage. Check the rendered row after layout
    // settles, including WebKit's delayed update of the SVG viewBox.
    await page.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))));
    await expect(async () => {
      const result = await page.locator('[data-board-surface]').evaluate(surface => {
        const board = surface.getBoundingClientRect();
        const boxes = [...surface.querySelectorAll('[data-sound-box]')].map(box => box.getBoundingClientRect());
        return {
          margin: Math.round(Math.min(boxes[0].left - board.left, board.right - boxes.at(-1).right)),
          spacing: boxes[1].left - boxes[0].left,
          above: boxes[0].top - board.top, below: board.bottom - boxes[0].bottom,
          visibleCounters: surface.querySelectorAll('[data-sound-counter]:not([aria-hidden])').length,
          reachable: boxes.every(r => surface.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2))),
        };
      });
      const at = JSON.stringify({ ...page.viewportSize(), count, ...result });
      assert(result.margin >= 8 && result.above >= 0 && result.below >= 0, `Clipped sound boxes at ${at}`);
      assert.equal(result.visibleCounters, count, `Inaccessible sound counters at ${at}`);
      assert(result.reachable, `Covered sound box at ${at}`);
      assert(result.spacing >= 43.99, `Overlapping touch targets at ${at}`);
    }).toPass({ timeout: 2500, intervals: [100, 250] });
  };
  await tutor.getByRole('button', { name: 'Lesson controls', exact: true }).click();
  await tutor.getByRole('switch', { name: 'Student tools', exact: true }).click();
  await tutor.keyboard.press('Escape');
  for (const count of [3, 5, 2, 4]) {
    await selectCount(count);
    await verify(student, count);
    for (const [width, height] of sizes) {
      await student.setViewportSize({ width, height });
      await verify(student, count);
      if (count === 5 || width === 393) await student.screenshot({ path: join(out, `boxes-${count}-${width}x${height}.png`) });
    }
    if (mobile) {
      await student.setViewportSize({ width: 393, height: 852 });
      await verify(student, count);
      await activate(room, student.getByRole('button', { name: 'Focus mode', exact: true }));
      await verify(student, count);
      await activate(room, student.getByRole('button', { name: 'Exit focus', exact: true }));
      await verify(student, count);
    }
  }
  if (mobile) {
    await selectCount(5);
    await student.reload();
    await countOnBoth(room, '[data-sound-box]', 5);
    await verify(student, 5);
    for (const index of [0, 4]) {
      const rect = await student.locator(`[data-sound-box="${index}"]`).boundingBox();
      const x = rect.x + rect.width / 2, y = rect.y + rect.height / 2;
      if (room.cdp) await student.touchscreen.tap(x, y);
      else await student.mouse.click(x, y);
      await tutor.locator(`[data-sound-box="${index}"][data-sound-pressed="true"]`).waitFor();
    }
    await tutor.setViewportSize({ width: 375, height: 667 });
    await tutor.bringToFront();
    await verify(tutor, 5);
  }
  return { sizes, counts: [2, 3, 4, 5] };
}

async function checkStudentControls(room) {
  const { tutor, student, mobile } = room;
  const button = name => student.getByRole('button', { name, exact: true });
  const leave = button('Leave');
  const dialog = student.getByRole('dialog', { name: 'Leave this lesson?' });
  const sizes = lessonSizes(mobile);
  await materials(tutor, 'Pictures');
  await tutor.locator('input[type="file"][accept="image/*"]').first().setInputFiles(join(root, 'src/whiteboard/fixtures/lip-biter-240.jpg'));
  await countOnBoth(room, '[data-picture-piece]', 1);
  await tutor.getByRole('button', { name: 'Lesson controls', exact: true }).click();
  await tutor.getByRole('switch', { name: 'Student tools', exact: true }).click();
  await tutor.keyboard.press('Escape');
  await student.bringToFront();
  await student.getByText(/Your tutor turned on your tools/).waitFor({ state: 'hidden' });
  assert.equal(await button('Lesson controls').count(), 0);
  const checkFooter = async () => {
    const problems = await student.locator('[data-board-footer]').evaluate(footer => {
      const buttons = [...footer.querySelectorAll('button')];
      const invalid = buttons.filter(element => {
        const r = element.getBoundingClientRect();
        const hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
        return r.width < 44 || r.height < 44 || r.left < 0 || r.right > innerWidth || !element.contains(hit);
      });
      const errors = invalid.map(el => el.getAttribute('aria-label'));
      if (footer.scrollWidth > footer.clientWidth + 1 || document.documentElement.scrollWidth > innerWidth) errors.push('overflow');
      if (!footer.querySelector('[data-board-fit] + [data-board-focus]')) errors.push('Focus position');
      return errors;
    });
    assert.deepEqual(problems, [], JSON.stringify(student.viewportSize()));
  };
  for (const [width, height] of sizes) {
    await student.setViewportSize({ width, height });
    await student.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    await leave.waitFor();
    await checkFooter();
    if (width === 320 || width === 393) {
      await activate(room, student.getByRole('button', { name: /^Board layers/ }));
      const panel = await student.getByRole('region', { name: 'Board layers' }).boundingBox();
      assert(panel.x >= 0 && panel.x + panel.width <= width, 'Layers must fit inside the phone');
      await activate(room, button('Close layers'));
    }
    await student.screenshot({ path: join(out, `student-footer-${width}x${height}.png`) });
    if (mobile) await activate(room, button('Focus mode'));
    else await button('Focus mode').press('Enter');
    await button('Exit focus').waitFor();
    assert.equal(await leave.isVisible(), false);
    await checkFooter();
    if (width === 320) await student.screenshot({ path: join(out, 'student-focus-320.png') });
    await activate(room, button('Exit focus'));
    await activate(room, leave);
    await dialog.waitFor();
    assert(await button('Stay').evaluate(el => document.activeElement === el));
    if ([320, 393, 740, 768, 1440].includes(width)) await student.screenshot({ path: join(out, `student-leave-${width}.png`) });
    await activate(room, button('Stay'));
    await dialog.waitFor({ state: 'hidden' });
    assert.equal(await student.evaluate(() => window.smokeSent.some(m => m.t === 'leave')), false);
  }
  await leave.press('Enter');
  await dialog.waitFor();
  await student.keyboard.press('Escape');
  await dialog.waitFor({ state: 'hidden' });
  assert(await leave.evaluate(el => document.activeElement === el));
  if (mobile) await student.setViewportSize({ width: 393, height: 852 });
  await tutor.bringToFront();
  await tutor.getByRole('button', { name: 'Games', exact: true }).click();
  for (const [start, stop] of [['Start the bridge', 'Put the bridge away'], ['Start Phoneme Pop', 'Put Phoneme Pop away']]) {
    await tutor.getByRole('button', { name: start, exact: true }).click();
    await student.locator('[data-board-surface]').waitFor({ state: 'hidden' });
    await activate(room, button('Focus mode'));
    await activate(room, button('Exit focus'));
    await tutor.getByRole('button', { name: stop, exact: true }).click();
    await student.locator('[data-board-surface]').waitFor();
  }
  await student.bringToFront();
  await activate(room, leave);
  await activate(room, button('Leave lesson'));
  await student.waitForURL('**/whiteboard');
  await tutor.waitForFunction(() => window.smokeReceived.findLast(m => m.t === 'presence')?.student === false);
  return { sizes, games: 2, confirmedLeave: true };
}

async function checkVideo(room) {
  const { tutor, student } = room;
  const expand = page => page.getByRole('button', { name: 'Expand video', exact: true });
  const stage = page => page.locator('[data-video-stage]');
  const live = async (page, selector) => page.waitForFunction(selector => {
    const video = document.querySelector(selector);
    const stream = video?.srcObject;
    return video?.videoWidth > 0 && !video.paused && video.currentTime > 0 &&
      stream?.getVideoTracks().some(track => track.readyState === 'live') &&
      stream.getAudioTracks().some(track => track.readyState === 'live');
  }, selector);
  // Check the decoded image on the receiving side. A disabled camera sends
  // black frames, while Chromium's fake camera sends a bright moving pattern.
  const expectCamera = (page, enabled) => page.waitForFunction(enabled => {
    const video = document.querySelector('[data-video-media] .camera-frame > video');
    if (!video || video.readyState < 2) return false;
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 8;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(video, 0, 0, 8, 8);
    return ctx.getImageData(0, 0, 8, 8).data.some((value, i) => i % 4 !== 3 && value > 40) === enabled;
  }, enabled);
  await tutor.getByRole('button', { name: 'Start video' }).click();
  await student.getByRole('button', { name: /Start video|Join .* on video/ }).tap();
  for (const page of [tutor, student]) {
    await live(page, '[data-video-media] .camera-frame > video');
    await expectCamera(page, true);
    await expect(expand(page)).toBeVisible();
    await pause(350);
    await page.screenshot({ path: join(out, page === tutor ? 'video-desktop.png' : 'video-phone.png') });
  }
  const handle = tutor.getByRole('separator', { name: 'Resize lesson sidebar' });
  const studentView = async () => student.evaluate(() => ({
    camera: document.querySelector('[data-video-media] .camera-frame > video').getBoundingClientRect().toJSON(),
    board: document.querySelector('[data-board-surface]').getBoundingClientRect().toJSON(),
    view: document.querySelector('[data-board-surface] svg[role="img"]').getAttribute('viewBox'),
  }));
  const original = await studentView();
  for (const key of ['End', 'Home']) {
    await handle.press(key);
    await pause(200);
    await live(tutor, '[data-video-media] .camera-frame > video');
    await live(student, '[data-video-media] .camera-frame > video');
    assert.deepEqual(await studentView(), original);
    await tutor.screenshot({ path: join(out, 'teacher-live-' + key + '.png') });
    await materials(tutor, 'Pictures');
    await pause(350);
    await tutor.screenshot({ path: join(out, 'teacher-library-live-' + key + '.png') });
    assert.deepEqual(await studentView(), original);
    await dismissLibrary(tutor);
    await materials(tutor, 'Letters');
  }
  await handle.dblclick();
  await student.locator('.lesson-self-preview').tap();
  await expect(student.locator('.lesson-self-preview')).toHaveAttribute('data-corner', 'left');
  await expect(tutor.locator('.lesson-self-preview')).toHaveAttribute('data-corner', 'right');
  await expand(tutor).click();
  await expect(stage(student)).toBeVisible();
  await expect(student.locator('dialog .lesson-self-preview')).toHaveAttribute('data-corner', 'left');
  await student.locator('dialog .lesson-self-preview').tap();
  await expect(student.getByRole('button', { name: 'Back to board' })).toHaveCount(0);
  await student.keyboard.press('Escape');
  await expect(stage(student)).toBeVisible();
  const verify = async (page, name, fill = false) => {
    await live(page, '[data-video-stage] > video');
    await page.screenshot({ path: join(out, 'video-' + name + '.png') });
    const errors = await page.locator('.lesson-video').evaluate((dialog, fill) => {
      const video = dialog.querySelector('[data-video-stage] > video');
      const errors = [];
      const r = video.getBoundingClientRect();
      const area = video.parentElement.getBoundingClientRect();
      const ratio = video.videoWidth / video.videoHeight;
      const width = fill ? area.width : Math.min(area.width, area.height * ratio);
      const height = fill ? area.height : Math.min(area.height, area.width / ratio);
      if (Math.abs(r.width - width) > 1 || Math.abs(r.height - height) > 1 ||
          getComputedStyle(video).objectFit !== (fill ? 'cover' : 'contain') || !video.muted) errors.push('frame');
      if (Math.abs(r.left + r.width / 2 - innerWidth / 2) > 1 ||
          Math.abs(r.top + r.height / 2 - area.top - area.height / 2) > 1 ||
          Math.abs(dialog.clientWidth - innerWidth) > 1) errors.push('off-center');
      if (getComputedStyle(video.parentElement).backgroundColor !== 'rgba(0, 0, 0, 0)') errors.push('matte');
      if ([...document.querySelectorAll('video,audio')].filter(v => v.srcObject && !v.muted && !v.paused).length !== 1) errors.push('audio');
      for (const node of [video, ...dialog.querySelectorAll('.lesson-video-bar button, input')]) {
        const b = node.getBoundingClientRect();
        if (b.left < -1 || b.right > innerWidth + 1 || b.top < -1 || b.bottom > innerHeight + 1 || b.width < 44 || b.height < 44 ||
          !node.contains(document.elementFromPoint(b.x + b.width/2, b.y + b.height/2)) || (node !== video && b.top < r.bottom)) errors.push(node.outerHTML.slice(0, 120));
      }
      return errors;
    }, fill);
    assert.deepEqual(errors, [], name);
  };
  const toggleFill = async (page, name) => {
    const toggle = page.getByRole('button', { name: 'Fill video area' });
    await toggle.tap();
    await verify(page, name + '-fill', true);
    await page.getByRole('button', { name: 'Fit full video' }).tap();
    await expect(toggle).toBeVisible();
  };
  await verify(tutor, 'large');
  await toggleFill(tutor, 'large');
  await expectCamera(student, true);
  await tutor.getByRole('dialog').getByRole('button', { name: 'Turn camera off' }).click();
  await expectCamera(student, false);
  await tutor.getByRole('dialog').getByRole('button', { name: 'Turn camera on' }).click();
  await expectCamera(student, true);
  const full = await stage(tutor).boundingBox();
  assert(full.width >= tutor.viewportSize().width - 16 && full.height > tutor.viewportSize().height * 0.85);
  await tutor.getByRole('slider', { name: 'Video size' }).press('Home');
  assert((await stage(tutor).boundingBox()).width < full.width / 2);
  await tutor.keyboard.press('Escape');
  await expect(expand(tutor)).toBeFocused();
  await expect(stage(student)).toHaveCount(0);
  assert.deepEqual(await studentView(), original);
  await tutor.getByRole('button', { name: /Lesson controls/ }).first().click();
  await pause(300);
  await tutor.screenshot({ path: join(out, 'video-controls.png') });
  await tutor.keyboard.press('Escape');
  await tutor.getByRole('button', { name: 'Lesson plans', exact: true }).first().click();
  await pause(300);
  await tutor.screenshot({ path: join(out, 'video-guide.png') });
  await tutor.locator('[data-tutor-guide] [data-call-preview]').click();
  await verify(tutor, 'from-guide');
  await expect(student.getByText('Tutor-led video')).toBeVisible();
  assert.deepEqual(await stage(tutor).boundingBox(), full, 'The guide does not shift or shrink expanded video');
  await tutor.keyboard.press('Escape');
  await expect(tutor.locator('[data-tutor-guide] [data-call-preview]')).toBeVisible();
  await tutor.keyboard.press('Escape');
  await expand(student).tap();
  await expect(stage(tutor)).toHaveCount(0);
  const slider = student.getByRole('slider', { name: 'Video size' });
  const track = await slider.boundingBox();
  await slider.tap({ position: { x: track.width / 3, y: 22 } });
  assert(Number(await slider.inputValue()) < 75);
  await slider.press('End');
  await student.locator('dialog').getByRole('button', { name: 'Mute microphone' }).tap();
  await expect(student.locator('dialog').getByRole('button', { name: 'Unmute microphone' })).toBeVisible();
  const sizes = [[393, 852], [320, 568], [568, 320], [740, 390], [768, 1024], [1366, 768]];
  for (const [width, height] of [[1280, 720], [1536, 864], [1920, 1080], [1024, 768], [640, 360], [600, 960]]) {
    await student.setViewportSize({ width, height });
    await verify(student, width + 'x' + height);
  }
  for (const [width, height] of sizes) {
    await student.setViewportSize({ width, height });
    await pause(300);
    await verify(student, width + 'x' + height);
    if (width === 393 || width === 740) await toggleFill(student, width);
  }
  await student.getByRole('button', { name: 'Back to board' }).tap();
  await expect(student.getByRole('button', { name: 'Unmute microphone' })).toBeVisible();
  const failures = [];
  const checkSmall = async (page, name) => {
    await pause(400);
    await page.screenshot({ path: join(out, name + '.png') });
    const missed = await page.locator('[data-video-state]').evaluate(panel => {
      const errors = [];
      for (const node of panel.querySelectorAll('[data-video-media] .camera-frame > video, button')) {
        const r = node.getBoundingClientRect();
        if (node.tagName === 'VIDEO' && Math.abs(r.width - r.height * node.videoWidth / node.videoHeight) > 1) errors.push('camera aspect ratio');
        if (r.width < 44 || r.height < 44) errors.push([node.tagName, r.width, r.height]);
        for (const [x, y] of [[0.5, 0.5], [0.15, 0.15], [0.85, 0.85], [0.85, 0.15], [0.15, 0.85], [0.5, 0.97], [0.5, 0.03]]) {
          const hit = document.elementFromPoint(r.x + r.width * x, r.y + r.height * y);
          if (!node.contains(hit) && !(node.tagName === 'VIDEO' && hit?.closest('.lesson-self-preview'))) { errors.push([node.getAttribute('aria-label') || node.tagName, hit?.tagName]); break; }
        }
      }
      return errors;
    });
    if (missed.length) failures.push({ name, missed });
  };
  for (const [width, height] of [...sizes].reverse()) {
    await student.setViewportSize({ width, height });
    await checkSmall(student, 'small-' + width);
    const sheet = student.locator('[data-panel-sheet] h2 button');
    if (await sheet.isVisible()) {
      if (await sheet.getAttribute('aria-expanded') !== 'true') await sheet.tap();
      const enlarge = student.getByRole('button', { name: 'Expand Materials panel' });
      if (await enlarge.isVisible()) await enlarge.tap();
      await checkSmall(student, 'materials-' + width);
      await student.getByRole('button', { name: 'Close Materials' }).tap();
      await settleSheet(student);
    }
  }
  for (const [width, height] of [[393, 852], [320, 568], [740, 390], [568, 320]]) {
    await tutor.setViewportSize({ width, height });
    await checkSmall(tutor, 'teacher-' + width);
    if (width === 393) {
      const video = tutor.locator('[data-video-media] .camera-frame > video');
      const frame = await video.boundingBox();
      await drag(room, { x: frame.x + 40, y: frame.y + 40 }, { x: 140, y: height - 10 });
      assert((await video.boundingBox()).y > frame.y + 50, 'The video follows a touch drag');
      await checkSmall(tutor, 'dragged');
    }
    const tools = tutor.getByRole('button', { name: 'Show drawing tools' });
    if (await tools.isVisible()) {
      await tools.tap();
      await expect(tutor.locator('[data-floating-tool-panel]')).toBeVisible();
    }
    await checkSmall(tutor, 'tools-' + width);
    await tutor.getByRole('button', { name: 'Close drawing tools' }).tap();
    await tutor.locator('[data-panel-sheet] h2 button').tap();
    await checkSmall(tutor, 'teacher-materials-' + width);
    await tutor.getByRole('button', { name: 'Close Materials' }).tap();
    await settleSheet(tutor);
  }
  await tutor.setViewportSize({ width: 1440, height: 900 });
  assert.deepEqual(failures, []);
  await student.setViewportSize({ width: 1366, height: 768 });
  await live(student, '[data-video-media] .camera-frame > video');
  await expect(expand(student)).toBeVisible();
  await materials(tutor, 'Pictures');
  await tutor.locator('input[type="file"][accept="image/*"]').first().setInputFiles(join(root, 'src/whiteboard/fixtures/lip-biter-240.jpg'));
  await materials(student, 'Pictures');
  await student.getByRole('button', { name: 'Open picture library' }).tap();
  await student.getByRole('button', { name: 'Expand tutor video' }).tap();
  await verify(student, 'from-library');
  await student.keyboard.press('Escape');
  await student.keyboard.press('Escape');
  await expand(student).tap();
  await expect(student.getByRole('button', { name: 'Back to board' })).toBeVisible();
  await expand(tutor).click();
  await expect(student.getByText('Tutor-led video')).toBeVisible();
  await expect(student.getByRole('button', { name: 'Back to board' })).toHaveCount(0);
  await tutor.getByRole('button', { name: 'Back to board' }).click();
  await expect(stage(student)).toHaveCount(0);
  await expand(tutor).click();
  await expect(student.getByText('Tutor-led video')).toBeVisible();
  for (const page of [student, tutor]) {
    const rooms = await page.evaluate(() => {
      window.smokeSocket.close();
      return window.smokeReceived.filter(m => m.t === 'room').length;
    });
    await page.waitForFunction(rooms => window.smokeReceived.filter(m => m.t === 'room').length > rooms, rooms);
    await expect(student.getByText('Tutor-led video')).toBeVisible();
    for (const side of [student, tutor]) await live(side, '[data-video-stage] > video');
  }
  await student.getByRole('button', { name: 'Leave video' }).tap();
  await expect(tutor.getByText(/Waiting for your student to rejoin/)).toBeVisible();
  await expect(stage(student)).toHaveCount(0);
  await student.getByRole('button', { name: /Start video|Join .* on video/ }).tap();
  await expect(student.getByText('Tutor-led video')).toBeVisible();
  await tutor.getByRole('button', { name: 'Back to board' }).click();
  await expect(stage(student)).toHaveCount(0);
  for (const page of [student, tutor]) {
    await live(page, '[data-video-media] .camera-frame > video');
    await expectCamera(page, true);
    await expect(expand(page)).toBeVisible();
  }
  return { sizes, simulatedMedia: true, cameraToggleReceived: true, rejoined: true };
}

// The Windows WebKit binary has no media stack. Exercise only dialog behavior,
// layout and real room messages with stand-in tracks. Never count this as a call.
async function stubWebKitMedia({ tutor, student }) {
  for (const page of [tutor, student]) {
    await page.evaluate(() => {
      const stream = () => {
        const tracks = ['audio', 'video'].map(kind => ({ kind, enabled: true, stop() {} }));
        return { getTracks: () => tracks, getAudioTracks: () => [tracks[0]], getVideoTracks: () => [tracks[1]] };
      };
      Object.defineProperty(navigator, 'mediaDevices', { value: { getUserMedia: async () => stream() } });
      Object.defineProperty(HTMLMediaElement.prototype, 'srcObject', { writable: true, value: null });
      window.RTCPeerConnection = class {
        addTrack(track) {
          if (track.kind === 'video') {
            this.ontrack({ streams: [stream()] });
            this.connectionState = 'connected';
            this.onconnectionstatechange();
          }
        }
        close() {}
        async getStats() { return new Map(); }
      };
    });
  }
}

async function checkVideoControls({ tutor, student }) {
  await stubWebKitMedia({ tutor, student });
  const button = (page, name) => page.getByRole('button', { name, exact: true });
  await button(tutor, 'Start video').click();
  await student.getByRole('button', { name: /Start video|Join .* on video/ }).click();
  await button(tutor, 'Expand video').click();
  await expect(student.getByText('Tutor-led video')).toBeVisible();
  await student.keyboard.press('Escape');
  await expect(button(student, 'Back to board')).toHaveCount(0);
  for (const [width, height] of lessonSizes(true)) {
    await student.setViewportSize({ width, height });
    await button(student, 'Fill video area').click();
    await button(student, 'Fit full video').click();
    assert(await student.locator('.lesson-video').evaluate(el =>
      [...el.querySelectorAll('button, input')].every(node => {
        const rect = node.getBoundingClientRect();
        return rect.left >= -1 && rect.top >= -1 && rect.right <= innerWidth + 1 && rect.bottom <= innerHeight + 1 &&
          rect.width >= 44 && rect.height >= 44 && node.contains(document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2));
      })), 'Video control overflow at ' + width);
  }
  await button(student, 'Mute microphone').click();
  await button(student, 'Turn camera off').click();
  await button(tutor, 'Back to board').click();
  await expect(student.locator('[data-video-stage]')).toHaveCount(0);
  await expect(button(student, 'Unmute microphone')).toBeVisible();
  await expect(button(student, 'Turn camera on')).toBeVisible();
  return { layouts: lessonSizes(true).length, media: 'UI only, stub tracks' };
}

try {
  const base = await start();
  if (!caseFilter || layoutCase.includes(caseFilter)) {
    const room = await session(base, false);
    if (browserName === 'webkit') await stubWebKitMedia(room);
    const { checkCameraCorners } = await import('./check-camera-corners.mjs');
    await check(room, layoutCase, () => checkCameraCorners(room, { out, materials, media: browserName !== 'webkit' }));
    await room.context.close();
  }
  const retryCase = 'Retry video after a blocked connection';
  if (browserName !== 'webkit' && (!caseFilter || retryCase.includes(caseFilter))) {
    const { checkRetry } = await import('./edge-call.mjs');
    const room = await session(base, true, { width: 390, height: 844 });
    await check(room, retryCase, () => checkRetry(room, out));
    await room.context.close();
  }
  if (caseFilter === 'Relay call') {
    const { checkRelay } = await import('./edge-call.mjs');
    const scenarios = [{ mobile: false }, { mobile: true }];
    if (process.env.MPT_TEST_TURN_TLS === 'true') scenarios.push({ mobile: false, tlsOnly: true });
    for (const { mobile, tlsOnly } of scenarios) {
      const room = await session(base, mobile, mobile ? { width: 390, height: 844 } : undefined);
      await check(room, caseFilter, () => checkRelay(room, tlsOnly));
      await room.context.close();
    }
  }
  const controlsOnly = 'Video controls with stand-in tracks';
  if (browserName === 'webkit' && (!caseFilter || controlsOnly.includes(caseFilter))) {
    const room = await session(base, true, { width: 393, height: 852 });
    await check(room, controlsOnly, () => checkVideoControls(room), room.student);
    await room.context.close();
  }
  const reconnect = 'Call reconnect keeps teacher-led video';
  if (browserName !== 'webkit' && (!caseFilter || reconnect.includes(caseFilter))) {
    const { checkReconnect } = await import('./edge-call.mjs');
    const room = await session(base, true, { width: 390, height: 844 });
    await check(room, reconnect, () => checkReconnect(room));
    await room.context.close();
  }
  const sidebarCase = 'Teacher sidebar stays private across screen sizes';
  if (!caseFilter || sidebarCase.includes(caseFilter)) {
    const { checkSidebar } = await import('./check-sidebar.mjs');
    for (const mobile of [false, true]) {
      const room = await session(base, mobile);
      await check(room, sidebarCase, () => checkSidebar(room, { out, drag, activate, materials, sizes: lessonSizes(mobile) }));
      await room.context.close();
    }
  }
  // Opt-in because the rotating student uses a separately installed Edge.
  if (caseFilter === 'Edge call') {
    const { checkEdgeCall } = await import('./edge-call.mjs');
    const result = await checkEdgeCall({ base, browser, out, instrument });
    report.cases.push({ name: caseFilter, ...result, passed: true });
  }
  const videoCase = 'Face to face video stays visible across lesson layouts';
  if (browserName !== 'webkit' && (!caseFilter || videoCase.includes(caseFilter))) {
    const room = await session(base, true, { width: 393, height: 852 });
    await check(room, videoCase, () => checkVideo(room));
    await room.context.close();
  }
  const boxesCase = 'Sound boxes fit automatically as the count and screen change';
  if (!caseFilter || boxesCase.includes(caseFilter)) {
    for (const mobile of [true, false]) {
      const room = await session(base, mobile, mobile ? { width: 393, height: 852 } : undefined);
      await check(room, boxesCase, () => checkSoundBoxView(room), room.student);
      await room.context.close();
    }
  }
  const controlsCase = 'Student footer focus and confirmed leave';
  if (!caseFilter || controlsCase.includes(caseFilter)) {
    for (const mobile of [true, false]) {
      const room = await session(base, mobile, { width: 393, height: 852 });
      await check(room, controlsCase, () => checkStudentControls(room), room.student);
      await room.context.close();
    }
  }
  const selectionCase = 'Student Select restores picture movement after drawing and erasing';
  if (!caseFilter || selectionCase.includes(caseFilter)) {
    for (const [width, height] of [[1440, 900], [768, 1024], [393, 852], [740, 390]]) {
      const room = await session(base, width < 1024, { width, height });
      const { tutor, student } = room;
      await check(room, selectionCase, async () => {
        await materials(tutor, 'Pictures');
        await tutor.locator('input[type="file"][accept="image/*"]').first().setInputFiles(join(root, 'src/whiteboard/fixtures/lip-biter-240.jpg'));
        await countOnBoth(room, '[data-picture-piece]', 1);
        await tutor.getByRole('button', { name: 'Lesson controls', exact: true }).click();
        await tutor.getByRole('switch', { name: 'Student tools', exact: true }).click();
        await student.bringToFront();
        const button = name => student.getByRole('button', { name, exact: true });
        const picture = student.locator('[data-picture-piece] > rect');
        const cdp = room.cdp && await room.context.newCDPSession(student);
        const openTools = async () => {
          await button('Show drawing tools').or(button('Draw')).first().waitFor();
          if (await button('Show drawing tools').isVisible()) await activate(room, button('Show drawing tools'));
          await button('Draw').waitFor();
        };
        const closeTools = async () => {
          if (await button('Close drawing tools').isVisible()) await activate(room, button('Close drawing tools'));
        };
        const dragPicture = async distance => {
          const rect = await picture.boundingBox();
          const start = { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 };
          assert(await student.evaluate(({ x, y }) => Boolean(document.elementFromPoint(x, y)?.closest('[data-board-surface]')), start), 'Picture must be reachable on the student board');
          await dragOnPage(student, cdp, start, { x: start.x + distance, y: start.y });
          // Separate a trusted touch drag from the next tap in Chrome's gesture recognizer.
          if (cdp) await pause(350);
        };
        for (const tool of ['Draw', 'Erase']) {
          await openTools();
          assert.equal(await button('Select').getAttribute('aria-pressed'), 'true');
          await activate(room, button(tool));
          await closeTools();
          const before = await picture.getAttribute('x');
          await dragPicture(30);
          await student.waitForFunction(mode => window.smokeSent.some(m => m.t === 's' && m.tool === mode), tool === 'Draw' ? 'pen' : 'eraser');
          assert.equal(await picture.getAttribute('x'), before);
          await openTools();
          assert(await button('Select').isVisible(), 'Student needs a visible way to switch back to moving pictures');
          if (width === 1440) await button('Select').press('Enter');
          else await activate(room, button('Select'));
          assert.equal(await button('Select').getAttribute('aria-pressed'), 'true');
          assert.equal(await button(tool).getAttribute('aria-pressed'), 'false');
          if (tool === 'Draw') {
            await button('Select').evaluate(element => Promise.all(element.getAnimations().map(animation => animation.finished)));
            await student.screenshot({ path: join(out, `student-select-${width}.png`) });
          }
          await closeTools();
          await dragPicture(tool === 'Draw' ? 40 : -40);
          await student.waitForFunction(x => {
            const drop = window.smokeReceived.findLast(m => m.t === 'piece:drop');
            return drop && String(drop.piece.x) !== x && String(drop.piece.x) === document.querySelector('[data-picture-piece] > rect').getAttribute('x');
          }, before);
          await tutor.waitForFunction(x => document.querySelector('[data-picture-piece] > rect').getAttribute('x') === x, await picture.getAttribute('x'));
        }
        return { width, height, pictureMovedOnBothScreens: true };
      }, student);
      await room.context.close();
    }
  }
  for (const mobile of [false, true]) {
    if (caseFilter && layoutCase.includes(caseFilter)) break;
    const room = await session(base, mobile), { tutor, student } = room;
    await check(room, 'Alphabet remains a reference strip and creates no tiles', async () => {
      let start;
      if (mobile) { const rect = await tutor.getByRole('group', { name: 'Alphabet', exact: true }).locator('[data-letter="A"]').boundingBox(); start = { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 }; }
      else start = await point(tutor, 24 + 0.5 * 1552 / 26, 90);
      await drag(room, start, await point(tutor, mobile ? 250 : 500, 500)); await pause(150);
      await countOnBoth(room, '[data-letter-tile]', 0);
      assert.equal(await tutor.evaluate(() => window.smokeSent.filter(message => message.t.startsWith('tile:')).length), 0);
      return { input: room.cdp ? 'trusted touch' : 'mouse', noTileCreation: true };
    });
    await check(room, 'Existing pointing glove moves and releases on both screens', async () => {
      let start;
      if (mobile) { const rect = await tutor.locator('[data-bar-hand="r"]').boundingBox(); assert(rect); start = { x: rect.x + rect.width / 2, y: rect.y + rect.height * 0.5 }; }
      else start = await point(tutor, 960, 215);
      const before = await student.evaluate(() => window.smokeReceived.length);
      await drag(room, start, await point(tutor, mobile ? 250 : 1200, 350));
      await student.waitForFunction(n => window.smokeReceived.slice(n).some(message => message.t === 'hand' && message.side === 'r' && message.by === null), before);
      const final = await student.evaluate(n => window.smokeReceived.slice(n).filter(message => message.t === 'hand' && message.side === 'r').at(-1), before);
      assert(final.y > 0.2); assert.equal(final.by, null);
      return { final: { x: final.x, y: final.y }, sharedRelease: true };
    });
    if (mobile) await check(room, 'Alphabet glove fits one row as the strip changes width', async () => {
      const sizes = [];
      try {
        for (const viewport of [{ width: 820, height: 1180 }, { width: 740, height: 390 }, { width: 393, height: 852 }]) {
          await tutor.setViewportSize(viewport);
          await settleSheet(tutor);
          const letter = tutor.getByRole('group', { name: 'Alphabet', exact: true }).locator('[data-letter="R"]');
          await letter.waitFor();
          const hand = tutor.locator('[data-board-surface] [data-hand="r"]:visible, [data-bar-hand="r"]:visible').first();
          const start = await hand.boundingBox();
          const cell = await letter.boundingBox();
          await drag(room, { x: start.x + start.width / 2, y: start.y + start.height / 2 },
            { x: cell.x + cell.width / 2, y: cell.y + cell.height / 2 });
          const glove = tutor.locator('[data-bar-hand="r"]');
          await glove.waitFor();
          const bounds = await glove.boundingBox();
          assert(Math.abs(bounds.height - cell.height * HAND_SCALES[DEFAULT_HAND_SIZE]) <= 1, 'The glove should match the selected hand size relative to the letter row');
          const tip = await glove.evaluate(svg => new DOMPoint(0, 0).matrixTransform(svg.getScreenCTM()).toJSON());
          assert(Math.abs(tip.x - cell.x - cell.width / 2) <= 2 && Math.abs(tip.y - cell.y - cell.height / 2) <= 2, 'Fingertip should point where released');
          await tutor.screenshot({ path: join(out, `alphabet-glove-${viewport.width}.png`) });
          sizes.push({ ...viewport, gloveHeight: bounds.height });
        }
      } finally { await tutor.setViewportSize({ width: 393, height: 852 }); }
      return { sizes };
    });
    if (!mobile) {
      await check(room, 'Materials adds c a t and an existing tile can be moved', async () => {
        await materials(tutor, 'Letters');
        await tutor.getByRole('textbox', { name: 'Add tiles', exact: true }).fill('c a t');
        await tutor.getByRole('button', { name: 'Add', exact: true }).click();
        await countOnBoth(room, '[data-letter-tile]', 3);
        const tile = tutor.locator('[data-letter-tile]').filter({ hasText: /^t$/ });
        const rect = await tile.boundingBox(); assert(rect);
        await drag(room, { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 }, await point(tutor, 500, 400));
        const id = await tile.getAttribute('data-letter-tile');
        await student.waitForFunction(id => window.smokeReceived.some(message => message.t === 'tile:drop' && message.tile.id === id && message.tile.y < 500), id);
        return { tiles: 3, existingTileMoveSynced: true };
      });
      await check(room, 'Sound-box counters synchronize', async () => {
        await tutor.getByRole('group', { name: 'Sound boxes', exact: true }).getByRole('button', { name: '3', exact: true }).click();
        const counter = tutor.getByRole('button', { name: 'Sound box 2 counter', exact: true });
        await counter.waitFor(); await counter.focus(); await tutor.keyboard.press('Enter');
        await student.locator('[data-sound-box="1"][data-sound-pressed="true"]').waitFor();
        return { counterSynced: true };
      });
      await check(room, 'Draw ends on capture loss and ordinary hover adds no ink', async () => {
        await tutor.getByRole('button', { name: 'Draw', exact: true }).click();
        const a = await point(tutor, 500, 700), b = await point(tutor, 700, 700);
        await tutor.mouse.move(a.x, a.y); await tutor.mouse.down(); await tutor.mouse.move(b.x, b.y);
        await tutor.evaluate(() => document.querySelector('[data-board-surface] > svg[role="img"]').releasePointerCapture(window.smokePointerId));
        await tutor.mouse.move(5, 5); await tutor.mouse.up();
        await tutor.waitForFunction(() => window.smokeSent.some(message => message.t === 'e'));
        const count = await tutor.evaluate(() => window.smokeSent.filter(message => ['s', 'm', 'e'].includes(message.t)).length);
        const hover = await point(tutor, 1000, 750); await tutor.mouse.move(hover.x, hover.y); await pause(100);
        assert.equal(await tutor.evaluate(() => window.smokeSent.filter(message => ['s', 'm', 'e'].includes(message.t)).length), count);
        return { strokeEnded: true, hoverAddsNoInk: true };
      });
      await check(room, 'Picture upload and Magic Select remain available', async () => {
        await tutor.getByRole('button', { name: 'Select', exact: true }).click();
        await materials(tutor, 'Pictures');
        await tutor.locator('input[type="file"][accept="image/*"]').first().setInputFiles({ name: 'smoke-photo.jpg', mimeType: 'image/jpeg', buffer: readFileSync(join(root, 'src/whiteboard/fixtures/lip-biter-240.jpg')) });
        await countOnBoth(room, '[data-picture-piece]', 1);
        await tutor.getByRole('button', { name: /^Choose a part of / }).first().click();
        const dialog = tutor.getByRole('dialog', { name: 'Picture library', exact: true });
        const magic = dialog.getByRole('button', { name: 'Magic select', exact: true });
        await magic.waitFor(); await magic.click();
        await dialog.getByText('Tap a photo, heading, diagram or text to select it. Draw a box for any other area.', { exact: true }).waitFor();
        const image = dialog.getByRole('img', { name: 'Picture. Tap a part to select it, then drag it onto the board.', exact: true });
        await image.waitFor(); await image.click();
        const add = dialog.getByRole('button', { name: 'Add selected part to board', exact: true });
        await add.waitFor(); await add.click(); await countOnBoth(room, '[data-picture-piece]', 2);
        return { uploadSynced: true, magicSelectionAdded: true };
      });
    }
    await check(room, 'Idle video offers a compact start control', async () => {
      // Finding Start video must not request camera or microphone permission.
      const video = tutor.getByRole('complementary', { name: 'Video call', exact: true });
      const start = tutor.getByRole('button', { name: 'Start video', exact: true });
      await start.waitFor();
      const bounds = await video.boundingBox();
      assert(bounds, 'Video controls must be visible');
      assert(bounds.height <= 180, `Idle video consumes ${bounds.height}px before camera starts`);
      const viewport = tutor.viewportSize();
      assert(bounds.x >= -1 && bounds.x + bounds.width <= viewport.width + 1, 'Video controls fit the viewport');
      const disclosure = video.getByRole('button', { name: 'Show video details', exact: true });
      const controls = [];
      for (const button of [start, disclosure]) {
        const control = await button.boundingBox();
        assert(control && control.x >= bounds.x - 1 && control.y >= bounds.y - 1 && control.x + control.width <= bounds.x + bounds.width + 1 && control.y + control.height <= bounds.y + bounds.height + 1, `Video action ${await button.getAttribute('aria-label') || await button.textContent()} must fit its panel`);
        assert(control.height >= 44 && control.width >= 44, 'Video actions need complete 44px touch targets');
        controls.push({ width: control.width, height: control.height });
      }
      return { idleWidth: bounds.width, idleHeight: bounds.height, startVisible: true, controlsInsidePanel: true, targets: controls, mediaNotStarted: true };
    });
    await check(room, 'Materials remembers each search and picture scroll position', async () => {
      await materials(tutor, 'Letters');
      await tutor.getByRole('searchbox', { name: 'Search letters', exact: true }).fill('sh');
      await materials(tutor, 'Pictures');
      await tutor.getByRole('searchbox', { name: 'Search picture library', exact: true }).fill('Smoke card');
      await tutor.getByRole('list', { name: 'Library cards', exact: true }).locator('> li').first().waitFor();
      assert.equal(await tutor.getByRole('list', { name: 'Library cards', exact: true }).locator('> li').count(), 28);
      if (mobile) await settleSheet(tutor);
      await pause(350);
      const scroll = tutor.locator('#tutor-picture-library [data-picture-library-scroll]');
      if (room.cdp) {
        const bounds = await scroll.boundingBox();
        assert(bounds && bounds.height >= 80, 'Material results need a usable touch-scroll area');
        // Native panning needs an actual paced finger stream. The compositor
        // synthesis command can complete without dispatching a pan in Chrome;
        // retain the positive-scroll assertion to verify the user interaction.
        const x = Math.round(bounds.x + bounds.width / 2), y = Math.round(bounds.y + bounds.height / 2);
        const distance = Math.min(100, (bounds.height - 32) / 2);
        room.scrollCheckpoint = 'trusted finger scroll in Materials';
        await room.cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y, id: 1 }] });
        for (let step = 1; step <= 10; step++) {
          await pause(30);
          await room.cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y: y - distance * step / 10, id: 1 }] });
        }
        await room.cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
        await tutor.waitForFunction(() => document.querySelector('#tutor-picture-library [data-picture-library-scroll]').scrollTop > 0);
        room.materialTouchScroll = await scroll.evaluate(async element => {
          let last = element.scrollTop, stable = 0;
          for (let frame = 0; frame < 180; frame++) {
            await new Promise(done => requestAnimationFrame(done));
            const next = element.scrollTop; stable = Math.abs(next - last) < 0.5 ? stable + 1 : 0; last = next;
            if (stable >= 8) return next;
          }
          throw new Error('Touch-scroll momentum did not settle');
        });
      }
      await scroll.evaluate(element => { element.dispatchEvent(new WheelEvent('wheel', { bubbles: true, cancelable: true })); element.scrollTop = 420; });
      room.scrollCheckpoint = 'initial 420px scroll';
      await tutor.waitForFunction(() => document.querySelector('#tutor-picture-library [data-picture-library-scroll]').scrollTop >= 400);
      room.initialScrollGeometry = await scroll.evaluate(element => ({tag:element.tagName,clientHeight:element.clientHeight,scrollHeight:element.scrollHeight,scrollTop:element.scrollTop}));
      room.pictureScroll = await scroll.evaluate(element => element.scrollTop);
      room.scrollCheckpoint = 'switching away from scrolled Pictures';
      await dismissLibrary(tutor);
      await materials(tutor, 'Worksheets');
      await tutor.getByRole('searchbox', { name: 'Search worksheets', exact: true }).fill('short a');
      await dismissLibrary(tutor);
      await materials(tutor, 'Letters');
      assert.equal(await tutor.getByRole('searchbox', { name: 'Search letters', exact: true }).inputValue(), 'sh');
      await materials(tutor, 'Worksheets');
      assert.equal(await tutor.getByRole('searchbox', { name: 'Search worksheets', exact: true }).inputValue(), 'short a');
      await dismissLibrary(tutor);
      await materials(tutor, 'Pictures');
      assert.equal(await tutor.getByRole('searchbox', { name: 'Search picture library', exact: true }).inputValue(), 'Smoke card');
      room.scrollCheckpoint = 'restoring after tab changes';
      await tutor.waitForFunction(expected => Math.abs(document.querySelector('#tutor-picture-library [data-picture-library-scroll]').scrollTop - expected) <= 1, room.pictureScroll);
      await tutor.screenshot({ path: join(out, `${mobile ? 'phone' : 'desktop'}-materials.png`) });
      await dismissLibrary(tutor);
      return { trustedTouchScroll:room.materialTouchScroll, initialScrollGeometry:room.initialScrollGeometry, independentSearches: true, pictureScrollRestored: room.pictureScroll, localCatalogCards: 28 };
    });
    await check(room, 'Games stays inline, exposes level controls, and restores Materials', async () => {
      const sentBefore = await student.evaluate(() => window.smokeReceived.length);
      await activate(room, tutor.getByRole('button', { name: 'Games', exact: true }));
      const games = tutor.locator('[data-materials-workspace]').getByRole('region', { name: 'Games', exact: true });
      await games.waitFor();
      assert.equal(await tutor.getByRole('dialog').count(), 0, 'Opening Games must not open a modal');
      assert.equal(await tutor.locator('[data-board-surface]').evaluate(element => Boolean(element.closest('[inert]'))), false, 'Board must stay available while game controls are open');
      await activate(room, games.getByRole('button', { name: 'Start Phoneme Pop', exact: true }));
      await student.waitForFunction(n => window.smokeReceived.slice(n).some(message => message.t === 'game' && message.game?.kind === 'phoneme'), sentBefore);
      const level = games.getByRole('button', { name: 'Level 2', exact: true });
      await level.waitFor();
      const bounds = await level.boundingBox(), panel = await games.boundingBox();
      assert(bounds && panel && bounds.y >= panel.y - 1 && bounds.y + bounds.height <= panel.y + panel.height + 1, 'Current game level control must fit in the visible game panel');
      await activate(room, level);
      await student.waitForFunction(n => window.smokeReceived.slice(n).some(message => message.t === 'game' && message.game?.kind === 'phoneme' && message.game.level === 2), sentBefore);
      assert.equal(await level.getAttribute('aria-pressed'), 'true');
      await tutor.screenshot({ path: join(out, `${mobile ? 'phone' : 'desktop'}-inline-games.png`) });
      // Returning keeps the active game running and recovers the exact browsing context.
      await activate(room, games.getByRole('button', { name: 'Return to materials', exact: true }));
      assert.equal(await tutor.getByRole('tab', { name: 'Pictures', exact: true }).getAttribute('aria-selected'), 'true');
      const reopen = tutor.getByRole('button', { name: 'Games', exact: true });
      await reopen.waitFor();
      assert.equal(await reopen.evaluate(element => document.activeElement === element), true, 'Return should restore focus to the game launcher');
      await materials(tutor, 'Pictures');
      assert.equal(await tutor.getByRole('searchbox', { name: 'Search picture library', exact: true }).inputValue(), 'Smoke card');
      await expect.poll(() => tutor.locator('#tutor-picture-library [data-picture-library-scroll]').evaluate(el => el.scrollTop)).toBe(room.pictureScroll);
      await dismissLibrary(tutor);
      await activate(room, reopen);
      await activate(room, games.getByRole('button', { name: 'Put Phoneme Pop away', exact: true }));
      await activate(room, games.getByRole('button', { name: 'Return to materials', exact: true }));
      return { inlineNotModal: true, levelChangedOnStudent: 2, searchAndScrollRestored: true, gameContinuesWhenReturning: true };
    });
    await check(room, 'Unsent tile text survives opening Games and returning', async () => {
      await materials(tutor, 'Letters');
      const draft = tutor.getByRole('textbox', { name: 'Add tiles', exact: true });
      await draft.fill('sh i p');
      const before = await tutor.evaluate(() => window.smokeSent.filter(message => message.t === 'tile:add').length);
      await activate(room, tutor.getByRole('button', { name: 'Games', exact: true }));
      await activate(room, tutor.locator('[data-materials-workspace]').getByRole('region', { name: 'Games', exact: true }).getByRole('button', { name: 'Return to materials', exact: true }));
      assert.equal(await tutor.getByRole('tab', { name: 'Letters', exact: true }).getAttribute('aria-selected'), 'true');
      assert.equal(await tutor.getByRole('searchbox', { name: 'Search letters', exact: true }).inputValue(), 'sh');
      assert.equal(await draft.inputValue(), 'sh i p', 'Unsubmitted letter entry must survive the activity switch');
      assert.equal(await tutor.evaluate(() => window.smokeSent.filter(message => message.t === 'tile:add').length), before, 'Browsing Games must not submit the tile draft');
      await materials(tutor, 'Pictures');
      await tutor.waitForFunction(expected => Math.abs(document.querySelector('#tutor-picture-library [data-picture-library-scroll]').scrollTop - expected) <= 1, room.pictureScroll);
      await dismissLibrary(tutor);
      return { draftPreserved: true, previousTabAndQuery: true, noTilesSubmitted: true };
    });
    if (mobile) await check(room, 'Phone Materials closes with one explicit tap', async () => {
      const close = tutor.getByRole('button', { name: 'Close Materials', exact: true });
      await close.waitFor();
      const bounds = await close.boundingBox();
      assert(bounds && bounds.width >= 24 && bounds.height >= 24, 'Close needs an accessible touch target');
      await activate(room, close);
      await tutor.getByRole('tab', { name: 'Pictures', exact: true }).waitFor({ state: 'hidden' });
      await settleSheet(tutor);
      await tutor.screenshot({ path: join(out, 'phone-materials-closed.png') });
      await activate(room, tutor.getByRole('button', { name: 'Materials', exact: true }));
      await materials(tutor, 'Pictures');
      assert.equal(await tutor.getByRole('searchbox', { name: 'Search picture library', exact: true }).inputValue(), 'Smoke card');
      await dismissLibrary(tutor);
      return { input: browserName === 'webkit' ? 'mouse' : 'trusted touch', explicitClose: true, searchSurvivesReopen: true, touchTarget: { width: bounds.width, height: bounds.height } };
    });
    if (mobile) await check(room, 'Short landscape keeps explicit panel controls and Escape focus return', async () => {
      await tutor.setViewportSize({ width: 740, height: 390 });
      await activate(room, tutor.getByRole('button', { name: 'Close Materials', exact: true }));
      await settleSheet(tutor);
      const closedBoard = await tutor.locator('[data-board-surface]').boundingBox();
      const trigger = tutor.getByRole('button', { name: 'Materials', exact: true });
      await activate(room, trigger);
      const close = tutor.getByRole('button', { name: 'Close Materials', exact: true });
      await close.waitFor();
      await settleSheet(tutor);
      const bounds = await close.boundingBox();
      assert(bounds && bounds.y >= 0 && bounds.y + bounds.height <= 391 && bounds.x + bounds.width <= 741, 'Close must fit in short landscape');
      const geometry = await sidebarGeometry(tutor);
      assertNoSidebarOverlap(geometry);
      assert(geometry.sheet.x >= -1 && geometry.sheet.y >= -1 && geometry.sheet.x + geometry.sheet.width <= geometry.viewportWidth + 1 && geometry.sheet.y + geometry.sheet.height <= geometry.viewportHeight + 1, 'Expanded Materials must stay inside short landscape');
      assert(geometry.contentHeight >= 24, 'Expanded Materials must retain a usable content scroller');
      assert(geometry.board.height >= 72 && geometry.boardHitAvailable, 'Opening Materials must leave usable, reachable board space');
      assert(closedBoard && Math.abs(geometry.board.height - closedBoard.height) <= 2, 'Short-landscape Materials must not shrink the board when it opens');
      await tutor.screenshot({ path: join(out, 'phone-short-landscape-expanded.png') });
      await activate(room, tutor.getByRole('button', { name: 'Show drawing tools', exact: true }));
      const openTools = tutor.getByRole('region', { name: 'Drawing tools', exact: true });
      await openTools.waitFor();
      for (const label of ['Close drawing tools', 'Select', 'Draw']) {
        const reachable = await openTools.getByRole('button', { name: label, exact: true }).evaluate(element => {
          const r = element.getBoundingClientRect();
          return element.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
        });
        assert(reachable, `Open tools action ${label} must remain reachable in short landscape`);
      }
      assertNoSidebarOverlap(await sidebarGeometry(tutor));
      await activate(room, openTools.getByRole('button', { name: 'Close drawing tools', exact: true }));
      // In a constrained-height panel the whole Materials section is the scroller,
      // so its header must move with the cards instead of consuming the entire pane.
      await materials(tutor, 'Letters');
      const owner = tutor.locator('[data-materials-scroll]');
      await owner.evaluate(element => { element.dispatchEvent(new Event('wheel')); element.scrollTop = 0; });
      const search = tutor.getByRole('searchbox', { name: 'Search letters', exact: true });
      await search.fill('');
      const headerBefore = await search.evaluate(element => element.getBoundingClientRect().top);
      await owner.evaluate(element => { element.dispatchEvent(new Event('wheel')); element.scrollTop = 80; });
      await tutor.waitForFunction(() => document.querySelector('[data-materials-scroll]').scrollTop >= 60);
      const headerAfter = await search.evaluate(element => element.getBoundingClientRect().top);
      assert(headerBefore - headerAfter >= 40, 'Constrained Materials header and cards must scroll together');
      const landscapeScroll = await owner.evaluate(element => element.scrollTop);
      await activate(room, close);
      await settleSheet(tutor);
      await activate(room, trigger);
      await settleSheet(tutor);
      await tutor.waitForFunction(expected => Math.abs(document.querySelector('[data-materials-scroll]').scrollTop - expected) <= 1, landscapeScroll);
      assert.equal(await search.inputValue(), '');
      await tutor.getByRole('searchbox', { name: 'Search letters', exact: true }).focus();
      await tutor.keyboard.press('Escape');
      await tutor.waitForFunction(() => { const button = [...document.querySelectorAll('[data-panel-sheet] button')].find(item => item.textContent.trim() === 'Materials'); return button?.getAttribute('aria-expanded') === 'false' && document.activeElement === button; });
      assert.equal(await tutor.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), true, 'Short landscape must not introduce horizontal page overflow');
      await tutor.screenshot({ path: join(out, 'phone-short-landscape.png') });
      return { dimensions: '740x390', explicitCloseFits: true, expandedPanel: geometry.sheet, contentHeight: geometry.contentHeight, closedBoardHeight: closedBoard.height, boardHeight: geometry.board.height, boardHitAvailable: geometry.boardHitAvailable, clearBoardTarget: geometry.clearBoardTarget, videoActionsReachable: geometry.videoActions, materialsUnobscured: geometry.contentBottomReachable, toolsOpenReachable: true, constrainedHeaderScroll: headerBefore - headerAfter, scrollAfterReopen: landscapeScroll, escapeReturnsFocus: true, noHorizontalOverflow: true };
    });
    if (mobile) await check(room, 'Student short landscape keeps tools, video, and Materials reachable', async () => {
      // Exercise the shared layout with the student's real permission-controlled tool rail.
      await tutor.getByRole('button', { name: 'Lesson controls', exact: true }).click();
      const controls = tutor.getByRole('dialog', { name: 'Lesson controls', exact: true });
      const tools = controls.getByRole('switch', { name: 'Student tools', exact: true });
      if (await tools.getAttribute('aria-checked') !== 'true') await tools.click();
      await tutor.keyboard.press('Escape');
      await student.setViewportSize({ width: 740, height: 390 });
      await student.bringToFront();
      await student.getByRole('button', { name: 'Show drawing tools', exact: true }).waitFor();
      const opener = student.getByRole('button', { name: 'Materials', exact: true });
      await opener.waitFor();
      if (await opener.getAttribute('aria-expanded') === 'true') await student.getByRole('button', { name: 'Close Materials', exact: true }).click();
      await settleSheet(student);
      const closed = await student.locator('[data-board-surface]').boundingBox();
      await activate(room, opener);
      await settleSheet(student);
      const geometry = await sidebarGeometry(student);
      assertNoSidebarOverlap(geometry);
      assert(geometry.tools, 'Enabled student drawing tools must remain available');
      assert(closed && Math.abs(geometry.board.height - closed.height) <= 2 && geometry.board.height >= 72 && geometry.boardHitAvailable, 'Student Materials must preserve usable board space');
      await student.screenshot({ path: join(out, 'student-phone-short-landscape-expanded.png') });
      await activate(room, student.getByRole('button', { name: 'Close Materials', exact: true }));
      return { dimensions: '740x390', boardHeight: geometry.board.height, materialsUnobscured: geometry.contentBottomReachable, toolsAndVideoReachable: true };
    }, student);
    await room.context.close();
  }
} catch (error) { report.fatal = error.stack; }
finally {
  await peerBrowser?.close(); await browser?.close(); realtime?.close(); await vite?.close();
  if (devTransport?.listening) await new Promise(resolve => devTransport.close(resolve));
  if (server?.listening) await new Promise(resolve => server.close(resolve));
  report.passed = !report.fatal && !report.pageErrors.length && report.cases.length > 0 && report.cases.every(item => item.passed);
  writeFileSync(join(out, 'report.json'), JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report, null, 2));
  console.log(`Report: ${join(out, 'report.json')}`);
  if (!report.passed) process.exitCode = 1;
}
