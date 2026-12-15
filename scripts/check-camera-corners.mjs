import assert from 'node:assert/strict';
import { join } from 'node:path';
import { expect } from '@playwright/test';

const button = (page, name) => page.getByRole('button', { name, exact: true });

async function checkPlayback(page) {
  await page.waitForFunction(() => {
    const video = document.querySelector('.lesson-self-preview video');
    const peer = document.querySelector('[data-video-media] .camera-frame > video');
    return video?.videoWidth && peer?.videoWidth && !video.paused && !peer.paused &&
      video.srcObject !== peer.srcObject && video.muted && !peer.muted && video.playsInline;
  });
  const read = () => page.evaluate(async () => {
    const stats = [...(await window.connection.getStats()).values()].filter(s => s.type === 'inbound-rtp');
    const track = kind => stats.find(s => (s.kind || s.mediaType) === kind);
    return {
      audio: track('audio')?.packetsReceived,
      energy: track('audio')?.totalAudioEnergy,
      frames: track('video')?.framesDecoded,
      self: document.querySelector('.lesson-self-preview video').currentTime,
      peer: document.querySelector('[data-video-media] .camera-frame > video').currentTime,
    };
  });
  const before = await read();
  await expect.poll(async () => {
    const after = await read();
    return after.audio > before.audio && after.frames > before.frames && after.self > before.self &&
      after.peer > before.peer && (before.energy == null || after.energy > before.energy);
  }).toBe(true);
}

async function checkCorner(page, corner, expanded = false) {
  const preview = page.locator('.lesson-self-preview');
  await expect(preview).toHaveCount(1);
  await expect(preview).toHaveAttribute('data-corner', corner);
  await expect(preview).toBeVisible();
  const bounds = await preview.evaluate(button => {
    const rect = button.getBoundingClientRect();
    const frame = button.closest('.camera-frame');
    const box = frame.getBoundingClientRect();
    const picture = frame.querySelector(':scope > video').getBoundingClientRect();
    const inside = picture.width < 112 || picture.height < 90 ||
      (rect.left >= picture.left - 1 && rect.right <= picture.right + 1 && rect.top >= picture.top - 1 && rect.bottom <= picture.bottom + 1);
    const hit = document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2);
    return { inside, visible: button.contains(hit), width: rect.width, height: rect.height,
      top: rect.top - box.top, left: rect.left - box.left, right: box.right - rect.right };
  });
  assert(bounds.inside && bounds.visible && bounds.width >= 59 && bounds.height >= 44 && bounds.top >= 0 &&
    bounds.left >= -1 && bounds.right >= -1 && bounds[corner] < bounds[corner === 'left' ? 'right' : 'left'],
  'Unexpected self preview at ' + JSON.stringify({ size: page.viewportSize(), bounds, corner, expanded }));
  return Math.round(bounds.width);
}

export async function checkCameraCorners({ tutor, student }, { out, materials, media }) {
  const pages = [tutor, student];
  const shot = name => tutor.screenshot({ path: join(out, name + '.png') });
  await button(tutor, 'Start video').click();
  await student.getByRole('button', { name: /Start video|Join .* on video/ }).click();
  await Promise.all(pages.map(p => expect(button(p, 'Expand video')).toBeVisible()));
  if (media) await Promise.all(pages.map(checkPlayback));
  await Promise.all(pages.map(p => checkCorner(p, 'right')));
  await button(tutor, 'Move your video to the left').press('Enter');
  await checkCorner(tutor, 'left');
  await checkCorner(student, 'right');
  await button(tutor, 'Expand video').click();
  await checkCorner(tutor, 'left', true);
  await checkCorner(student, 'right', true);
  await button(student, 'Move your video to the left').click();
  await button(tutor, 'Move your video to the right').click();
  await button(tutor, 'Back to board').click();
  await checkCorner(student, 'left');
  await checkCorner(tutor, 'right');
  if (media) await Promise.all(pages.map(checkPlayback));
  await button(tutor, 'Turn camera off').click();
  await expect(tutor.locator('.lesson-self-preview')).toHaveCount(0);
  await button(tutor, 'Turn camera on').click();
  await checkCorner(tutor, 'right');
  await materials(tutor, 'Pictures');
  await button(tutor.locator('#tutor-picture-library'), 'Add face from Smoke card 01').click();
  await expect(student.locator('[data-picture-piece]')).toHaveCount(1);
  const grip = tutor.getByRole('separator', { name: 'Resize lesson sidebar' });
  const footer = tutor.locator('[data-board-footer]');
  const layouts = [];
  for (const [width, height] of [[1440, 900], [1280, 640], [1366, 768], [1024, 720], [1180, 560], [1920, 1080]]) {
    await tutor.setViewportSize({ width, height });
    await tutor.waitForTimeout(200);
    for (const key of ['Home', 'End']) {
      await grip.press(key);
      await tutor.waitForTimeout(140);
      const preview = await checkCorner(tutor, 'right');
      const fit = await footer.evaluate(foot => {
        const nav = foot.querySelector('[data-teaching-shortcuts]');
        const buttons = [...foot.querySelectorAll('button')].filter(button => !button.disabled && button.offsetWidth);
        const reachable = buttons.every(button => {
          const r = button.getBoundingClientRect();
          return r.width >= 44 && r.height >= 44 && button.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
        });
        return { board: foot.clientWidth, slot: nav?.parentElement.clientWidth, buttons: nav?.offsetWidth, reachable };
      });
      layouts.push({ width, height, key, preview, ...fit });
      if (key === 'End') await shot('wide-' + width);
    }
  }
  assert(layouts.every(s => s.buttons > 0 && s.slot >= s.buttons && s.reachable), JSON.stringify(layouts.filter(s => !s.reachable || s.slot < s.buttons)));
  if (media) await Promise.all(pages.map(checkPlayback));
  return { media, browsers: pages.map(p => p.context().browser().version()), layouts };
}
