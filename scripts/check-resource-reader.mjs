// The PDF preview reader on /resources (src/site/ResourceReader.jsx): tapping a PDF's picture or
// Preview opens it inside the site (header still there) with its own address (?preview=<id>);
// arrow keys, the arrows, the page pictures and swiping turn pages; + and − zoom; after the last
// page come Download, Read next and Start teaching; Back to resources, Esc and Back return to the
// list with focus on the card; a shared link opens it straight away; each opening counts a preview.
// Serves the built site, so run `npm run build` first. Headless; closes every window.
// Usage: node scripts/check-resource-reader.mjs [shotsDir]
import { spawn } from 'node:child_process';
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { setTimeout as delay } from 'node:timers/promises';
import { chromium } from '@playwright/test';

const PORT = 4183;
const BASE = `http://127.0.0.1:${PORT}`;
const shots = process.argv[2];
if (shots) mkdirSync(shots, { recursive: true });
const ID = 'signs-of-dyslexia-checklist';
const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--port', String(PORT), '--strictPort', '--host', '127.0.0.1'], { stdio: 'ignore' });
let browser;
const events = [];
const page = async (viewport, extra = {}) => {
  const tab = await browser.newPage({ viewport, ...extra });
  await tab.route('**/api/me', (route) => route.fulfill({ json: { tutor: null, signIn: null } }));
  await tab.route('**/api/stats/hit', (route) => {
    const body = route.request().postDataJSON();
    if (body?.event) events.push(body.event);
    return route.fulfill({ status: 204 });
  });
  const errors = [];
  tab.on('pageerror', (e) => errors.push(e.message));
  tab.errors = errors;
  return tab;
};
const reader = (tab, name = /Signs of dyslexia checklist/) => tab.getByRole('region', { name });
const pageLine = (tab) => reader(tab).locator('[aria-live="polite"]');
const shot = (tab, name) => shots && tab.screenshot({ path: `${shots}/${name}.png` });

try {
  for (let i = 0; i < 60; i++) { if (await fetch(BASE).then(() => true, () => false)) break; await delay(250); }
  browser = await chromium.launch({ channel: 'chrome', headless: true });

  // Desktop: open from the picture, keys, zoom, Esc.
  {
    const tab = await page({ width: 1440, height: 900 });
    await tab.goto(`${BASE}/resources/for-parents`);
    const picture = tab.getByRole('link', { name: 'Preview the Signs of dyslexia checklist for parents PDF' });
    await tab.evaluate(() => window.scrollTo({ top: 300, behavior: 'instant' }));
    const listY = await tab.evaluate(() => window.scrollY);
    await picture.click();
    await reader(tab).waitFor();
    assert.match(tab.url(), /\/resources\/for-parents\?preview=signs-of-dyslexia-checklist$/, 'own address');
    await tab.waitForFunction(() => [...document.querySelectorAll('section img[alt^="Page 1 of"]')].every((img) => img.complete && img.naturalWidth > 0));
    assert.equal(await pageLine(tab).innerText().then((t) => t.startsWith('Page 1 of 2')), true, 'page 1');
    assert.equal(await tab.evaluate(() => document.activeElement?.tagName), 'H1', 'focus on the title');
    assert.equal(await tab.getByRole('navigation', { name: /main/i }).or(tab.locator('header')).first().isVisible(), true, 'site header stays');
    const box = await reader(tab).locator('img[alt^="Page 1 of"]').boundingBox();
    assert.ok(box.height > 600, `page fills the height (${box.height})`);
    await delay(300);
    await shot(tab, 'desktop-page1');
    await tab.keyboard.press('ArrowRight');
    await tab.waitForFunction(() => document.querySelector('section [aria-live]')?.textContent.startsWith('Page 2'));
    await delay(500);
    await shot(tab, 'desktop-page2');
    await tab.keyboard.press('+');
    await reader(tab).getByRole('button', { name: /Zoom 150%/ }).waitFor();
    const zoomed = await reader(tab).locator('img[alt^="Page 2 of"]').boundingBox();
    assert.ok(zoomed.width > box.width * 1.4, 'zoomed in');
    await shot(tab, 'desktop-zoom');
    await tab.keyboard.press('0');
    await reader(tab).getByRole('button', { name: 'Page 1' }).click();
    await tab.waitForFunction(() => document.querySelector('section [aria-live]')?.textContent.startsWith('Page 1'));
    // After the last page: what next.
    await tab.keyboard.press('End');
    await tab.waitForFunction(() => document.querySelector('section [aria-live]')?.textContent.startsWith('What next'));
    await delay(500);
    await shot(tab, 'desktop-what-next');
    assert.equal(await reader(tab).getByRole('link', { name: /Start teaching/ }).count(), 1, 'start teaching at the end');
    await tab.keyboard.press('Home');
    await tab.waitForFunction(() => document.querySelector('section [aria-live]')?.textContent.startsWith('Page 1'));
    const download = reader(tab).getByRole('link', { name: 'Download PDF' }).first();
    assert.equal(await download.getAttribute('href'), `/resources/${ID}.pdf`, 'download inside');
    await tab.keyboard.press('Escape');
    await reader(tab).waitFor({ state: 'detached' });
    assert.match(tab.url(), /\/resources\/for-parents$/, 'address back');
    await delay(600);
    assert.equal(await tab.evaluate(() => window.scrollY), listY, 'back where the list was');
    assert.equal(await tab.evaluate(() => document.activeElement?.getAttribute('aria-label')), 'Preview the Signs of dyslexia checklist for parents PDF', 'focus back on the picture');
    assert.equal(await tab.evaluate(() => document.documentElement.style.overflow), '', 'page scrolls again');
    // Read next, then Back to resources goes all the way back to the list.
    await tab.getByRole('link', { name: 'Preview the Signs of dyslexia checklist for parents', exact: true }).click();
    await reader(tab).waitFor();
    await tab.keyboard.press('End');
    await delay(500);
    const nextLink = reader(tab).getByRole('link', { name: /Look inside/ }).first();
    const nextName = (await nextLink.innerText()).split('\n')[0];
    await nextLink.click();
    await reader(tab, nextName).waitFor();
    await reader(tab, nextName).getByRole('button', { name: 'Back to resources' }).click();
    await tab.locator('[data-preview-for]').first().waitFor();
    assert.match(tab.url(), /\/resources\/for-parents$/, 'back to the list');
    // Read next, then the browser's Back and Forward, then Back to resources: still the list.
    await tab.getByRole('link', { name: 'Preview the Signs of dyslexia checklist for parents', exact: true }).click();
    await reader(tab).waitFor();
    await tab.keyboard.press('End');
    await delay(500);
    await reader(tab).getByRole('link', { name: /Look inside/ }).first().click();
    await reader(tab, nextName).waitFor();
    await tab.goBack();
    await reader(tab).waitFor();
    await tab.goForward();
    await reader(tab, nextName).waitFor();
    await reader(tab, nextName).getByRole('button', { name: 'Back to resources' }).click();
    await tab.locator('[data-preview-for]').first().waitFor();
    assert.match(tab.url(), /\/resources\/for-parents$/, 'back to the list after Back and Forward');
    // The header's Resources link while reading: the list.
    await tab.getByRole('link', { name: 'Preview the Signs of dyslexia checklist for parents', exact: true }).click();
    await reader(tab).waitFor();
    await tab.locator('header').getByRole('link', { name: 'Resources', exact: true }).first().click();
    await tab.locator('[data-preview-for]').first().waitFor();
    assert.equal(await reader(tab).count(), 0, 'header link closes the reader');
    assert.match(tab.url(), /\/resources$/, 'header link goes to Resources');
    await tab.goto(`${BASE}/resources/for-parents`);
    // Preview button, then Back closes it.
    await tab.getByRole('link', { name: 'Preview the Signs of dyslexia checklist for parents', exact: true }).click();
    await reader(tab).waitFor();
    await tab.goBack();
    await reader(tab).waitFor({ state: 'detached' });
    assert.match(tab.url(), /\/resources\/for-parents$/, 'Back closes');
    assert.deepEqual(tab.errors, [], 'no errors');
    await tab.close();
  }

  // A shared link opens it; closing takes ?preview out of the address.
  {
    const tab = await page({ width: 1180, height: 820 }, { deviceScaleFactor: 2, hasTouch: true, isMobile: true });
    await tab.goto(`${BASE}/resources?preview=${ID}`);
    await reader(tab).waitFor();
    await delay(400);
    await shot(tab, 'ipad-landscape');
    await reader(tab).getByRole('button', { name: /Back/ }).click();
    await reader(tab).waitFor({ state: 'detached' });
    assert.match(tab.url(), /\/resources$/, 'link closed');
    // A shared link, then Read next, then Back to resources: the list, not the first preview.
    await tab.goto(`${BASE}/resources?preview=${ID}`);
    await reader(tab).waitFor();
    await reader(tab).getByRole('button', { name: 'What next' }).last().click().catch(() => tab.keyboard.press('End'));
    await delay(600);
    const shared = reader(tab).getByRole('link', { name: /Look inside/ }).first();
    const sharedNext = (await shared.innerText()).split('\n')[0];
    await shared.click();
    await reader(tab, sharedNext).waitFor();
    await reader(tab, sharedNext).getByRole('button', { name: /Back/ }).first().click();
    await tab.locator('[data-preview-for]').first().waitFor();
    assert.match(tab.url(), /\/resources$/, 'shared chain closes to the list');
    assert.equal(await tab.getByRole('region', { name: /Signs of dyslexia/ }).count(), 0, 'no preview left open');
    assert.deepEqual(tab.errors, [], 'no errors');
    await tab.close();
  }

  // Phone: swipe to page 2, Download at the bottom.
  {
    const tab = await page({ width: 390, height: 844 }, { deviceScaleFactor: 3, hasTouch: true, isMobile: true });
    await tab.goto(`${BASE}/resources/for-parents`);
    await tab.getByRole('link', { name: 'Preview the Signs of dyslexia checklist for parents PDF' }).tap();
    await reader(tab).waitFor();
    await delay(400);
    await shot(tab, 'phone-page1');
    const bar = await reader(tab).getByRole('link', { name: 'Download PDF' }).last().boundingBox();
    assert.ok(bar && bar.y + bar.height <= 844, 'download visible');
    const img = await reader(tab).locator('img[alt^="Page 1 of"]').boundingBox();
    assert.ok(img.width >= 350, `page fits the width (${img.width})`);
    // A swipe with a finger: the pages move a page width and snap.
    const cdp = await tab.context().newCDPSession(tab);
    const touch = (type, touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
    await touch('touchStart', [{ x: 320, y: 400 }]);
    for (let i = 1; i <= 12; i++) { await touch('touchMove', [{ x: 320 - i * 22, y: 400 }]); await delay(16); }
    await touch('touchEnd', []);
    await tab.waitForFunction(() => document.querySelector('section [aria-live]')?.textContent.startsWith('Page 2'), null, { timeout: 4000 });
    await delay(400);
    await shot(tab, 'phone-page2');
    // A pinch zooms the page, not the whole screen.
    await touch('touchStart', [{ x: 170, y: 400, id: 1 }, { x: 220, y: 400, id: 2 }]);
    for (let i = 1; i <= 8; i++) { await touch('touchMove', [{ x: 170 - i * 12, y: 400, id: 1 }, { x: 220 + i * 12, y: 400, id: 2 }]); await delay(16); }
    await touch('touchEnd', []);
    const pinched = await reader(tab).locator('img[alt^="Page 2 of"]').boundingBox();
    assert.ok(pinched.width > img.width * 1.5, `pinch zooms (${pinched.width})`);
    await delay(200);
    await shot(tab, 'phone-pinch');
    assert.deepEqual(tab.errors, [], 'no errors');
    await tab.close();
  }

  // Less motion: no animation on opening.
  {
    const tab = await page({ width: 1280, height: 800 }, { reducedMotion: 'reduce' });
    await tab.goto(`${BASE}/resources?preview=${ID}`);
    await reader(tab).waitFor();
    assert.equal(await reader(tab).evaluate((el) => getComputedStyle(el).animationName), 'none', 'no animation');
    await tab.close();
  }

  assert.ok(events.filter((e) => e === `preview:${ID}`).length >= 4, `previews counted (${events.join(', ')})`);
  // The cards: a Preview button beside Download.
  {
    for (const [name, viewport] of [['cards-desktop', { width: 1440, height: 900 }], ['cards-phone', { width: 390, height: 844 }]]) {
      const tab = await page(viewport);
      await tab.goto(`${BASE}/resources/for-parents`);
      await tab.getByRole('link', { name: 'Preview the Signs of dyslexia checklist for parents', exact: true }).scrollIntoViewIfNeeded();
      if (name === 'cards-desktop') await tab.getByRole('link', { name: 'Preview the Signs of dyslexia checklist for parents PDF' }).hover();
      await delay(300);
      await shot(tab, name);
      await tab.close();
    }
  }
  console.log('Resource reader: all checks passed');
} finally {
  await browser?.close();
  server.kill();
}
