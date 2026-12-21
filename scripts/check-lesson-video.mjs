import assert from 'node:assert/strict';
import { join } from 'node:path';
import { expect } from '@playwright/test';

export async function checkVideo(room, { dismissLibrary, drag, materials, out, pause, root, settleSheet }) {
  const { tutor, student } = room;
  const expand = page => page.getByRole('button', { name: 'Expand video', exact: true });
  const stage = page => page.locator('[data-video-stage]');
  const live = async (page, selector) => page.waitForFunction(selector => {
    const video = document.querySelector(selector);
    const stream = video?.srcObject;
    return video?.videoWidth > 0 && !video.paused && video.currentTime > 0 &&
      stream?.getVideoTracks().some(track => track.readyState === 'live') &&
      stream.getAudioTracks().some(track => track.readyState === 'live');
  }, selector);
  // Check the decoded image on the receiving side. A disabled camera sends
  // black frames, while Chromium's fake camera sends a bright moving pattern.
  const expectCamera = (page, enabled) => page.waitForFunction(enabled => {
    const video = document.querySelector('[data-video-media] .camera-frame > video');
    if (!video || video.readyState < 2) return false;
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 8;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(video, 0, 0, 8, 8);
    return ctx.getImageData(0, 0, 8, 8).data.some((value, i) => i % 4 !== 3 && value > 40) === enabled;
  }, enabled);
  await tutor.getByRole('button', { name: 'Start video' }).click();
  await student.getByRole('button', { name: /Start video|Join .* on video/ }).tap();
  for (const page of [tutor, student]) {
    await live(page, '[data-video-media] .camera-frame > video');
    await expectCamera(page, true);
    // Only the teacher can enlarge or shrink the incoming picture.
    await expect(expand(page)).toHaveCount(page === tutor ? 1 : 0);
    await pause(350);
    await page.screenshot({ path: join(out, page === tutor ? 'video-desktop.png' : 'video-phone.png') });
  }
  const handle = tutor.getByRole('separator', { name: 'Resize lesson sidebar' });
  const studentView = async () => student.evaluate(() => ({
    camera: document.querySelector('[data-video-media] .camera-frame > video').getBoundingClientRect().toJSON(),
    board: document.querySelector('[data-board-surface]').getBoundingClientRect().toJSON(),
    view: document.querySelector('[data-board-surface] svg[role="img"]').getAttribute('viewBox'),
  }));
  const original = await studentView();
  for (const key of ['End', 'Home']) {
    await handle.press(key);
    await pause(200);
    await live(tutor, '[data-video-media] .camera-frame > video');
    await live(student, '[data-video-media] .camera-frame > video');
    assert.deepEqual(await studentView(), original);
    await tutor.screenshot({ path: join(out, 'teacher-live-' + key + '.png') });
    await materials(tutor, 'Pictures');
    await pause(350);
    await tutor.screenshot({ path: join(out, 'teacher-library-live-' + key + '.png') });
    assert.deepEqual(await studentView(), original);
    await dismissLibrary(tutor);
    await materials(tutor, 'Letters');
  }
  await handle.dblclick();
  await student.locator('.lesson-self-preview').tap();
  await expect(student.locator('.lesson-self-preview')).toHaveAttribute('data-corner', 'right');
  await expect(tutor.locator('.lesson-self-preview')).toHaveAttribute('data-corner', 'right');
  await expand(tutor).click();
  await expect(stage(student)).toBeVisible();
  await expect(student.locator('dialog .lesson-self-preview')).toHaveAttribute('data-corner', 'right');
  await student.locator('dialog .lesson-self-preview').tap();
  await expect(student.getByRole('button', { name: 'Back to board' })).toHaveCount(0);
  await student.keyboard.press('Escape');
  await expect(stage(student)).toBeVisible();
  const verify = async (page, name, fill = false) => {
    await live(page, '[data-video-stage] > video');
    await page.screenshot({ path: join(out, 'video-' + name + '.png') });
    const errors = await page.locator('.lesson-video').evaluate((dialog, fill) => {
      const video = dialog.querySelector('[data-video-stage] > video');
      const errors = [];
      const r = video.getBoundingClientRect();
      const area = video.parentElement.getBoundingClientRect();
      const ratio = video.videoWidth / video.videoHeight;
      const width = fill ? area.width : Math.min(area.width, area.height * ratio);
      const height = fill ? area.height : Math.min(area.height, area.width / ratio);
      if (Math.abs(r.width - width) > 1 || Math.abs(r.height - height) > 1 ||
          getComputedStyle(video).objectFit !== (fill ? 'cover' : 'contain') || !video.muted) errors.push('frame');
      if (Math.abs(r.left + r.width / 2 - innerWidth / 2) > 1 ||
          Math.abs(r.top + r.height / 2 - area.top - area.height / 2) > 1 ||
          Math.abs(dialog.clientWidth - innerWidth) > 1) errors.push('off-center');
      if (getComputedStyle(video.parentElement).backgroundColor !== 'rgba(0, 0, 0, 0)') errors.push('matte');
      if ([...document.querySelectorAll('video,audio')].filter(v => v.srcObject && !v.muted && !v.paused).length !== 1) errors.push('audio');
      for (const node of [video, ...dialog.querySelectorAll('.lesson-video-bar button, input')]) {
        const b = node.getBoundingClientRect();
        if (b.left < -1 || b.right > innerWidth + 1 || b.top < -1 || b.bottom > innerHeight + 1 || b.width < 44 || b.height < 44 ||
          !node.contains(document.elementFromPoint(b.x + b.width/2, b.y + b.height/2)) || (node !== video && b.top < r.bottom)) errors.push(node.outerHTML.slice(0, 120));
      }
      return errors;
    }, fill);
    assert.deepEqual(errors, [], name);
  };
  const toggleFill = async (page, name) => {
    const toggle = page.getByRole('button', { name: 'Fill video area' });
    await toggle.tap();
    await verify(page, name + '-fill', true);
    await page.getByRole('button', { name: 'Fit full video' }).tap();
    await expect(toggle).toBeVisible();
  };
  await verify(tutor, 'large');
  await toggleFill(tutor, 'large');
  await expectCamera(student, true);
  await tutor.getByRole('dialog').getByRole('button', { name: 'Turn camera off' }).click();
  await expectCamera(student, false);
  await tutor.getByRole('dialog').getByRole('button', { name: 'Turn camera on' }).click();
  await expectCamera(student, true);
  const full = await stage(tutor).boundingBox();
  assert(full.width >= tutor.viewportSize().width - 16 && full.height > tutor.viewportSize().height * 0.85);
  await tutor.getByRole('slider', { name: 'Video size' }).press('Home');
  assert((await stage(tutor).boundingBox()).width < full.width / 2);
  await tutor.keyboard.press('Escape');
  await expect(expand(tutor)).toBeFocused();
  await expect(stage(student)).toHaveCount(0);
  assert.deepEqual(await studentView(), original);
  await tutor.getByRole('button', { name: /Lesson controls/ }).first().click();
  await pause(300);
  await tutor.screenshot({ path: join(out, 'video-controls.png') });
  await tutor.keyboard.press('Escape');
  await tutor.getByRole('button', { name: 'Lesson plans', exact: true }).first().click();
  await pause(300);
  await tutor.screenshot({ path: join(out, 'video-guide.png') });
  await tutor.locator('[data-tutor-guide] [data-call-preview]').click();
  await verify(tutor, 'from-guide');
  await expect(student.getByText('Tutor-led video')).toBeVisible();
  assert.deepEqual(await stage(tutor).boundingBox(), full, 'The guide does not shift or shrink expanded video');
  await tutor.keyboard.press('Escape');
  await expect(tutor.locator('[data-tutor-guide] [data-call-preview]')).toBeVisible();
  await tutor.keyboard.press('Escape');
  // The student's copy of a teacher-led view has no size or crop controls.
  await expand(tutor).click();
  await expect(student.getByText('Tutor-led video')).toBeVisible();
  await expect(student.getByRole('slider', { name: 'Video size' })).toHaveCount(0);
  await expect(student.getByRole('button', { name: /Fill video area|Fit full video/ })).toHaveCount(0);
  await student.locator('dialog').getByRole('button', { name: 'Mute microphone' }).tap();
  await expect(student.locator('dialog').getByRole('button', { name: 'Unmute microphone' })).toBeVisible();
  const sizes = [[393, 852], [320, 568], [568, 320], [740, 390], [768, 1024], [1366, 768]];
  for (const [width, height] of [[1280, 720], [1536, 864], [1920, 1080], [1024, 768], [640, 360], [600, 960], ...sizes]) {
    await student.setViewportSize({ width, height });
    await pause(300);
    await verify(student, width + 'x' + height);
  }
  await tutor.getByRole('button', { name: 'Back to board' }).click();
  await expect(stage(student)).toHaveCount(0);
  await expect(student.getByRole('button', { name: 'Unmute microphone' })).toBeVisible();
  const failures = [];
  const checkSmall = async (page, name) => {
    await pause(400);
    await page.screenshot({ path: join(out, name + '.png') });
    const missed = await page.locator('[data-video-state]').evaluate(panel => {
      const errors = [];
      for (const node of panel.querySelectorAll('[data-video-media] .camera-frame > video, button')) {
        const r = node.getBoundingClientRect();
        if (node.tagName === 'VIDEO' && Math.abs(r.width - r.height * node.videoWidth / node.videoHeight) > 1) errors.push('camera aspect ratio');
        // Hidden by design: the self-view on small tiles, and whichever Expand the tile size isn't using.
        if (!r.width && !r.height && node.matches('.lesson-self-preview, .camera-controls button')) continue;
        const overlay = node.matches('.camera-controls button');
        const minWidth = overlay ? Math.min(44, Math.max(24, panel.clientWidth / 4)) : 44;
        if (r.width < minWidth - 0.2 || r.height < 44) errors.push([node.tagName, r.width, r.height]);
        for (const [x, y] of [[0.5, 0.5], [0.15, 0.15], [0.85, 0.85], [0.85, 0.15], [0.15, 0.85], [0.5, 0.97], [0.5, 0.03]]) {
          const hit = document.elementFromPoint(r.x + r.width * x, r.y + r.height * y);
          // The alphabet glove hangs over the board and deliberately catches taps where it rests.
          if (hit?.closest('[data-bar-hand]')) continue;
          if (!node.contains(hit) && !(node.tagName === 'VIDEO' && hit?.closest('.lesson-self-preview, .camera-controls'))) { errors.push([node.getAttribute('aria-label') || node.tagName, hit?.tagName, hit?.getAttribute('aria-label') || hit?.textContent?.trim().slice(0, 40)]); break; }
        }
      }
      return errors;
    });
    if (missed.length) failures.push({ name, missed });
  };
  for (const [width, height] of [...sizes].reverse()) {
    await student.setViewportSize({ width, height });
    await checkSmall(student, 'small-' + width);
    const sheet = student.locator('[data-panel-sheet] h2 button');
    if (await sheet.isVisible()) {
      if (await sheet.getAttribute('aria-expanded') !== 'true') await sheet.tap();
      const enlarge = student.getByRole('button', { name: 'Expand Materials panel' });
      if (await enlarge.isVisible()) await enlarge.tap();
      await settleSheet(student);
      await checkSmall(student, 'materials-' + width);
      // A tablet has room for the video with its controls even with Materials at full height.
      if (width >= 768) for (const name of [/^(Mute|Unmute) microphone$/, /^Turn camera (off|on)$/, 'Leave video'])
        await expect(student.locator('[data-video-state]').getByRole('button', { name, exact: typeof name === 'string' })).toBeVisible();
      await student.getByRole('button', { name: 'Close Materials' }).tap();
      await settleSheet(student);
    }
  }
  for (const [width, height] of [[393, 852], [320, 568], [740, 390], [568, 320]]) {
    await tutor.setViewportSize({ width, height });
    await checkSmall(tutor, 'teacher-' + width);
    if (width === 393) {
      const video = tutor.locator('[data-video-media] .camera-frame > video');
      const frame = await video.boundingBox();
      // Start in the middle of the picture: the tile's buttons line its top and bottom edges.
      await drag(room, { x: frame.x + frame.width / 2, y: frame.y + frame.height / 2 }, { x: 140, y: height - 10 });
      assert((await video.boundingBox()).y > frame.y + 50, 'The video follows a touch drag');
      await checkSmall(tutor, 'dragged');
    }
    const tools = tutor.getByRole('button', { name: 'Show drawing tools' });
    if (await tools.isVisible()) {
      await tools.tap();
      await expect(tutor.locator('[data-floating-tool-panel]')).toBeVisible();
    }
    await checkSmall(tutor, 'tools-' + width);
    await tutor.getByRole('button', { name: 'Close drawing tools' }).tap();
    await tutor.locator('[data-panel-sheet] h2 button').tap();
    await checkSmall(tutor, 'teacher-materials-' + width);
    await tutor.getByRole('button', { name: 'Close Materials' }).tap();
    await settleSheet(tutor);
  }
  await tutor.setViewportSize({ width: 1440, height: 900 });
  assert.deepEqual(failures, []);
  await student.setViewportSize({ width: 1366, height: 768 });
  // Both layouts replace the mobile sheet with a sidebar after the resize.
  await Promise.all([tutor, student].map(page => expect(page.locator('[data-workspace-sidebar]')).toBeVisible()));
  await live(student, '[data-video-media] .camera-frame > video');
  await expect(expand(student)).toHaveCount(0);
  await materials(tutor, 'Pictures');
  await tutor.locator('input[type="file"][accept="image/*"]').first().setInputFiles(join(root, 'src/whiteboard/fixtures/lip-biter-240.jpg'));
  await materials(student, 'Pictures');
  await student.getByRole('button', { name: 'Open picture library' }).tap();
  // The library shows the tutor's picture without letting the student enlarge it.
  await expect(student.getByRole('img', { name: 'Tutor video' })).toBeVisible();
  await expect(student.getByRole('button', { name: 'Expand tutor video' })).toHaveCount(0);
  await student.keyboard.press('Escape');
  await expand(tutor).click();
  await expect(student.getByText('Tutor-led video')).toBeVisible();
  await expect(student.getByRole('button', { name: 'Back to board' })).toHaveCount(0);
  await tutor.getByRole('button', { name: 'Back to board' }).click();
  await expect(stage(student)).toHaveCount(0);
  await expand(tutor).click();
  await expect(student.getByText('Tutor-led video')).toBeVisible();
  for (const page of [student, tutor]) {
    const rooms = await page.evaluate(() => {
      window.smokeSocket.close();
      return window.smokeReceived.filter(m => m.t === 'room').length;
    });
    await page.waitForFunction(rooms => window.smokeReceived.filter(m => m.t === 'room').length > rooms, rooms);
    await expect(student.getByText('Tutor-led video')).toBeVisible();
    for (const side of [student, tutor]) await live(side, '[data-video-stage] > video');
  }
  await student.getByRole('button', { name: 'Leave video' }).tap();
  await expect(tutor.getByText(/Waiting for your student to rejoin/)).toBeVisible();
  await expect(stage(student)).toHaveCount(0);
  await student.getByRole('button', { name: /Start video|Join .* on video/ }).tap();
  await expect(student.getByText('Tutor-led video')).toBeVisible();
  await tutor.getByRole('button', { name: 'Back to board' }).click();
  await expect(stage(student)).toHaveCount(0);
  for (const page of [student, tutor]) {
    await live(page, '[data-video-media] .camera-frame > video');
    await expectCamera(page, true);
    // Only the teacher can enlarge or shrink the incoming picture.
    await expect(expand(page)).toHaveCount(page === tutor ? 1 : 0);
  }
  return { sizes, simulatedMedia: true, cameraToggleReceived: true, rejoined: true };
}

// The Windows WebKit binary has no media stack. Exercise only dialog behavior,
// layout and real room messages with stand-in tracks. Never count this as a call.
export async function stubWebKitMedia({ tutor, student }) {
  for (const page of [tutor, student]) {
    await page.evaluate(() => {
      const stream = () => {
        const tracks = ['audio', 'video'].map(kind => ({ kind, enabled: true, stop() {} }));
        return { getTracks: () => tracks, getAudioTracks: () => [tracks[0]], getVideoTracks: () => [tracks[1]] };
      };
      Object.defineProperty(navigator, 'mediaDevices', { value: { getUserMedia: async () => stream() } });
      Object.defineProperty(HTMLMediaElement.prototype, 'srcObject', { writable: true, value: null });
      window.RTCPeerConnection = class {
        addTrack(track) {
          // Real events arrive after addTrack returns. A synchronous callback
          // gets overwritten by the subsequent transition to connecting.
          if (track.kind === 'video') queueMicrotask(() => {
            this.ontrack?.({ streams: [stream()] });
            this.connectionState = 'connected';
            this.onconnectionstatechange?.();
          });
        }
        close() {}
        async getStats() { return new Map(); }
      };
    });
  }
}

export async function checkVideoControls({ tutor, student }, lessonSizes) {
  await stubWebKitMedia({ tutor, student });
  const button = (page, name) => page.getByRole('button', { name, exact: true });
  await button(tutor, 'Start video').click();
  await student.getByRole('button', { name: /Start video|Join .* on video/ }).click();
  await button(tutor, 'Expand video').click();
  await expect(student.getByText('Tutor-led video')).toBeVisible();
  await student.keyboard.press('Escape');
  await expect(button(student, 'Back to board')).toHaveCount(0);
  for (const [width, height] of lessonSizes(true)) {
    await student.setViewportSize({ width, height });
    await button(student, 'Fill video area').click();
    await button(student, 'Fit full video').click();
    assert(await student.locator('.lesson-video').evaluate(el =>
      [...el.querySelectorAll('button, input')].every(node => {
        const rect = node.getBoundingClientRect();
        return rect.left >= -1 && rect.top >= -1 && rect.right <= innerWidth + 1 && rect.bottom <= innerHeight + 1 &&
          rect.width >= 44 && rect.height >= 44 && node.contains(document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2));
      })), 'Video control overflow at ' + width);
  }
  await button(student, 'Mute microphone').click();
  await button(student, 'Turn camera off').click();
  await button(tutor, 'Back to board').click();
  await expect(student.locator('[data-video-stage]')).toHaveCount(0);
  await expect(button(student, 'Unmute microphone')).toBeVisible();
  await expect(button(student, 'Turn camera on')).toBeVisible();
  return { layouts: lessonSizes(true).length, media: 'UI only, stub tracks' };
}
