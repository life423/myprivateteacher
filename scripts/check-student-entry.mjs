// How a student gets into a lesson from the home page: the gold I'm a student button in the header
// (signed out, with its shine; hidden for signed-in teachers), the four code boxes under the hero's buttons, and /join.
// Also: nothing in the header overlaps, the webcam photos stay inside the board and clear of the
// sound boxes, and no sideways scroll. Serves the built site, so run `npm run build` first.
// Headless; closes every window. Usage: node scripts/check-student-entry.mjs [shotsDir]
import { spawn } from 'node:child_process';
import assert from 'node:assert/strict';
import { setTimeout as delay } from 'node:timers/promises';
import { chromium } from '@playwright/test';

const PORT = 4187;
const BASE = `http://127.0.0.1:${PORT}`;
const shots = process.argv[2];
const tutor = { name: 'Dana Reed', email: 'dana@example.test', access: { ok: true } };
const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--port', String(PORT), '--strictPort', '--host', '127.0.0.1'], { stdio: 'ignore' });
let browser;
const SIZES = [[320, 640], [360, 740], [390, 844], [430, 932], [600, 900], [640, 900], [768, 1024], [820, 1180], [930, 900], [1100, 800], [1180, 820], [1280, 800], [1366, 768], [1440, 900]];

async function check([width, height], signedIn) {
  const label = `${width} ${signedIn ? 'in' : 'out'}`;
  const page = await browser.newPage({ viewport: { width, height } });
  await page.route('**/api/me', (route) => route.fulfill({ json: signedIn ? { tutor } : { tutor: null, signIn: null } }));
  await page.goto(BASE + '/');
  await page.waitForTimeout(2200);
  const student = page.locator('header').getByRole('link', { name: /I'm a student/ });
  assert.equal(await student.count(), signedIn ? 0 : 1, `${label}: gold student button only when signed out`);
  if (!signedIn) assert.equal(await student.evaluate((el) => getComputedStyle(el, '::before').animationName), 'student-sweep', `${label}: it shines`);
  const overlaps = await page.evaluate(() => {
    const nav = document.querySelector('header nav');
    const items = [...nav.querySelectorAll('a, button')].filter((el) => el.offsetParent).map((el) => {
      const range = document.createRange(); range.selectNodeContents(el);
      const own = el.getBoundingClientRect(), text = range.getBoundingClientRect();
      return { name: el.textContent.trim(), left: own.left, right: Math.max(own.right, text.width > 2 ? text.right : 0) };
    }).sort((a, b) => a.left - b.left);
    const bad = items.slice(1).filter((item, n) => item.left < items[n].right - 0.5).map((item) => item.name);
    const inside = (el, box) => { const a = el.getBoundingClientRect(), b = box.getBoundingClientRect(); return a.left >= b.left && a.right <= b.right && a.top >= b.top && a.bottom <= b.bottom; };
    const hits = (el, box) => { const a = el.getBoundingClientRect(), b = box.getBoundingClientRect(); return a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom; };
    const board = document.querySelector('.wb-board');
    for (const cam of document.querySelectorAll('.wb-desk .cam-tile')) {
      if (!cam.getBoundingClientRect().width) continue;
      if (!inside(cam, board)) bad.push('webcam outside the board');
      for (const box of board.querySelectorAll('.wb-box, .wb-tile, .wb-bar button')) if (hits(cam, box)) bad.push('webcam over the boxes');
    }
    if (document.documentElement.scrollWidth > innerWidth) bad.push('sideways scroll');
    return bad;
  });
  assert.deepEqual(overlaps, [], label);
  if (shots) await page.screenshot({ path: `${shots}/entry-${width}-${signedIn ? 'in' : 'out'}.png` });
  // The header button opens the join dialog.
  if (!signedIn) {
    await student.click();
    await page.getByRole('dialog', { name: 'Join a lesson' }).waitFor();
    await page.keyboard.press('Escape');
  }
  // Too few numbers: says so and stays. Four numbers in the hero's boxes join.
  const strip = page.locator('.join-strip');
  await strip.locator('input').fill('12');
  await strip.locator('input').press('Enter');
  assert.match(await strip.getByRole('alert').innerText(), /all 4 numbers/, `${label}: says what is missing`);
  await strip.locator('input').fill('');
  await strip.locator('input').pressSequentially('1234');
  await page.waitForURL('**/whiteboard/1234');
  await page.close();
  console.log(`ok ${label}`);
}

try {
  for (let i = 0; i < 60; i++) { if (await fetch(BASE).then(() => true, () => false)) break; await delay(250); }
  browser = await chromium.launch({ channel: 'chrome' });
  const jobs = SIZES.flatMap((size) => [[size, true], [size, false]]);
  await Promise.all(Array.from({ length: 4 }, async () => { while (jobs.length) await check(...jobs.shift()); }));
  const page = await browser.newPage();
  await page.goto(BASE + '/join');
  await page.waitForURL('**/whiteboard');
  await page.getByText('Type the 4-digit code from your tutor.').waitFor();
  console.log('ok /join\nStudent entry checks passed.');
} finally {
  await browser?.close();
  server.kill();
}
