// The way back to a signed-in teacher's desk from the public pages: the header button, the
// account menu, the phone menu, and the hero. Serves the built site with /api/me faked, so it
// needs `npm run build` first. Headless; closes every window. Usage: node scripts/check-desk-link.mjs [shotsDir]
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
  const sizes = { phone: { width: 375, height: 812 }, ipad: { width: 820, height: 1180 }, laptop: { width: 1280, height: 800 }, desktop: { width: 1680, height: 1000 } };
  for (const [name, viewport] of Object.entries(sizes)) {
    for (const signedIn of [true, false]) {
      const page = await browser.newPage({ viewport });
      await page.route('**/api/me', (route) => route.fulfill({ json: signedIn ? { tutor } : { tutor: null, signIn: null } }));
      for (const path of ['/', '/how-it-works']) {
        await page.goto(BASE + path);
        const bar = page.getByRole('navigation', { name: 'Main navigation' });
        const desk = bar.getByRole('link', { name: 'My desk' });
        if (!signedIn) {
          await page.waitForTimeout(300);
          assert.equal(await desk.count(), 0, `${name} ${path}: no desk link signed out`);
          continue;
        }
        await desk.waitFor();
        assert.equal(await desk.getAttribute('href'), '/lessons', `${name} ${path}: desk goes to /lessons`);
        // No sideways scroll at any width.
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), `${name} ${path}: no sideways scroll`);
        if (path === '/') {
          const hero = page.locator('[data-hero-start]');
          assert.equal(await hero.getAttribute('href'), '/lessons');
          assert.match(await hero.innerText(), /Go to my desk/);
          if (shots) await page.screenshot({ path: `${shots}/${name}-signed-in.png` });
        }
      }
      if (signedIn) {
        await page.goto(BASE + '/');
        const wide = viewport.width >= 1024;
        if (wide) {
          await page.getByRole('button', { name: /Account menu for/ }).click();
          const menu = page.getByRole('menu');
          for (const label of ['Lesson plans', 'Calendar', 'Invoices', 'Progress reports', 'Start a lesson', 'My account', 'Sign out']) {
            assert.ok(await menu.getByRole('menuitem', { name: label }).isVisible(), `${name}: menu has ${label}`);
          }
          if (shots) await page.screenshot({ path: `${shots}/${name}-menu.png` });
          await page.keyboard.press('Escape');
          assert.equal(await menu.count(), 0, `${name}: Escape closes the menu`);
        } else {
          await page.getByRole('button', { name: 'Open menu' }).click();
          const panel = page.locator('#mobile-navigation');
          for (const label of ['Lesson plans', 'Calendar', 'Invoices', 'Progress reports', 'Start a lesson']) {
            await panel.getByRole('link', { name: label }).waitFor();
          }
          assert.ok(await panel.getByRole('link', { name: /I'm a student/ }).isVisible(), `${name}: students still have a way in`);
          await page.waitForTimeout(400); // let the menu finish opening
          if (shots) await page.screenshot({ path: `${shots}/${name}-menu.png`, fullPage: true });
        }
        await page.getByRole('navigation', { name: 'Main navigation' }).getByRole('link', { name: 'My desk' }).click({ force: !wide });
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
