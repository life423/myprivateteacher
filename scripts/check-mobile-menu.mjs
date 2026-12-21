// The menu-button header (phones, tablets and laptops below 1280px wide): one sheet with two groups. Signed in: the name row (to Account), the
// My desk group, the Explore group and a quiet Log out; signed out: the pages and Sign in. Never a
// Start teaching button inside the menu. Phones get the full width, tablets a side panel of at most
// 24rem. Escape, tapping the dimmed page and following a link all close it; Tab stays inside it;
// the page behind does not scroll; a short landscape phone can still scroll to Log out.
// Serves the built site with /api/me faked, so run `npm run build` first. Headless; closes every
// window. Usage: node scripts/check-mobile-menu.mjs [shotsDir]
import { spawn } from 'node:child_process';
import assert from 'node:assert/strict';
import { setTimeout as delay } from 'node:timers/promises';
import { chromium } from '@playwright/test';

const PORT = 4181;
const BASE = `http://127.0.0.1:${PORT}`;
const shots = process.argv[2];
const tutor = { name: 'Dana Reed', email: 'dana@example.test', access: { ok: true } };
const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--port', String(PORT), '--strictPort', '--host', '127.0.0.1'], { stdio: 'ignore' });
let browser;
const open = async (page) => {
  await page.getByRole('button', { name: 'Open menu' }).click();
  await page.waitForTimeout(450);
};
try {
  for (let i = 0; i < 60; i++) { if (await fetch(BASE).then(() => true, () => false)) break; await delay(250); }
  browser = await chromium.launch({ channel: 'chrome' });
  const sizes = { 'phone-small': { width: 320, height: 640 }, phone: { width: 375, height: 812 }, 'phone-landscape': { width: 740, height: 360 }, ipad: { width: 820, height: 1180 }, 'ipad-mini': { width: 768, height: 1024 }, 'laptop-1024': { width: 1024, height: 768 }, 'laptop-1100': { width: 1100, height: 800 }, 'laptop-1200': { width: 1200, height: 800 }, 'laptop-1279': { width: 1279, height: 800 } };
  for (const [name, viewport] of Object.entries(sizes)) {
    for (const signedIn of [true, false]) {
      const page = await browser.newPage({ viewport });
      await page.route('**/api/me', (route) => route.fulfill({ json: signedIn ? { tutor: { ...tutor, owner: name === 'ipad' } } : { tutor: null, signIn: null } }));
      await page.goto(BASE + '/');
      await page.waitForTimeout(300);
      await open(page);
      const menu = page.locator('#mobile-navigation');
      const panel = menu.locator('> div').nth(1);
      const label = `${name} ${signedIn ? 'in' : 'out'}`;
      assert.equal(await page.locator('header').getByRole('link', { name: /I'm a student/ }).count(), signedIn ? 0 : 1, `${label}: I'm a student only when signed out`);
      assert.equal(await menu.getAttribute('aria-hidden'), 'false', `${label}: open`);
      assert.equal(await menu.getByRole('link', { name: /Start teaching/ }).count(), 0, `${label}: no Start teaching in the menu`);
      for (const page_ of ['Tools', 'Games', 'Resources', 'How it works', 'About']) {
        assert.equal(await menu.getByRole('link', { name: page_, exact: true }).count(), 1, `${label}: ${page_}`);
      }
      assert.equal(await menu.getByRole('link', { name: 'My desk', exact: true }).count(), 0, `${label}: no duplicate My desk link`);
      if (signedIn) {
        for (const desk of ['Lesson plans', 'Calendar', 'Invoices', 'Progress reports']) {
          assert.equal(await menu.getByRole('link', { name: desk, exact: true }).count(), 1, `${label}: ${desk}`);
        }
        assert.equal(await menu.getByRole('link', { name: /Dana Reed/ }).getAttribute('href'), '/account', `${label}: name row opens Account`);
        assert.equal(await menu.getByRole('link', { name: 'Site admin' }).count(), name === 'ipad' ? 1 : 0, `${label}: Site admin only for the owner`);
        // Log out is reachable even on a short screen.
        const logOut = menu.getByRole('button', { name: 'Log out' });
        await logOut.scrollIntoViewIfNeeded();
        const box = await logOut.boundingBox();
        assert.ok(box && box.y + box.height <= viewport.height + 1, `${label}: Log out on screen`);
        // The menu's own list scrolls to its end.
        await menu.getByRole('link', { name: 'About', exact: true }).scrollIntoViewIfNeeded();
        const about = await menu.getByRole('link', { name: 'About', exact: true }).boundingBox();
        assert.ok(about && about.y + about.height <= viewport.height + 1, `${label}: About reachable`);
        assert.ok(await page.evaluate(([x, y]) => document.elementFromPoint(x, y)?.textContent === 'About', [about.x + 10, about.y + about.height / 2]), `${label}: About is on top, not covered`);
      } else {
        assert.equal(await menu.getByRole('link', { name: 'Sign in' }).count(), 1, `${label}: Sign in`);
      }
      const pb = await panel.boundingBox();
      const headerBottom = await page.evaluate(() => document.querySelector('header').getBoundingClientRect().bottom);
      assert.ok(Math.abs(pb.y - headerBottom) <= 1 && Math.abs(pb.y + pb.height - viewport.height) <= 1, `${label}: panel fills the screen under the header (${pb.y}, ${pb.height})`);
      assert.equal(await panel.evaluate((el) => getComputedStyle(el).backgroundColor), 'rgb(255, 255, 255)', `${label}: panel is solid white`);
      if (viewport.width >= 640) {
        assert.ok(pb.width <= 24 * 16 + 1, `${label}: side panel at most 24rem (${pb.width})`);
        assert.ok(Math.abs(pb.x + pb.width - viewport.width) <= 1, `${label}: panel on the right`);
      } else {
        assert.ok(Math.abs(pb.width - viewport.width) <= 1, `${label}: full width on phones`);
      }
      assert.equal(await page.evaluate(() => getComputedStyle(document.documentElement).overflow), 'hidden', `${label}: page behind does not scroll`);
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), `${label}: no sideways scroll`);
      if (shots) await page.screenshot({ path: `${shots}/menu-${name}-${signedIn ? 'in' : 'out'}.png` });
      // Tab stays inside the menu.
      for (let i = 0; i < 25; i++) {
        await page.keyboard.press('Tab');
        const inside = await page.evaluate(() => document.activeElement?.closest('#mobile-navigation') !== null || document.activeElement?.getAttribute('aria-controls') === 'mobile-navigation');
        assert.ok(inside, `${label}: Tab stays in the menu (step ${i})`);
      }
      // Escape closes and puts focus back on the menu button.
      await page.keyboard.press('Escape');
      await page.waitForTimeout(400);
      assert.equal(await menu.getAttribute('aria-hidden'), 'true', `${label}: Escape closes`);
      assert.equal(await page.evaluate(() => document.activeElement?.getAttribute('aria-controls')), 'mobile-navigation', `${label}: focus back on menu button`);
      assert.notEqual(await page.evaluate(() => getComputedStyle(document.documentElement).overflow), 'hidden', `${label}: page scrolls again`);
      // Tapping the dimmed page closes (tablets, where the page shows beside the panel).
      if (viewport.width >= 640) {
        await open(page);
        await page.mouse.click(20, viewport.height - 20);
        await page.waitForTimeout(400);
        assert.equal(await menu.getAttribute('aria-hidden'), 'true', `${label}: tap outside closes`);
      }
      // Following a link closes it.
      await open(page);
      await menu.getByRole('link', { name: 'Games', exact: true }).click();
      await page.waitForURL('**/games');
      await page.waitForTimeout(400);
      assert.equal(await page.locator('#mobile-navigation').getAttribute('aria-hidden'), 'true', `${label}: link closes`);
      await page.close();
      console.log(`ok ${label}`);
    }
  }
  // Reduced motion: no slide or fade.
  const page = await browser.newPage({ viewport: { width: 820, height: 1180 }, reducedMotion: 'reduce' });
  await page.route('**/api/me', (route) => route.fulfill({ json: { tutor } }));
  await page.goto(BASE + '/');
  await page.locator('#mobile-navigation > div:nth-child(2)').waitFor({ state: 'attached' });
  const duration = await page.evaluate(() => getComputedStyle(document.querySelector('#mobile-navigation > div:nth-child(2)')).transitionProperty);
  assert.equal(duration, 'none', 'reduced motion: no slide');
  await page.close();
  console.log('Mobile menu checks passed.');
} finally {
  await browser?.close();
  server.kill();
}
