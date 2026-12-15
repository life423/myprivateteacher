// Run after npm run build with npm run test:whiteboard -- --filter "Edge call".
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { chromium, expect } from '@playwright/test';

const screens = [
  [320, 568], [360, 640], [375, 667], [390, 844], [393, 852], [412, 915], [430, 932],
  [480, 800], [512, 900], [560, 840], [561, 840], [600, 960], [688, 980], [689, 980],
  [768, 1024], [820, 1180], [1024, 1366],
];
const laptops = [[1024, 768], [1280, 720], [1366, 768], [1440, 900], [1536, 864], [1920, 1080], [2560, 1440]];

// Keep the real browser's synthetic microphone. A canvas track can switch
// camera dimensions mid-call independently of the emulated screen dimensions.
function setup(student) {
  const Native = window.RTCPeerConnection;
  window.RTCPeerConnection = class extends Native {
    constructor(...args) { super(...args); window.connection = this; }
  };
  if (!student) return;
  const devices = navigator.mediaDevices;
  const get = devices.getUserMedia.bind(devices);
  devices.getUserMedia = async options => {
    const mic = await get({ audio: options.audio, video: false });
    window.mic = mic.getAudioTracks()[0];
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    let tick = 0;
    const draw = () => {
      ctx.fillStyle = '#257788';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.strokeStyle = '#ffe199';
      ctx.lineWidth = 18;
      ctx.strokeRect(10, 10, canvas.width - 20, canvas.height - 20);
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.arc(canvas.width / 2, canvas.height / 2, 90, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#132d55';
      ctx.font = 'bold 24px sans-serif';
      ctx.fillText(String(tick++), canvas.width / 2 - 20, canvas.height / 2);
    };
    window.rotateCamera = portrait => {
      canvas.width = portrait ? 360 : 640;
      canvas.height = portrait ? 640 : 360;
      draw();
    };
    window.rotateCamera(true);
    const stream = canvas.captureStream(12);
    const timer = setInterval(draw, 85);
    mic.getAudioTracks().forEach(track => stream.addTrack(track));
    window.stopDrawing = () => clearInterval(timer);
    return stream;
  };
}

async function audioReading(page) {
  return page.evaluate(async () => {
    const stats = await window.connection.getStats();
    const audio = [...stats.values()].find(s => s.type === 'inbound-rtp' && s.kind === 'audio');
    const players = [...document.querySelectorAll('video,audio')].filter(v => v.srcObject && !v.muted && !v.paused && v.volume > 0);
    return { packets: audio?.packetsReceived, energy: audio?.totalAudioEnergy, players: players.length };
  });
}

async function checkSound(page) {
  const before = await audioReading(page);
  await expect.poll(async () => {
    const after = await audioReading(page);
    return after.players === 1 && after.packets > (before.packets || 0) && after.energy > (before.energy || 0);
  }, { timeout: 8000, message: 'Expected incoming packets, nonzero audio energy and one playing, unmuted element' }).toBe(true);
}

const action = (page, name) => page.getByRole('button', { name, exact: true });
async function checkRecovery(tutor, student, shots) {
  const dialog = page => page.getByRole('dialog', { name: 'Sound check', exact: true });
  const notice = page => page.locator('[data-sound-notice]');
  await student.setViewportSize({ width: 320, height: 568 });
  await tutor.evaluate(() => document.querySelector('audio').pause());
  await expect(notice(tutor)).toContainText('Sound is paused');
  await checkSound(student);
  await verify(tutor, false);
  await action(tutor, 'Turn on sound').click();
  await expect(notice(tutor)).toHaveCount(0);
  await checkSound(tutor);

  // Reproduce one-way silence with both video feeds still playing.
  await action(student, 'Mute microphone').tap();
  await action(student, 'Sound check').tap();
  await expect(dialog(student)).toContainText('You’re muted');
  await checkSound(student);
  await action(tutor, 'Sound check').press('Enter');
  await expect(dialog(tutor)).toContainText('Your microphone picked up sound');
  await expect(dialog(tutor)).toContainText('ask them to unmute', { timeout: 7000 });
  const silent = await audioReading(tutor);
  await tutor.waitForTimeout(650);
  const muted = await audioReading(tutor);
  assert(muted.packets > silent.packets && muted.energy - silent.energy < 0.00001);
  await shots('muted');
  await action(dialog(student), 'Unmute microphone').tap();
  for (const p of [student, tutor]) {
    await expect(dialog(p)).toContainText('Your microphone picked up sound');
    await expect(dialog(p)).toContainText('Sound reached this browser');
  }
  await shots('sound');
  await tutor.keyboard.press('Escape');
  await expect(dialog(tutor)).toHaveCount(0);
  await verify(tutor, false);
  await action(student, 'Close sound check').tap();
  await checkSound(tutor);

  // An unplugged device ends the track. stop() alone does not fire ended.
  await student.evaluate(() => { window.mic.stop(); window.mic.dispatchEvent(new Event('ended')); });
  await expect(notice(student)).toContainText('Your microphone stopped');
  await verify(student, false);
  await shots('lost');
  await action(student, 'Check sound').tap();
  await expect(dialog(student)).toContainText('allow microphone access');
  await student.setViewportSize({ width: 568, height: 320 });
  await shots('lost-landscape');
  await action(student, 'Close sound check').tap();
  await action(student, 'Leave video').tap();
  await student.evaluate(() => window.stopDrawing());
  await expect(notice(student)).toHaveCount(0);
  await expect(tutor.locator('[data-video-stage]')).toHaveCount(0);
  await student.setViewportSize({ width: 390, height: 844 });
  await student.getByRole('button', { name: /Start video|Join .* on video/ }).tap();
  for (const p of [student, tutor]) {
    await checkSound(p);
    await expect(notice(p)).toHaveCount(0);
  }
  await shots('rejoined');
  // Verify an incoming track interruption on the board, outside expanded video.
  await tutor.evaluate(() => {
    const stream = document.querySelector('audio').srcObject;
    window.interrupted = stream.getAudioTracks()[0];
    stream.removeTrack(window.interrupted);
    stream.dispatchEvent(new Event('removetrack'));
  });
  await expect(notice(tutor)).toContainText('Audio from your student stopped');
  await action(tutor, 'Check sound').click();
  await expect(dialog(tutor)).toContainText('audio connection was interrupted');
  await tutor.evaluate(() => {
    const stream = document.querySelector('audio').srcObject;
    stream.addTrack(window.interrupted);
    stream.dispatchEvent(new Event('addtrack'));
  });
  await expect(dialog(tutor)).toContainText('Sound reached this browser');
  await action(tutor, 'Close sound check').click();
  await expect(notice(tutor)).toHaveCount(0);
  await checkSound(tutor);

  // Rejoin in the opposite order. Simulate Edge refusing automatic playback,
  // then require a real touch to resume without restarting either camera.
  await action(tutor, 'Leave video').click();
  await expect(student.locator('[data-video-media] video')).toHaveCount(0);
  await student.evaluate(() => {
    const audio = document.querySelector('audio');
    audio.play = () => {
      delete audio.play;
      return Promise.reject(new DOMException('User gesture needed', 'NotAllowedError'));
    };
  });
  await tutor.getByRole('button', { name: /Start video|Join .* on video/ }).click();
  await expect(notice(student)).toContainText('Sound is paused');
  await action(student, 'Turn on sound').tap();
  await expect(notice(student)).toHaveCount(0);
  await Promise.all([checkSound(student), checkSound(tutor)]);
}

async function verify(page, fill) {
  await page.waitForFunction(fill => {
    const stage = document.querySelector('[data-video-stage]');
    const video = stage?.querySelector('video');
    if (!video?.videoWidth || video.paused || stage.dataset.videoStage !== (fill ? 'fill' : 'fit')) return false;
    const r = video.getBoundingClientRect(), a = stage.getBoundingClientRect();
    const ratio = video.videoWidth / video.videoHeight;
    return Math.abs(r.left + r.width / 2 - innerWidth / 2) <= 1 &&
      Math.abs(r.top + r.height / 2 - a.top - a.height / 2) <= 1 &&
      Math.abs(r.width - (fill ? a.width : Math.min(a.width, a.height * ratio))) <= 1 &&
      Math.abs(r.height - (fill ? a.height : Math.min(a.height, a.width / ratio))) <= 1 &&
      getComputedStyle(video).objectFit === (fill ? 'cover' : 'contain') &&
      [...stage.closest('dialog').querySelectorAll('button,input')].every(control => {
        const b = control.getBoundingClientRect();
        return b.width >= 44 && b.height >= 44 && (b.top >= r.bottom - 1 || b.bottom <= r.top + 1) && b.bottom <= innerHeight + 1 &&
          b.left >= -1 && b.right <= innerWidth + 1 && control.contains(document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2));
      });
  }, fill, { timeout: 5000 });
}

export async function checkEdgeCall({ base, browser, out, instrument }) {
  const edge = await chromium.launch({ channel: 'msedge', args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] });
  const tutor = await browser.newPage({ viewport: { width: 1366, height: 768 } });
  const student = await edge.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const pages = [tutor, student];
  const shots = name => Promise.all(pages.map((p, i) => p.screenshot({ path: join(out, name + (i ? '-student.png' : '-teacher.png')) })));
  try {
    await Promise.all(pages.map(async p => {
      p.setDefaultTimeout(12000);
      await instrument(p);
      await p.addInitScript(setup, p === student);
    }));
    await tutor.goto(base + '/whiteboard/teach');
    const code = await (await tutor.waitForFunction(() => window.smokeReceived.find(m => m.t === 'room')?.code)).jsonValue();
    await student.goto(base + '/whiteboard/' + code);
    await action(tutor, 'Start video').click();
    await student.getByRole('button', { name: /Start video|Join .* on video/ }).tap();
    await Promise.all(pages.map(p => action(p, 'Expand video').click()));
    await Promise.all(pages.map(checkSound));
    await Promise.all(pages.map(p => p.evaluate(() => { window.firstPlayer = document.querySelector('audio'); })));
    let count = 0;
    for (const [index, [w, h]] of screens.entries()) {
      const [width, height] = laptops[index % laptops.length];
      await tutor.setViewportSize({ width, height });
      for (const portrait of [true, false]) {
        await student.setViewportSize(portrait ? { width: w, height: h } : { width: h, height: w });
        await student.evaluate(portrait => window.rotateCamera(portrait), portrait);
        await tutor.waitForFunction(portrait => {
          const v = document.querySelector('[data-video-stage] video');
          return Math.abs(v.videoWidth / v.videoHeight - (portrait ? 9 / 16 : 16 / 9)) < 0.02;
        }, portrait);
        const fill = !portrait;
        await Promise.all(pages.map(p => verify(p, fill)));
        const button = fill ? 'Fit full video' : 'Fill video area';
        await action(tutor, button).click();
        await verify(student, fill);
        await action(student, button).tap();
        await Promise.all(pages.map(p => verify(p, !fill)));
        if ([320, 390, 768].includes(w)) {
          await student.waitForTimeout(150);
          await shots(w + (portrait ? '-fill' : '-fit'));
        }
        count++;
      }
    }
    await Promise.all(pages.map(checkSound));
    for (const page of pages) {
      assert(await page.evaluate(() => window.firstPlayer === document.querySelector('audio')), 'Audio player changed during rotation');
    }
    const sound = await Promise.all(pages.map(audioReading));
    assert.equal(count, screens.length * 2);
    await checkRecovery(tutor, student, shots);
    return { teacher: browser.version(), studentEdge: edge.version(), screens, laptops, orientations: count, sound, recovery: true };
  } catch (error) {
    for (const p of pages) console.log(await p.evaluate(() => ({
      state: window.connection?.connectionState,
      players: [...document.querySelectorAll('audio, video')].map(v => [v.tagName, v.muted, v.paused, v.currentTime, v.readyState]),
      ice: [window.connection?.iceGatheringState, window.connection?.iceConnectionState, window.connection?.signalingState],
      events: [window.smokeSent, window.smokeReceived].map(list => list.filter(m => m.t.startsWith('rtc:')).map(m => m.description?.type || m.t)),
    })), await audioReading(p).catch(() => 'No peer connection'));
    await shots('failed').catch(() => {});
    throw error;
  } finally {
    await tutor.close();
    await edge.close();
  }
}
