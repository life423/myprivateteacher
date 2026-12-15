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
    const video = [...stats.values()].find(s => s.type === 'inbound-rtp' && s.kind === 'video');
    const players = [...document.querySelectorAll('video,audio')].filter(v => v.srcObject && !v.muted && !v.paused && v.volume > 0);
    return {
      packets: audio?.packetsReceived, energy: audio?.totalAudioEnergy, frames: video?.framesDecoded,
      players: players.length, combined: players[0]?.matches('[data-video-media] .camera-frame > video'),
    };
  });
}

// Check real inbound media and displayed frames, including when the call
// player is hidden by an expanded view. These probes run only in this test.
async function checkMedia(page, { muted = false } = {}) {
  // The decoder may generate a little comfort noise on a silent stream.
  if (muted) await page.waitForTimeout(350);
  const before = await audioReading(page);
  await expect.poll(async () => {
    const after = await audioReading(page);
    const energy = after.energy - (before.energy || 0);
    return after.players === 1 && after.combined && after.packets > (before.packets || 0) &&
      (muted ? energy >= 0 && energy < 0.00001 : energy > 0) && after.frames > (before.frames || 0);
  }, { timeout: 8000, message: 'Expected two-way audio and video with one combined player' }).toBe(true);
  await page.waitForFunction(() => {
    const player = document.querySelector('[data-video-stage] > video') || document.querySelector('[data-video-media] .camera-frame > video');
    if (!player || player.paused || !player.videoWidth) return false;
    const frames = player.getVideoPlaybackQuality().totalVideoFrames;
    const last = player.lastTestFrame;
    player.lastTestFrame = frames;
    return frames > last;
  }, null, { timeout: 4000 });
}

const action = (page, name) => page.getByRole('button', { name, exact: true });
export async function checkRetry({ tutor, student }, out) {
  const pages = [tutor, student];
  // No route exists on the next attempt. Restore normal connectivity for Retry.
  const blockNextCall = () => Promise.all(pages.map(page => page.evaluate(() => {
    const Peer = window.RTCPeerConnection;
    window.RTCPeerConnection = class extends Peer {
      constructor() {
        super({ iceServers: [], iceTransportPolicy: 'relay' });
        window.RTCPeerConnection = Peer;
      }
    };
  })));
  await blockNextCall();
  await action(tutor, 'Start video').click();
  await student.getByRole('button', { name: /Start video|Join .* on video/ }).tap();
  await action(student, 'Mute microphone').tap();
  await Promise.all(pages.map(page => expect(action(page, 'Retry video')).toBeVisible({ timeout: 28000 })));
  await tutor.screenshot({ path: join(out, 'retry-desktop.png') });
  for (const [width, height] of [[320, 568], [568, 320], [768, 1024], [390, 844]]) {
    await student.setViewportSize({ width, height });
    await student.waitForTimeout(300);
    await student.screenshot({ path: join(out, 'retry-' + width + '.png') });
    await expect(student.getByText(/connection details/i)).toHaveCount(0);
    for (const label of ['Retry video', 'Unmute microphone', 'Turn camera off', 'Leave video']) {
      await action(student, label).tap({ trial: true });
    }
  }
  await action(student, 'Retry video').tap();
  await Promise.all(pages.map(page => page.waitForFunction(() => window.connection?.connectionState === 'connected')));
  await expect(action(student, 'Unmute microphone')).toBeVisible();
  await action(student, 'Unmute microphone').tap();
  await Promise.all(pages.map(page => checkMedia(page)));
  for (const page of pages) await expect(action(page, 'Retry video')).toHaveCount(0);
  await action(tutor, 'Expand video').click();
  await expect(student.getByText('Tutor-led video')).toBeVisible();
  await blockNextCall();
  await student.evaluate(() => window.smokeSocket.close());
  const retry = tutor.locator('dialog.lesson-video').getByRole('button', { name: 'Retry video' });
  await expect(retry).toBeVisible({ timeout: 32000 });
  await tutor.screenshot({ path: join(out, 'retry-expanded.png') });
  await retry.press('Enter');
  await expect(student.getByText('Tutor-led video')).toBeVisible();
  await Promise.all(pages.map(page => page.waitForFunction(() => window.connection?.connectionState === 'connected')));
  await Promise.all(pages.map(page => checkMedia(page)));
  await action(tutor, 'Back to board').click();
  await expect(student.locator('dialog.lesson-video')).toHaveCount(0);
  return { recovered: true, mutePreserved: true, teacherRetry: true };
}

// Keep call signaling and device handling intact. Forcing TURN prevents
// two browsers on the same computer from silently taking a local shortcut.
export async function checkRelay({ tutor, student, mobile }, tlsOnly = false) {
  const pages = [tutor, student];
  await Promise.all(pages.map(page => page.evaluate(secure => {
    const Peer = window.RTCPeerConnection;
    window.RTCPeerConnection = class extends Peer {
      constructor(config) {
        const iceServers = secure ? config.iceServers.flatMap(server =>
          [server.urls].flat().filter(url => url.startsWith('turns:')).map(urls => ({ ...server, urls }))
        ) : config.iceServers;
        super({ ...config, iceServers, iceTransportPolicy: 'relay' });
      }
    };
  }, tlsOnly)));
  await action(tutor, 'Start video').click();
  const join = student.getByRole('button', { name: /Start video|Join .* on video/ });
  if (mobile) await join.tap();
  else await join.click();
  await Promise.all(pages.map(page => page.waitForFunction(() => window.connection?.connectionState === 'connected')));
  await Promise.all(pages.map(page => checkMedia(page)));
  const paths = await Promise.all(pages.map(page => page.evaluate(async () => {
    const stats = await window.connection.getStats();
    const transport = [...stats.values()].find(s => s.type === 'transport' && s.selectedCandidatePairId);
    const pair = stats.get(transport.selectedCandidatePairId);
    const local = stats.get(pair.localCandidateId);
    return { type: local.candidateType, protocol: local.relayProtocol };
  })));
  assert(paths.every(path => path.type === 'relay'));
  await action(tutor, 'Expand video').click();
  await expect(student.getByText('Tutor-led video')).toBeVisible();
  await Promise.all(pages.map(page => checkMedia(page)));
  await action(tutor, 'Back to board').click();
  await Promise.all(pages.map(page => checkMedia(page)));
  return { paths, tlsOnly, simulatedMedia: true, chrome: tutor.context().browser().version() };
}

export async function checkReconnect({ tutor, student }) {
  const pages = [tutor, student];
  await action(tutor, 'Start video').click();
  await student.getByRole('button', { name: /Start video|Join .* on video/ }).tap();
  await action(tutor, 'Expand video').click();
  const reconnects = Number(process.env.MPT_RECONNECTS || 8);
  let mutedReconnects = 0;
  for (let n = 0; n <= reconnects; n++) {
    try {
      const muted = n > 0 && (n - 1) % 4 >= 2;
      if (muted) mutedReconnects++;
      if (n % 4 === 3) await action(student, 'Mute microphone').tap();
      if (n > 1 && n % 4 === 1) await action(student, 'Unmute microphone').tap();
      if (n) {
        const page = pages[n % 2];
        await page.evaluate(() => { window.dropped = window.connection; window.smokeSocket.close(); });
        await page.waitForFunction(() => window.connection !== window.dropped);
      }
      await expect(student.getByText('Tutor-led video')).toBeVisible();
      await expect(action(student, muted ? 'Unmute microphone' : 'Mute microphone')).toBeVisible();
      await Promise.all([checkMedia(tutor, { muted }), checkMedia(student)]);
      assert.equal(await student.evaluate(() => window.smokeSent.some(m => m.description?.type === 'offer')),
        false, 'Only the tutor should initiate a fresh connection with current clients');
    } catch (error) {
      const states = await Promise.all(pages.map(p => p.evaluate(() => ({
        pc: window.connection?.connectionState,
        ice: window.connection?.iceConnectionState,
        players: [...document.querySelectorAll('video')].map(v => [v.muted, v.paused, v.readyState]),
        signal: [window.smokeSent, window.smokeReceived].map(list => list.filter(m => m.t.startsWith('rtc:')).slice(-18).map(m => m.description?.type || m.t)),
      }))));
      const media = await Promise.all(pages.map(audioReading));
      throw new Error('Call attempt ' + n + ' ' + JSON.stringify({ states, media }) + ' ' + error.message);
    }
  }
  return { reconnects, mutedReconnects };
}

async function checkRecovery(tutor, student) {
  await action(student, 'Mute microphone').tap();
  await checkMedia(student);
  await tutor.waitForTimeout(650);
  const silent = await audioReading(tutor);
  await tutor.waitForTimeout(650);
  const muted = await audioReading(tutor);
  assert(muted.packets > silent.packets && muted.energy - silent.energy < 0.00001);
  await action(student, 'Unmute microphone').tap();
  await checkMedia(tutor);
  for (const page of [student, tutor]) {
    await action(page, 'Leave video').click();
    if (page === student) await student.evaluate(() => window.stopDrawing());
    await expect(student.locator('[data-video-stage]')).toHaveCount(0);
    if (page === student) await expect(tutor.getByText(/Waiting for your student to rejoin/)).toBeVisible();
    else await expect(tutor.locator('[data-video-stage]')).toHaveCount(0);
    await page.getByRole('button', { name: /Start video|Join .* on video/ }).click();
    if (page === student) await expect(student.getByText('Tutor-led video')).toBeVisible();
    else await expect(action(tutor, 'Expand video')).toBeVisible();
    await Promise.all([student, tutor].map(page => checkMedia(page)));
  }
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
      [...stage.closest('dialog').querySelectorAll('.lesson-video-bar button,input')].every(control => {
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
    await action(tutor, 'Expand video').click();
    await expect(student.getByText('Tutor-led video')).toBeVisible();
    await expect(action(student, 'Back to board')).toHaveCount(0);
    await student.keyboard.press('Escape');
    await expect(student.locator('[data-video-stage]')).toBeVisible();
    await Promise.all(pages.map(page => checkMedia(page)));
    await Promise.all(pages.map(p => p.evaluate(() => { window.firstConnection = window.connection; window.firstPlayer = document.querySelector('[data-video-media] .camera-frame > video'); })));
    let count = 0;
    for (const [index, [w, h]] of screens.entries()) {
      const [width, height] = laptops[index % laptops.length];
      await tutor.setViewportSize({ width, height });
      for (const portrait of [true, false]) {
        await student.setViewportSize(portrait ? { width: w, height: h } : { width: h, height: w });
        await student.evaluate(portrait => window.rotateCamera(portrait), portrait);
        await tutor.waitForFunction(portrait => {
          const v = document.querySelector('[data-video-stage] > video');
          return Math.abs(v.videoWidth / v.videoHeight - (portrait ? 9 / 16 : 16 / 9)) < 0.02;
        }, portrait);
        for (const p of pages) {
          assert(await p.evaluate(() => window.firstPlayer === document.querySelector('[data-video-media] .camera-frame > video') &&
            !window.firstPlayer.paused && !window.firstPlayer.muted), 'Original player must keep playing across rotations');
        }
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
    await Promise.all(pages.map(page => checkMedia(page)));
    for (const page of pages) {
      assert(await page.evaluate(() => window.firstConnection === window.connection), 'Call restarted during rotation');
    }
    const sound = await Promise.all(pages.map(audioReading));
    assert.equal(count, screens.length * 2);
    await student.setViewportSize({ width: 390, height: 844 });
    await student.evaluate(() => window.rotateCamera(true));
    for (let n = 0; n < 10; n++) {
      await action(tutor, 'Back to board').click();
      await expect(student.locator('[data-video-stage]')).toHaveCount(0);
      await action(tutor, 'Expand video').click();
      await expect(student.getByText('Tutor-led video')).toBeVisible();
      await Promise.all(pages.map(page => checkMedia(page)));
    }
    const seconds = Number(process.env.MPT_CALL_SECONDS || 0);
    const started = Date.now();
    let samples = 0;
    while (Date.now() - started < seconds * 1000) {
      await Promise.all(pages.map(page => checkMedia(page)));
      samples++;
      await tutor.waitForTimeout(1200);
    }
    for (const p of pages) {
      assert(await p.evaluate(() => window.firstConnection === window.connection &&
        window.firstPlayer === document.querySelector('[data-video-media] .camera-frame > video')));
    }
    await checkRecovery(tutor, student);
    return { teacher: browser.version(), studentEdge: edge.version(), screens, laptops, orientations: count, sound, seconds, samples, cycles: 10, recovery: true };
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
