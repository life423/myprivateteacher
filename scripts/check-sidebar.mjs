import assert from 'node:assert/strict';
import { join } from 'node:path';
import { expect } from '@playwright/test';

const resize = page => page.getByRole('separator', { name: 'Resize lesson sidebar' });
const button = (page, name) => page.getByRole('button', { name, exact: true });
const board = page => page.evaluate(() => {
  const surface = document.querySelector('[data-board-surface]');
  return {
    bounds: surface.getBoundingClientRect().toJSON(),
    view: surface.querySelector('svg[role="img"]').getAttribute('viewBox'),
    tiles: [...surface.querySelectorAll('[data-letter-tile]')].map(tile => tile.getBoundingClientRect().toJSON()),
    messages: window.smokeReceived.map(m => m.t).filter(t => t !== 'pong'),
  };
});

export async function checkSidebar(room, { out, drag, activate, materials, sizes }) {
  const { tutor, student, mobile } = room;
  const grip = resize(tutor);
  const sidebar = tutor.locator('[data-workspace-sidebar]');
  const library = tutor.locator('#tutor-picture-library');
  const checkWindow = async (w, h) => {
    const rect = await library.boundingBox();
    assert(Math.abs(rect.x * 2 + rect.width - w) < 2 && Math.abs(rect.y * 2 + rect.height - h) < 2,
      `Material window must be centered at ${w}×${h}`);
    if (w >= 640 && h > 500) assert(rect.x >= 15 && rect.y >= 15, 'Leave space around the window');
    else assert(rect.width === w && rect.height === h, 'Use the available space on small screens');
    await expect(button(library, 'Close')).toBeFocused();
    await expect(student.getByRole('dialog')).toHaveCount(0);
  };
  const shot = name => tutor.screenshot({ path: join(out, 'sidebar-' + name + '.png'), animations: 'disabled' });
  const layout = async (page, width, height) => {
    await page.setViewportSize({ width, height });
    await page.waitForTimeout(160);
  };
  const width = async () => (await sidebar.boundingBox()).width;
  const move = async distance => {
    const r = await grip.boundingBox();
    const x = r.x + r.width / 2, y = r.y + r.height / 2;
    await drag(room, { x, y }, { x: x - distance, y });
  };
  await layout(tutor, 1440, 900);
  const marks = button(tutor, 'Teaching marks');
  await marks.press('Enter');
  await expect(library).toHaveAccessibleName('Teaching marks');
  await checkWindow(1440, 900);
  await tutor.keyboard.press('Shift+Tab');
  await expect(button(library, 'Add Syllable scoop')).toBeFocused();
  await tutor.keyboard.press('Escape');
  await expect(marks).toBeFocused();
  await tutor.getByRole('tab', { name: 'Pictures' }).press('Enter');
  await expect(library).toHaveAccessibleName('Picture library');
  await tutor.mouse.click(12, 400);
  await expect(library).toBeHidden();
  await expect(tutor.getByRole('tab', { name: 'Pictures' })).toBeFocused();
  await materials(tutor, 'Letters');
  await button(tutor, 'Add a tile').click();
  await expect(student.locator('[data-letter-tile]')).toHaveCount(1);
  await move(120);
  await expect.poll(width).toBe(400);
  await shot(mobile ? 'touch-wide' : 'wide');
  await grip.press('ArrowRight');
  await expect.poll(width).toBe(392);
  await activate(room, grip);
  await activate(room, button(tutor, 'Default'));
  await expect.poll(width).toBe(280);
  for (const [w, h] of sizes) {
    await layout(student, w, h);
    await expect(resize(student)).toHaveCount(0);
    if (w === 393 || w === 1280) await button(student, 'Zoom in').click();
    await student.waitForTimeout(150);
    const before = await board(student);
    const sent = await tutor.evaluate(() => window.smokeSent.length);
    await grip.press('End');
    await expect.poll(width).toBe(480);
    await grip.press('Home');
    await expect.poll(width).toBe(256);
    await move(80);
    await expect.poll(width).toBe(336);
    await student.waitForTimeout(120);
    assert.deepEqual(await board(student), before, 'Student changed while resizing at ' + w + 'x' + h);
    assert.deepEqual(await tutor.evaluate(n => window.smokeSent.slice(n).map(m => m.t).filter(t => t !== 'ping'), sent), []);
  }
  await grip.dblclick();
  await expect.poll(width).toBe(280);
  for (const [w, h] of sizes) {
    await layout(tutor, w, h);
    if (await grip.isVisible()) {
      await grip.press('End');
      assert(await width() <= Math.min(480, w * 0.35));
      assert((await tutor.locator('[data-board-surface]').boundingBox()).width > 560);
      await grip.press('Home');
      await expect.poll(width).toBe(256);
      await expect(button(tutor, 'Picture library')).toHaveCount(0);
    }
    if ([320, 393, 740, 768, 1024, 1440].includes(w)) await shot(w + '-letters');
    await materials(tutor, 'Pictures');
    await expect(library).toBeInViewport({ ratio: 0.99 });
    await expect(button(library, 'Upload picture')).toBeVisible();
    await checkWindow(w, h);
    if ([320, 393, 740, 768, 1024, 1440].includes(w)) await shot(w + '-library');
    assert(await library.evaluate(el => el.scrollWidth <= el.clientWidth && el.querySelector('[data-picture-library-scroll]').scrollWidth <= el.clientWidth));
    await activate(room, button(library, 'Close'));
    await materials(tutor, 'Worksheets');
    await expect(library).toHaveAccessibleName('Worksheet library');
    await expect(button(library, 'Upload worksheet')).toBeVisible();
    await checkWindow(w, h);
    if ([393, 1440].includes(w)) await shot(w + '-worksheets');
    await tutor.keyboard.press('Escape');
    await expect(library).toHaveAttribute('aria-label', 'Picture library');
    await materials(tutor, 'Letters');
    assert(await tutor.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'Overflow at ' + w);
  }
  await layout(tutor, 1440, 900);
  await materials(tutor, 'Pictures');
  await button(library, 'Add face from Smoke card 01').click();
  await expect(student.locator('[data-picture-piece]')).toHaveCount(1);
  await expect(tutor.getByRole('list', { name: 'Recent pictures' })).toBeVisible();
  await shot(mobile ? 'touch-recent' : 'recent');
  await button(sidebar, 'Add face from Smoke card 01').click();
  await expect(student.locator('[data-picture-piece]')).toHaveCount(2);
  await button(sidebar, 'Browse all pictures').click();
  await library.getByRole('checkbox', { name: 'Keep library open' }).check();
  await button(library, 'Add face from Smoke card 02').click();
  await expect(student.locator('[data-picture-piece]')).toHaveCount(3);
  await expect(library).toBeInViewport();
  await library.getByRole('checkbox', { name: 'Keep library open' }).uncheck();
  await button(library, 'Close').click();
  await expect(sidebar.getByRole('list', { name: 'Recent pictures' }).locator('li').first()).toContainText('Smoke card 02');
  await materials(tutor, 'Worksheets');
  await library.locator('input[type=file]').setInputFiles(join('src', 'whiteboard', 'fixtures', 'lip-biter-240.jpg'));
  await expect(student.locator('[data-picture-piece]')).toHaveCount(4);
  await expect(tutor.getByRole('list', { name: 'Recent worksheets' })).toBeVisible();
  await button(sidebar, 'Choose a part of lip-biter-240.jpg').click();
  await expect(library).toHaveAccessibleName('Worksheet library');
  await expect(button(library, 'Magic select')).toBeVisible();
  await button(library, 'All worksheets').click();
  await expect(button(library, 'Upload worksheet')).toBeVisible();
  await button(library, 'Close').click();
  return { sizes, privateResize: true, touch: Boolean(room.cdp), reuse: true };
}
