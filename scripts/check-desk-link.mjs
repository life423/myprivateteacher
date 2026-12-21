// Signed-in teachers see a "My desk" page link beside Tools / Games / How it works / About in the wide
// bar, and the Start teaching buttons stay as they are. (The phone and tablet menu shows the desk as
// its own group: scripts/check-mobile-menu.mjs.) Serves the built site with /api/me faked, so run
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
  const sizes = { laptop: { width: 1280, height: 800 }, desktop: { width: 1680, height: 1000 } };
  for (const [name, viewport] of Object.entries(sizes)) {
    for (const signedIn of [true, false]) {
      const page = await browser.newPage({ viewport });
      await page.route('**/api/me', (route) => route.fulfill({ json: signedIn ? { tutor } : { tutor: null, signIn: null } }));
      await page.goto(BASE + '/');
      const wide = viewport.width >= 1024;
      if (!wide) {
        await page.getByRole('button', { name: 'Open menu' }).click();
        await page.waitForTimeout(400);
      }
      const where = wide ? page.getByRole('navigation', { name: 'Main navigation' }) : page.locator('#mobile-navigation');
      const desk = where.getByRole('link', { name: 'My desk', exact: true });
      if (signedIn) {
        await desk.waitFor();
        assert.equal(await desk.getAttribute('href'), '/lessons', `${name}: My desk goes to /lessons`);
        // Same look as the other page links.
        const about = where.getByRole('link', { name: 'About', exact: true });
        assert.equal(await desk.getAttribute('class'), await about.getAttribute('class'), `${name}: styled like About`);
      } else {
        await page.waitForTimeout(500);
        assert.equal(await desk.count(), 0, `${name}: no My desk signed out`);
      }
      assert.match(await page.locator('[data-hero-start]').innerText(), /Start teaching/, `${name}: hero keeps Start teaching`);
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), `${name}: no sideways scroll`);
      if (shots) await page.screenshot({ path: `${shots}/v2-${name}-${signedIn ? 'in' : 'out'}.png` });
      if (signedIn) {
        await desk.click();
        await page.waitForURL('**/lessons');
      }
      await page.close();
      console.log(`ok ${name} ${signedIn ? 'signed in' : 'signed out'}`);
    }
  }
  console.log('Desk link checks passed.');
} finally {
  await browser?.close();
  server.kill();
}
