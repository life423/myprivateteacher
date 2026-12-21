import { checkFloatingVideo } from './check-floating-video.mjs';
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { expect } from '@playwright/test';
import { gamesOpener, leaveGames } from './dock-helpers.mjs';

const button = (page, name) => page.getByRole('button', { name, exact: true });

async function checkVideoRow(page, out, name, enlarged = false) {
  const panel = page.locator('[data-workspace-sidebar] [data-video-state]');
  const geometry = await panel.evaluate(node => {
    const buttons = [...node.querySelectorAll('button')];
    const [action, toggle] = buttons.map(b => b.getBoundingClientRect());
    const reachable = buttons.every(b => {
      const r = b.getBoundingClientRect();
      return r.width >= 44 && r.height >= 44 && b.scrollWidth <= b.clientWidth + 1 &&
        b.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
    });
    // 0.75rem row gap minus the chevron's 0.375rem reach, so it scales with the text size.
    const rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
    return { gap: toggle.left - action.right, expectedGap: rem * 0.375, top: action.top, left: action.left, reachable,
      clipped: node.scrollWidth > node.clientWidth + 1, height: action.height, count: buttons.length };
  });
  assert(geometry.count === 2 && geometry.reachable && !geometry.clipped &&
    Math.abs(geometry.gap - geometry.expectedGap) <= 1 && (enlarged || geometry.height === 44), JSON.stringify(geometry));
  if (name) await panel.screenshot({ path: join(out, name + '.png') });
  return geometry;
}

async function checkPlayback(page) {
  await page.waitForFunction(() => {
    const video = document.querySelector('.lesson-self-preview video');
    const peer = document.querySelector('[data-video-media] .camera-frame > video');
    // The smallest floating tile hides the self-view to keep Expand and Dock clear.
    const self = video?.getClientRects().length ? video.videoWidth && !video.paused && video.playsInline : video;
    return self && peer?.videoWidth && !peer.paused &&
      video.srcObject !== peer.srcObject && video.muted && !peer.muted;
  });
  const read = () => page.evaluate(async () => {
    const stats = [...(await window.connection.getStats()).values()].filter(s => s.type === 'inbound-rtp');
    const track = kind => stats.find(s => (s.kind || s.mediaType) === kind);
    return {
      audio: track('audio')?.packetsReceived,
      energy: track('audio')?.totalAudioEnergy,
      frames: track('video')?.framesDecoded,
      self: (video => video.getClientRects().length ? video.currentTime : null)(document.querySelector('.lesson-self-preview video')),
      peer: document.querySelector('[data-video-media] .camera-frame > video').currentTime,
    };
  });
  const before = await read();
  await expect.poll(async () => {
    const after = await read();
    return after.audio > before.audio && after.frames > before.frames && (before.self == null || after.self > before.self) &&
      after.peer > before.peer && (before.energy == null || after.energy > before.energy);
  }).toBe(true);
}

async function checkCorner(page, corner, expanded = false) {
  const preview = page.locator(expanded ? '[data-video-stage] .lesson-self-preview' : '[data-video-media] .lesson-self-preview');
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

export async function checkCameraCorners({ tutor, student }, { out, materials, media, drag }) {
  const pages = [tutor, student];
  const shot = name => tutor.screenshot({ path: join(out, name + '.png') });
  const grip = tutor.getByRole('separator', { name: 'Resize lesson sidebar' });
  await checkVideoRow(tutor, out, 'video-default');
  await grip.press('Home');
  await checkVideoRow(tutor, out, 'video-narrow');
  await tutor.evaluate(() => { document.documentElement.style.fontSize = '150%'; });
  await checkVideoRow(tutor, out, 'video-large-text', true);
  await tutor.evaluate(() => { document.documentElement.style.removeProperty('font-size'); });
  await grip.press('End');
  const wide = await checkVideoRow(tutor, out, 'video-wide');
  await gamesOpener(tutor).click();
  await expect(tutor.locator('[data-materials-workspace]').getByRole('region', { name: 'Games', exact: true })).toBeVisible();
  await tutor.locator('[data-workspace-sidebar]').screenshot({ path: join(out, 'video-games.png') });
  await leaveGames(tutor, 'Letters');
  await expect(tutor.locator('[data-materials-workspace]').getByRole('region', { name: 'Games', exact: true })).toBeHidden();
  await button(tutor, 'Show video details').press('Enter');
  const open = await checkVideoRow(tutor, out, 'video-details');
  assert.equal(open.left, wide.left);
  assert.equal(open.top, wide.top);
  await button(tutor, 'Hide video details').click();
  await grip.dblclick();
  await button(tutor, 'Start video').click();
  await expect(student.getByRole('button', { name: /Join .* on video/ })).toBeVisible();
  await checkVideoRow(student, out, 'video-invitation');
  await student.getByRole('button', { name: /Start video|Join .* on video/ }).click();
  await expect(button(tutor, 'Expand video')).toBeVisible();
  await expect(student.locator('[data-video-media] .camera-frame > video')).toBeVisible();
  if (media) await Promise.all(pages.map(checkPlayback));
  await Promise.all(pages.map(p => checkCorner(p, 'right')));
  await button(tutor, 'Move your video to the left').press('Enter');
  await checkCorner(tutor, 'left');
  await checkCorner(student, 'right');
  await button(tutor, 'Expand video').click();
  await checkCorner(tutor, 'left', true);
  await checkCorner(student, 'right', true);
  await expect(button(student, 'Move your video to the left')).toHaveCount(0);
  await student.locator('.lesson-self-preview').click();
  await button(tutor, 'Move your video to the right').click();
  await button(tutor, 'Back to board').click();
  await checkCorner(student, 'right');
  await checkCorner(tutor, 'right');
  if (media) await Promise.all(pages.map(checkPlayback));
  await checkFloatingVideo({ tutor, student }, { out, media, checkPlayback, drag });
  await button(tutor, 'Turn camera off').click();
  await expect(tutor.locator('.lesson-self-preview')).toHaveCount(0);
  await button(tutor, 'Turn camera on').click();
  await checkCorner(tutor, 'right');
  await materials(tutor, 'Pictures');
  await button(tutor.locator('#tutor-picture-library'), 'Add Smoke card 01').click();
  await expect(student.locator('[data-picture-piece]')).toHaveCount(1);
  const footer = tutor.locator('[data-board-footer]');
  const layouts = [];
  for (const [width, height] of [[1440, 900], [1280, 640], [1366, 768], [1024, 720], [1180, 560], [1920, 1080]]) {
    await tutor.setViewportSize({ width, height });
    await tutor.waitForTimeout(200);
    // Short screens put the dock under the board, where the sidebar has no resize grip.
    const resizable = await grip.isVisible();
    for (const key of resizable ? ['Home', 'End'] : ['End']) {
      if (resizable) await grip.press(key);
      await tutor.waitForTimeout(140);
      const preview = await checkCorner(tutor, 'right');
      const fit = await footer.evaluate(foot => {
        const hit = button => {
          const r = button.getBoundingClientRect();
          return r.width >= 44 && r.height >= 44 && button.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
        };
        const nav = foot.querySelector('[data-teaching-shortcuts]');
        const buttons = [...foot.querySelectorAll('button')].filter(button => !button.disabled && button.offsetWidth);
        // With the teaching dock, Lesson plans sits in the dock's This lesson row, not under the board.
        const plans = [...document.querySelectorAll('[data-teaching-dock] button')].find(button => /Lesson plans/.test(button.textContent) && button.offsetWidth);
        return { board: foot.clientWidth, slot: nav?.parentElement.clientWidth, buttons: nav?.offsetWidth, reachable: buttons.every(hit),
          dockPlans: plans ? plans.contains(document.elementFromPoint(plans.getBoundingClientRect().x + plans.offsetWidth / 2, plans.getBoundingClientRect().y + plans.offsetHeight / 2)) : null };
      });
      layouts.push({ width, height, key, preview, ...fit });
      if (key === 'End') await shot('wide-' + width);
    }
  }
  const fits = s => s.reachable && (s.dockPlans === null ? s.buttons > 0 && s.slot >= s.buttons : s.dockPlans);
  assert(layouts.every(fits), JSON.stringify(layouts.filter(s => !fits(s))));
  if (media) await Promise.all(pages.map(checkPlayback));
  return { media, browsers: pages.map(p => p.context().browser().version()), layouts };
}
