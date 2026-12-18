import assert from 'node:assert/strict';
import { expect } from '@playwright/test';
import { join } from 'node:path';

const panel = '[data-video-window]';
const incoming = '[data-video-media] .camera-frame > video';
const button = (page, name) => page.getByRole('button', { name, exact: true });
const center = box => ({ x: box.x + box.width / 2, y: box.y + box.height / 2 });
// The focused tile: arrows move it, Shift with Up or Right grows it, Down or Left shrinks it.
async function keys(page, key, times) {
  await page.locator(panel).focus();
  for (let i = 0; i < times; i++) await page.keyboard.press(key);
}
// Every corner handle must sit in its own corner of the tile.
async function verifyCorners(page, label) {
  const errors = await page.locator(panel).evaluate(node => {
    const box = node.getBoundingClientRect();
    return [...node.querySelectorAll('[data-resize-video]')].flatMap(grip => {
      const r = grip.getBoundingClientRect(), c = grip.dataset.resizeVideo;
      const ok = Math.abs((c.includes('w') ? r.left - box.left : box.right - r.right)) < 1 &&
        Math.abs((c.includes('n') ? r.top - box.top : box.bottom - r.bottom)) < 1;
      return ok ? [] : [c];
    });
  });
  assert.deepEqual(errors, [], label + ' corners ' + JSON.stringify(errors));
}

async function verifyBounds(page, label) {
  const errors = await page.locator(panel).evaluate(node => {
    const errors = [];
    const box = node.getBoundingClientRect();
    const frame = (node.closest('[data-video-boundary]') || document.querySelector('.wb-board')).getBoundingClientRect();
    const video = node.querySelector('[data-video-media] .camera-frame > video');
    const frameBox = video.getBoundingClientRect();
    if (Math.abs(frameBox.width - box.width) > 1 || Math.abs(frameBox.height - box.height) > 1) errors.push(['extra space', box, frameBox]);
    if (video.videoWidth && Math.abs(box.width - box.height * video.videoWidth / video.videoHeight) > 1) errors.push('wrong aspect ratio');
    const footer = document.querySelector('[data-board-footer]').getBoundingClientRect();
    if (box.left < frame.left - 1 || box.right > frame.right + 1 || box.top < frame.top - 1 || box.bottom > Math.min(frame.bottom, footer.top) + 1)
      errors.push(['out of bounds', box.toJSON(), frame.toJSON(), footer.top]);
    const targets = [];
    for (const control of node.querySelectorAll('button')) {
      const r = control.getBoundingClientRect();
      if (!r.width) continue;
      // At minimum zoom the whole picture can be just 72 by 128, or 128 by 72.
      const minWidth = control.matches('.lesson-self-preview') ? 44 : Math.min(44, Math.max(24, box.width / 4));
      if (r.width < minWidth - 0.1 || r.height < 44 || !control.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)) ||
          r.left < box.left - 1 || r.right > box.right + 1 || r.top < box.top - 1 || r.bottom > box.bottom + 1 ||
          targets.some(t => t.left < r.right - 1 && t.right > r.left + 1 && t.top < r.bottom - 1 && t.bottom > r.top + 1))
        errors.push([control.getAttribute('aria-label'), r.toJSON()]);
      targets.push(r);
    }
    return errors;
  });
  assert.deepEqual(errors, [], label + ' ' + JSON.stringify(errors));
}

async function checkToggles(page, action) {
  const bounds = await page.locator(panel).boundingBox();
  const controls = page.locator('.camera-toggles');
  const toggle = async (name, next, kind, enabled) => {
    await button(controls, name)[action]();
    await expect(button(controls, next)).toBeVisible();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    assert.deepEqual(await page.locator(panel).boundingBox(), bounds);
    const trackEnabled = await page.evaluate(kind =>
      window.connection?.getSenders?.().find(sender => sender.track?.kind === kind)?.track.enabled, kind);
    if (page.context().browser().browserType().name !== 'webkit') assert.equal(trackEnabled, enabled);
  };
  await toggle('Mute microphone', 'Unmute microphone', 'audio', false);
  await toggle('Turn camera off', 'Turn camera on', 'video', false);
  await toggle('Unmute microphone', 'Mute microphone', 'audio', true);
  await toggle('Turn camera on', 'Turn camera off', 'video', true);
}

export async function checkFloatingVideo(room, { drag, out, media, checkPlayback }) {
  const { tutor, student } = room;
  const pages = [tutor, student];
  const video = tutor.locator(incoming);
  const windowBox = tutor.locator(panel);
  const resize = tutor.locator('[data-resize-video="sw"]');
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
  await video.hover({ force: true });
  await verifyBounds(tutor, 'desktop');
  // Everything is on the tile: no separate Video controls popover.
  await expect(button(tutor, 'Video controls')).toHaveCount(0);
  for (const name of ['Expand video', 'Dock video in sidebar', 'Leave video']) await expect(button(windowBox, name)).toBeVisible();
  await expect(tutor.locator('[data-resize-video]')).toHaveCount(4);
  await verifyCorners(tutor, 'desktop');
  await capture('desktop');
  await checkToggles(tutor, 'click');
  const original = await windowBox.boundingBox();
  const grip = center(await resize.boundingBox());
  await drag(room, grip, { x: grip.x - 90, y: grip.y + 100 });
  const bigger = await windowBox.boundingBox();
  assert(bigger.width > original.width + 75, JSON.stringify([original, bigger]));
  await expect(tutor.getByRole('dialog')).toHaveCount(0);
  const point = await video.boundingBox();
  await drag(room, center(point), { x: 0, y: 890 });
  await video.hover({ force: true });
  const moved = await windowBox.boundingBox();
  assert(moved.x < bigger.x - 100 && moved.y > bigger.y + 100);
  await verifyBounds(tutor, 'snapped');
  await capture('snapped');
  // Each corner resizes, keeping the opposite corner in place.
  for (const corner of ['nw', 'ne', 'se', 'sw']) {
    await video.hover({ force: true });
    const before = await windowBox.boundingBox();
    const from = center(await tutor.locator(`[data-resize-video="${corner}"]`).boundingBox());
    const outward = { x: corner.includes('w') ? -40 : 40, y: corner.includes('n') ? -30 : 30 };
    await drag(room, from, { x: from.x - outward.x, y: from.y - outward.y });
    const after = await windowBox.boundingBox();
    assert(after.width < before.width - 20, corner + ' shrinks ' + JSON.stringify([before, after]));
    if (corner.includes('w')) assert(Math.abs(after.x + after.width - before.x - before.width) < 2, corner + ' keeps right edge');
    else assert(Math.abs(after.x - before.x) < 2, corner + ' keeps left edge');
    if (corner.includes('n')) assert(Math.abs(after.y + after.height - before.y - before.height) < 2, corner + ' keeps bottom edge');
    else assert(Math.abs(after.y - before.y) < 2, corner + ' keeps top edge');
  }
  // Keyboard: Shift+arrows resize, arrows move to the top right.
  const keyed = await windowBox.boundingBox();
  await keys(tutor, 'Shift+ArrowUp', 3);
  assert((await windowBox.boundingBox()).width > keyed.width + 20, 'Shift+ArrowUp grows the video');
  await keys(tutor, 'Shift+ArrowDown', 40);
  await expect.poll(async () => (await windowBox.boundingBox()).width).toBe(128);
  await keys(tutor, 'ArrowRight', 90);
  await keys(tutor, 'ArrowUp', 60);
  await verifyCorners(tutor, 'smallest');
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
    await video.hover({ force: true });
    await verifyBounds(tutor, width + 'x' + height);
    if ([320, 768, 740, 1366].includes(width)) await capture(width);
    assert.deepEqual(await studentState(), studentBefore);
  }
  await continuity();
  await expect.poll(async () => (await windowBox.boundingBox()).width).toBe(128);
  await tutor.evaluate(() => { document.documentElement.style.fontSize = '150%'; });
  await video.hover({ force: true });
  await verifyBounds(tutor, 'large text');
  await tutor.evaluate(() => { document.documentElement.style.removeProperty('font-size'); });
  await video.hover({ force: true });
  await button(tutor, 'Dock video in sidebar').click();
  await expect(windowBox).toHaveAttribute('data-video-window', 'sidebar');
  await continuity();
  assert.deepEqual(await studentState(), studentBefore);
}

export async function checkTouchWindow(room, { drag, out }) {
  const { tutor, student } = room;
  // A phone viewport alone doesn't rotate Chromium's 4:3 fake camera.
  // Send an actual changing frame through the call, keeping its audio track.
  if (room.cdp) await student.evaluate(() => {
    const getMedia = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
    navigator.mediaDevices.getUserMedia = async constraints => {
      const audio = await getMedia({ audio: constraints.audio });
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      window.setPortrait = portrait => {
        canvas.width = portrait ? 360 : 640;
        canvas.height = portrait ? 640 : 360;
      };
      window.setPortrait(true);
      let frame = 0;
      const paint = () => {
        ctx.fillStyle = '#136859';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.fillStyle = '#8df3d4';
        ctx.fillRect(0, frame++ * 10 % canvas.height, canvas.width, 40);
      };
      paint();
      const timer = setInterval(paint, 60);
      const track = canvas.captureStream(16).getVideoTracks()[0];
      track.addEventListener('ended', () => clearInterval(timer));
      audio.addTrack(track);
      return audio;
    };
  });
  await button(tutor, 'Start video').tap();
  await student.getByRole('button', { name: /Start video|Join .* on video/ }).tap();
  await expect(button(tutor.locator(panel), 'Leave video')).toBeVisible();
  await expect(button(tutor, 'Video controls')).toHaveCount(0);
  await expect(student.locator(incoming)).toBeVisible();
  await expect(student.getByRole('button', { name: /^(Expand video|Minimize video|Show video)/ })).toHaveCount(0);
  await expect(student.locator('[data-movable], [data-resize-video], button.lesson-self-preview')).toHaveCount(0);
  const cameraSize = async (width, height) => {
    await expect.poll(async () => {
      const box = await tutor.locator(panel).boundingBox();
      return [Math.round(box.width), Math.round(box.height)];
    }).toEqual([width, height]);
    await verifyBounds(tutor, 'camera ' + width + 'x' + height);
  };
  if (room.cdp) await cameraSize(108, 192);
  await checkToggles(tutor, 'tap');
  const original = await student.locator(panel).boundingBox();
  const picture = await student.locator(incoming).boundingBox();
  const x = picture.x + 20, y = picture.y + 20;
  await student.mouse.move(x, y);
  await student.mouse.down();
  await student.mouse.move(x - 80, y + 110, { steps: 6 });
  await student.mouse.up();
  assert.deepEqual(await student.locator(panel).boundingBox(), original, 'Student cannot move video');
  // A phone tile is narrow, so its call buttons span the bottom corners; the top
  // corners stay free. Against the top edge the tile slides down as it grows.
  const grip = tutor.locator('[data-resize-video="nw"]');
  const from = center(await grip.boundingBox());
  const beforeWidth = (await tutor.locator('[data-video-window]').boundingBox()).width;
  await drag(room, from, { x: from.x - 44, y: from.y });
  assert((await tutor.locator('[data-video-window]').boundingBox()).width > beforeWidth + 30, 'Resize by touch');
  await expect(tutor.getByRole('dialog')).toHaveCount(0);
  await verifyCorners(tutor, 'touch');
  await tutor.screenshot({ path: join(out, 'window-touch-resized.png') });
  await keys(tutor, 'Shift+ArrowDown', 40);

  if (room.cdp) {
    await cameraSize(72, 128);
    await checkToggles(tutor, 'tap');
    await student.evaluate(() => window.setPortrait(false));
    await cameraSize(128, 72);
    await checkToggles(tutor, 'tap');
    await student.evaluate(() => window.setPortrait(true));
    await cameraSize(72, 128);
    // On the smallest tile the buttons cover the bottom corners; the top left stays free,
    // and against the top edge the window slides down as it grows.
    const smallGrip = center(await tutor.locator('[data-resize-video="nw"]').boundingBox());
    await drag(room, smallGrip, { x: smallGrip.x - 40, y: smallGrip.y });
    assert((await tutor.locator(panel).boundingBox()).width > 100, 'Grow from the smallest portrait size');
  }
  await verifyBounds(tutor, 'after touch resize');
  assert.deepEqual(await student.locator(panel).boundingBox(), original);
}
