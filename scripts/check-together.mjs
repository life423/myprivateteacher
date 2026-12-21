// The home page's "Two screens, one lesson" band: a tile dragged or tapped on the laptop shows up
// on Maya's tablet a moment later (and the other way round), Maya answers with one tile of her
// own, and building chop turns both boards green. On phones one screen shows at a time, with a
// switch, and the view flips to the screen a tile just reached. Checks drag with a mouse and
// with touch, the tap fallback and no sideways scroll.
// Serves the built site, so run `npm run build` first. Headless; closes every window.
// Usage: node scripts/check-together.mjs [shotsDir]
import { spawn } from 'node:child_process';
import assert from 'node:assert/strict';
import { setTimeout as delay } from 'node:timers/promises';
import { chromium } from '@playwright/test';

const PORT = 4183;
const BASE = `http://127.0.0.1:${PORT}`;
const shots = process.argv[2];
const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--port', String(PORT), '--strictPort', '--host', '127.0.0.1'], { stdio: 'ignore' });
let browser;

const boxes = (page, screen) => page.locator(`[data-together] [data-screen='${screen}'] [data-together-box]`).evaluateAll((els) => els.map((el) => el.textContent.trim() || null));
const view = (page) => page.locator('[data-together] .tg-desk').getAttribute('data-view');
// Phones show one screen at a time: wait until the laptop is the one on show.
const laptopShown = (page) => page.waitForSelector("[data-together] .tg-desk[data-view='laptop'] .tg-laptop", { state: 'visible', timeout: 4000 });
const tile = (page, screen, id) => page.locator(`[data-together] .tg-screen[data-screen='${screen}'] .tg-tray button`).filter({ hasText: new RegExp(`^${id}$`) });
const box = (page, screen, index) => page.locator(`[data-together] [data-screen='${screen}'][data-together-box='${index}']`);

async function dragMouse(page, from, to) {
  const a = await from.boundingBox();
  const b = await to.boundingBox();
  await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
  await page.mouse.down();
  for (let i = 1; i <= 8; i++) await page.mouse.move(a.x + a.width / 2 + ((b.x + b.width / 2) - (a.x + a.width / 2)) * i / 8, a.y + a.height / 2 + ((b.y + b.height / 2) - (a.y + a.height / 2)) * i / 8);
  await page.mouse.up();
}
// A finger drag, sent as touch pointer events through the DevTools protocol.
async function dragTouch(page, from, to) {
  const a = await from.boundingBox();
  const b = await to.boundingBox();
  const cdp = await page.context().newCDPSession(page);
  const point = (t) => ({ x: a.x + a.width / 2 + ((b.x + b.width / 2) - (a.x + a.width / 2)) * t, y: a.y + a.height / 2 + ((b.y + b.height / 2) - (a.y + a.height / 2)) * t });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [point(0)] });
  for (let i = 1; i <= 8; i++) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [point(i / 8)] });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await cdp.detach();
}

try {
  for (let i = 0; i < 60; i++) { if (await fetch(BASE).then(() => true, () => false)) break; await delay(250); }
  browser = await chromium.launch({ channel: 'chrome' });
  const sizes = {
    desktop: { viewport: { width: 1440, height: 900 } },
    laptop: { viewport: { width: 1280, height: 720 } },
    ipad: { viewport: { width: 820, height: 1180 }, hasTouch: true, isMobile: true },
    'ipad-landscape': { viewport: { width: 1180, height: 820 }, hasTouch: true, isMobile: true },
    phone: { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true },
    small: { viewport: { width: 320, height: 640 }, hasTouch: true, isMobile: true },
  };
  for (const [name, options] of Object.entries(sizes)) {
    const context = await browser.newContext(options);
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.goto(BASE + '/');
    const band = page.locator('[data-together]');
    await band.scrollIntoViewIfNeeded();
    await page.waitForTimeout(200);
    const phone = options.viewport.width < 640;
    const touch = Boolean(options.hasTouch);
    const mirror = (p) => boxes(p, 'tablet');

    // Drag ch onto the first box of the laptop: it lands there, then on the tablet.
    const drag = touch ? dragTouch : dragMouse;
    await drag(page, tile(page, 'laptop', 'ch'), box(page, 'laptop', 0));
    assert.deepEqual(await boxes(page, 'laptop'), ['ch', null, null], `${name}: drag lands on the laptop`);
    await page.waitForTimeout(450);
    assert.deepEqual(await mirror(page), ['ch', null, null], `${name}: the tablet follows`);
    if (phone) assert.equal(await view(page), 'tablet', `${name}: the phone view flips to Maya's tablet`);

    // Maya answers with o, on her tablet first and then on the laptop.
    await page.waitForTimeout(2600);
    assert.deepEqual(await boxes(page, 'laptop'), ['ch', 'o', null], `${name}: Maya's tile reaches the laptop`);
    assert.deepEqual(await mirror(page), ['ch', 'o', null], `${name}: Maya's tile is on her tablet`);
    assert.match(await page.locator('[data-together-message]').textContent(), /Maya moved/, `${name}: message says Maya moved`);

    // Tap fallback: tap p, and the word is built on both screens.
    if (phone) await laptopShown(page);
    await tile(page, 'laptop', 'p').click();
    await page.waitForTimeout(450);
    assert.deepEqual(await boxes(page, 'laptop'), ['ch', 'o', 'p'], `${name}: tap places p`);
    assert.deepEqual(await mirror(page), ['ch', 'o', 'p'], `${name}: tablet built too`);
    assert.match(await page.locator('[data-together-message]').textContent(), /built chop/, `${name}: built message`);
    if (shots) await band.screenshot({ path: `${shots}/together-${name}-built.png` });

    // Tap a filled box to send it back, then move a tile from the tablet side too (on phones,
    // after picking Maya's tablet with the switch, which stops the automatic flips).
    if (phone) await laptopShown(page);
    await box(page, 'laptop', 2).locator('button').click();
    await page.waitForTimeout(450);
    assert.deepEqual(await mirror(page), ['ch', 'o', null], `${name}: send back syncs`);
    {
      if (phone) {
        await page.locator('[data-together-view=tablet]').click();
        assert.equal(await view(page), 'tablet', `${name}: the switch shows the tablet`);
      }
      await tile(page, 'tablet', 'p').click();
      await page.waitForTimeout(450);
      assert.deepEqual(await boxes(page, 'laptop'), ['ch', 'o', 'p'], `${name}: a move on the tablet reaches the laptop`);
    }

    // Start again empties both screens.
    await page.locator('[data-together-reset]').click();
    await page.waitForTimeout(450);
    assert.deepEqual(await boxes(page, 'laptop'), [null, null, null], `${name}: reset`);
    if (phone) assert.equal(await view(page), 'laptop', `${name}: reset shows the laptop again`);
    if (shots) await band.screenshot({ path: `${shots}/together-${name}.png` });

    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    assert.ok(overflow <= 0, `${name}: no sideways scroll (${overflow}px)`);
    const small = await page.locator('[data-together] .tg-tile:visible').evaluateAll((els) => els.filter((el) => { const r = el.getBoundingClientRect(); return r.width < 44 || r.height < 44; }).length);
    assert.equal(small, 0, `${name}: every tile is at least 44px to touch`);
    assert.deepEqual(errors, [], `${name}: no page errors`);
    console.log(`ok ${name}`);
    await context.close();
  }
  console.log('Together band: all checks passed');
} finally {
  await browser?.close();
  server.kill();
}
