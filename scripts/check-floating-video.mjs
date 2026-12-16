import assert from 'node:assert/strict';
import { expect } from '@playwright/test';
import { join } from 'node:path';

const panel = '[data-video-window]';
const incoming = '[data-video-media] .camera-frame > video';
const button = (page, name) => page.getByRole('button', { name, exact: true });

async function verifyBounds(page, label) {
  const errors = await page.locator(panel).evaluate(node => {
    const errors = [];
    const box = node.getBoundingClientRect();
    const frame = (node.closest('[data-video-boundary]') || document.querySelector('.wb-board')).getBoundingClientRect();
    const footer = document.querySelector('[data-board-footer]').getBoundingClientRect();
    if (box.left < frame.left - 1 || box.right > frame.right + 1 || box.top < frame.top - 1 || box.bottom > Math.min(frame.bottom, footer.top) + 1)
      errors.push(['out of bounds', box.toJSON(), frame.toJSON(), footer.top]);
    for (const control of node.querySelectorAll('button')) {
      const r = control.getBoundingClientRect();
      if (!r.width) continue;
      if (r.width < 44 || r.height < 44 || !control.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)))
        errors.push([control.getAttribute('aria-label'), r.toJSON()]);
    }
    return errors;
  });
  assert.deepEqual(errors, [], label + ' ' + JSON.stringify(errors));
}

export async function checkFloatingVideo(room, { drag, out, media, checkPlayback }) {
  const { tutor, student } = room;
  const pages = [tutor, student];
  const video = tutor.locator(incoming);
  const windowBox = tutor.locator(panel);
  const resize = tutor.locator('[data-resize-video]');
  const studentState = () => student.evaluate(() => ['[data-board-surface]', '[data-video-media]', '.lesson-self-preview']
    .map(s => document.querySelector(s).getBoundingClientRect().toJSON()));
  const studentBefore = await studentState();
  const capture = name => tutor.screenshot({ path: join(out, 'floating-' + name + '.png') });
  await Promise.all(pages.map(page => page.evaluate(selector => {
    const player = document.querySelector(selector);
    window.originalCall = { connection: window.connection, player, stream: player.srcObject };
  }, incoming)));
  const continuity = async () => {
    for (const page of pages) {
      assert(await page.evaluate(selector => {
        const { connection, player, stream } = window.originalCall;
        return window.connection === connection && document.querySelector(selector) === player &&
          player.srcObject === stream && !player.muted &&
          [...document.querySelectorAll('video')].filter(node => !node.muted).length === 1;
      }, incoming), 'One original connection, stream and audio player');
    }
    if (media) await Promise.all(pages.map(checkPlayback));
  };
  await expect(student.locator('[data-movable], [data-resize-video], button.lesson-self-preview')).toHaveCount(0);
  await expect(button(student, 'Float video over board')).toHaveCount(0);
  await button(tutor, 'Float video over board').click();
  await expect(windowBox).toHaveAttribute('data-video-window', 'floating');
  await video.hover();
  await verifyBounds(tutor, 'desktop');
  await capture('desktop');
  const original = await windowBox.boundingBox();
  const grip = await resize.boundingBox();
  await drag(room, { x: grip.x + 22, y: grip.y + 22 }, { x: grip.x - 90, y: grip.y + 100 });
  const bigger = await windowBox.boundingBox();
  assert(bigger.width > original.width + 75, JSON.stringify([original, bigger]));
  await expect(tutor.getByRole('dialog')).toHaveCount(0);
  const point = await video.boundingBox();
  await drag(room, { x: point.x + 30, y: point.y + 30 }, { x: 0, y: 890 });
  await video.hover();
  const moved = await windowBox.boundingBox();
  assert(moved.x < bigger.x - 100 && moved.y > bigger.y + 100);
  await verifyBounds(tutor, 'snapped');
  await capture('snapped');
  await resize.press('Enter');
  const dialog = tutor.getByRole('dialog', { name: 'Video position and size' });
  await dialog.getByRole('slider').press('Home');
  await button(dialog, 'Top right').click();
  await button(dialog, 'Done').click();
  await expect(dialog).toHaveCount(0);
  await expect.poll(async () => (await windowBox.boundingBox()).width).toBe(288);
  await continuity();
  assert.deepEqual(await studentState(), studentBefore);
  await button(tutor, 'Expand video').press('Enter');
  await expect(student.getByText('Tutor-led video')).toBeVisible();
  await button(tutor, 'Back to board').click();
  await expect(student.locator('[data-video-stage]')).toHaveCount(0);
  await expect(windowBox).toHaveAttribute('data-video-window', 'floating');
  await continuity();
  for (const [width, height] of [
    [320, 480], [320, 568], [352, 760], [353, 760], [360, 640], [375, 667], [393, 852], [412, 915], [430, 932],
    [568, 320], [667, 375], [740, 390], [844, 390], [896, 414], [600, 960], [768, 1024], [820, 1180], [900, 600],
    [1024, 600], [1024, 720], [1180, 560], [1280, 720], [1366, 768], [1536, 864], [1920, 1080], [2560, 1440], [1440, 900],
  ]) {
    await tutor.setViewportSize({ width, height });
    await tutor.waitForTimeout(240);
    await video.hover();
    await verifyBounds(tutor, width + 'x' + height);
    if ([320, 768, 740, 1366].includes(width)) await capture(width);
    assert.deepEqual(await studentState(), studentBefore);
  }
  await continuity();
  await expect.poll(async () => (await windowBox.boundingBox()).width).toBe(288);
  await tutor.evaluate(() => { document.documentElement.style.fontSize = '150%'; });
  await video.hover();
  await verifyBounds(tutor, 'large text');
  await tutor.evaluate(() => { document.documentElement.style.removeProperty('font-size'); });
  await button(tutor, 'Dock video in sidebar').click();
  await expect(windowBox).toHaveAttribute('data-video-window', 'sidebar');
  await continuity();
  assert.deepEqual(await studentState(), studentBefore);
}

export async function checkTouchWindow(room, { drag, out }) {
  const { tutor, student } = room;
  await button(tutor, 'Start video').tap();
  await student.getByRole('button', { name: /Start video|Join .* on video/ }).tap();
  await Promise.all([tutor, student].map(page => expect(button(page, 'Expand video')).toBeVisible()));
  await expect(student.locator('[data-movable], [data-resize-video], button.lesson-self-preview')).toHaveCount(0);
  const original = await student.locator(panel).boundingBox();
  const picture = await student.locator(incoming).boundingBox();
  const x = picture.x + 20, y = picture.y + 20;
  await student.mouse.move(x, y);
  await student.mouse.down();
  await student.mouse.move(x - 80, y + 110, { steps: 6 });
  await student.mouse.up();
  assert.deepEqual(await student.locator(panel).boundingBox(), original, 'Student cannot move video');
  const grip = tutor.locator('[data-resize-video]');
  const from = await grip.boundingBox();
  const beforeWidth = (await tutor.locator('[data-video-window]').boundingBox()).width;
  await drag(room, { x: from.x + 22, y: from.y + 22 }, { x: from.x - 22, y: from.y + 55 });
  assert((await tutor.locator('[data-video-window]').boundingBox()).width > beforeWidth + 30, 'Resize by touch');
  await expect(tutor.getByRole('dialog')).toHaveCount(0);
  await grip.tap();
  const position = tutor.getByRole('dialog', { name: 'Video position and size' });
  await expect(position).toBeVisible();
  await tutor.screenshot({ path: join(out, 'window-position.png') });
  await position.getByRole('slider').press('Home');
  await position.getByRole('button', { name: 'Done' }).tap();
  await expect(position).toHaveCount(0);

  await verifyBounds(tutor, 'after touch resize');
  assert.deepEqual(await student.locator(panel).boundingBox(), original);
}
