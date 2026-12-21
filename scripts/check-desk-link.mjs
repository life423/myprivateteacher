// The wide header bar: the public pages, then Sign in / I'm a student when signed out, or the account
// menu (which holds My desk) when signed in, then Start teaching. Signed-in teachers get no My desk
// link and no I'm a student in the bar. (The phone and tablet menu: scripts/check-mobile-menu.mjs.) Serves the built site with /api/me faked, so run
// `npm run build` first. Headless; closes every window. Usage: node scripts/check-desk-link.mjs [shotsDir]
import { spawn } from 'node:child_process';
import assert from 'node:assert/strict';
import { setTimeout as delay } from 'node:timers/promises';
import { chromium } from '@playwright/test';

const PORT = 4179;
const BASE = `http://127.0.0.1:${PORT}`;
const shots = process.argv[2];
const tutor = { name: 'Dana Reed', email: 'dana@example.test', access: { ok: true } };
const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--port', String(PORT), '--strictPort', '--host', '127.0.0.1'], { stdio: 'ignore' });
let browser;
try {
  for (let i = 0; i < 60; i++) { if (await fetch(BASE).then(() => true, () => false)) break; await delay(250); }
  browser = await chromium.launch({ channel: 'chrome' });
  const sizes = { 'laptop-1024': { width: 1024, height: 768 }, 'laptop-1100': { width: 1100, height: 800 }, laptop: { width: 1280, height: 800 }, 'desktop-1440': { width: 1440, height: 900 }, desktop: { width: 1680, height: 1000 } };
  for (const [name, viewport] of Object.entries(sizes)) {
    for (const signedIn of [true, false]) {
      const page = await browser.newPage({ viewport });
      await page.route('**/api/me', (route) => route.fulfill({ json: signedIn ? { tutor } : { tutor: null, signIn: null } }));
      await page.goto(BASE + '/');
      await page.waitForTimeout(500);
      const bar = page.getByRole('navigation', { name: 'Main navigation' });
      for (const link of ['Tools', 'Games', 'Resources', 'How it works', 'About']) {
        assert.ok(await bar.getByRole('link', { name: link, exact: true }).isVisible(), `${name}: ${link} in the bar`);
      }
      // The bar shows only the public pages; the desk lives in the account menu.
      assert.equal(await bar.getByRole('link', { name: 'My desk', exact: true }).count(), 0, `${name}: no My desk link in the bar`);
      const student = bar.getByRole('link', { name: /I'm a student/ });
      // The site name stays on one line.
      const nameBox = await bar.getByText('My Private Teacher', { exact: true }).boundingBox();
      assert.ok(nameBox.height < 32, `${name}: site name on one line (${nameBox.height})`);
      if (signedIn) {
        assert.equal(await student.count(), 0, `${name}: no I'm a student for a signed-in teacher`);
        await bar.getByRole('button', { name: /Account menu/ }).click();
        const menu = page.getByRole('menu');
        assert.equal(await menu.getByRole('menuitem', { name: 'Lesson plans' }).getAttribute('href'), '/lessons', `${name}: desk in the account menu`);
        assert.match(await menu.innerText(), /My desk/i, `${name}: account menu names My desk`);
        await page.keyboard.press('Escape');
      } else {
        assert.ok(await student.isVisible(), `${name}: I'm a student signed out`);
        assert.ok(await bar.getByRole('link', { name: 'Sign in', exact: true }).isVisible(), `${name}: Sign in signed out`);
      }
      assert.match(await bar.getByRole('link', { name: /Start teaching/ }).innerText(), /Start teaching/, `${name}: Start teaching in the bar`);
      // Nothing in the bar overlaps or spills.
      assert.ok(await bar.evaluate((el) => el.scrollWidth <= el.clientWidth + 1), `${name}: bar fits`);
      assert.match(await page.locator('[data-hero-start]').innerText(), /Start teaching/, `${name}: hero keeps Start teaching`);
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), `${name}: no sideways scroll`);
      if (shots) await page.screenshot({ path: `${shots}/bar-${name}-${signedIn ? 'in' : 'out'}.png`, clip: { x: 0, y: 0, width: viewport.width, height: 90 } });
      await page.close();
      console.log(`ok ${name} ${signedIn ? 'signed in' : 'signed out'}`);
    }
  }
  console.log('Desk link checks passed.');
} finally {
  await browser?.close();
  server.kill();
}
