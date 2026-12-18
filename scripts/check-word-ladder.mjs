import assert from 'node:assert/strict';
import { join } from 'node:path';
import { expect } from '@playwright/test';
import { checkGameDock, visibleVideo } from './check-game-layout.mjs';

const button = (scope, name) => scope.getByRole('button', { name, exact: true });
const board = page => page.locator('[data-ladder-board]');

// A scrolling game is fine in a short window. Every control must still be
// reachable, including the very first row and the parts next to the camera.
async function checkTargets(page) {
  const targets = board(page).locator('button');
  for (const target of await targets.all()) {
    await target.scrollIntoViewIfNeeded();
    const error = await target.evaluate(node => {
      const b = node.getBoundingClientRect();
      const visible = [[0.5,0.5], [0.2,0.2], [0.8,0.8]].every(([x,y]) =>
        node.contains(document.elementFromPoint(b.x + b.width * x, b.y + b.height * y)));
      if (!visible || b.width < 43.9 || b.height < 43.9) return [node.outerHTML.slice(0, 100), b.toJSON()];
    });
    assert(!error, JSON.stringify([page.viewportSize(), error]));
  }
}

export async function checkWordLadder({ tutor, student }, out) {
  const tap = (scope, name) => button(scope, name).tap();
  const put = async (tile, box) => {
    await tap(board(student), tile);
    const target = board(student).locator('[data-ladder-box]').nth(box);
    await target.tap();
    await expect(target).toHaveText(tile);
    await expect(board(tutor).locator('[data-ladder-box]').nth(box)).toHaveText(tile);
  };
  await tap(tutor, 'Games');
  const setup = button(tutor, 'Set up Word Ladder');
  await setup.press('ArrowDown');
  await expect(button(tutor, 'Start Phoneme Pop')).toBeFocused();
  await button(tutor, 'Start Phoneme Pop').press('Home');
  await expect(setup).toBeFocused();
  await setup.tap();
  // The direct room link skips Join. Give this tab the normal user gesture
  // and observe actual decoded playback without faking the audio engine.
  await student.getByText(/^Room [0-9]{4}$/).first().tap();
  const observeAudio = page => page.evaluate(() => {
    window.wordPlays = [];
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (...args) {
      const entry = { length: this.buffer.length, ended: false };
      window.wordPlays.push(entry);
      this.addEventListener('ended', () => { entry.ended = true; });
      return start.apply(this, args);
    };
  });
  await Promise.all([student, tutor].map(observeAudio));
  const heard = async (page, count) => {
    await expect.poll(() => page.evaluate(() => window.wordPlays.filter(p => p.ended).length)).toBe(count);
    const plays = await page.evaluate(() => window.wordPlays);
    assert.equal(plays.length, count);
    return plays.at(-1)?.length;
  };
  await tap(tutor, 'Start Word Ladder');
  await expect(board(student)).toBeVisible();
  const firstClip = await heard(student, 1);
  assert(firstClip > 0);
  await heard(tutor, 0);
  await expect(tutor.getByRole('list', { name: 'Chain' })).toBeVisible();
  await expect(student.getByRole('list', { name: 'Chain' })).toHaveCount(0);
  await tap(tutor, /Hear Word 1/i);
  assert.equal(await heard(tutor, 1), firstClip);
  await tap(board(student), /Hear Word 1/i);
  await tap(board(student), /Hear Word 1/i);
  assert.equal(await heard(student, 2), firstClip);
  await put('s', 0);
  await put('a', 1);
  await put('t', 2);
  await tap(board(student), 'Check');
  await expect(tutor.getByText(/Check 1:/)).toBeVisible();
  await expect(board(student).locator('[data-mark="wrong"] svg')).toBeVisible();
  await put('p', 0);
  await tap(board(student), 'Check');
  await expect(tutor.getByText(/Check 2:/)).toBeVisible();
  await put('c', 0);
  await tap(board(student), 'Check');
  await heard(student, 2);
  await tap(tutor, 'Next word: cap');
  await expect(board(student)).toContainText('Word 2');
  await heard(student, 3);
  await heard(tutor, 1);
  await tap(board(student), 's');
  await tap(tutor, 'Show the word');
  await tap(tutor, 'Next word: map');
  await expect(board(student)).toContainText('Word 3');
  await expect(board(student).locator('[aria-pressed=true]')).toHaveCount(0);
  await heard(student, 4);
  await student.reload();
  await expect(board(student)).toContainText('Word 3');
  const view = await student.evaluate(() => window.smokeReceived.find(m => m.t === 'board').game);
  assert.deepEqual(view.completed, ['cat', 'cap']);
  assert(!('chain' in view));

  await observeAudio(student);
  await student.getByText(/^Room [0-9]{4}$/).first().tap();
  await tap(tutor, 'Change chain');
  await tap(tutor, 'Blends & digraphs');
  await tap(tutor, /slip →/);
  await tap(tutor, 'Start Word Ladder');
  await expect(board(student).locator('[data-ladder-box]')).toHaveCount(4);
  await heard(student, 1);
  await tap(tutor, 'Start video');
  await tap(student, /Start video|Join .* on video/);
  const pages = [tutor, student];
  await Promise.all(pages.map(page => page.waitForFunction(() =>
    document.querySelector('[data-video-media] .camera-frame > video')?.videoWidth > 0)));
  const sizes = [[393,852], [320,568], [768,1024], [740,390], [667,375], [1024,768], [1366,768]];
  for (const [width, height] of sizes) {
    await Promise.all(pages.map(page => page.setViewportSize({ width, height })));
    await checkGameDock(tutor, student, 'ladder');
    for (const page of pages) {
      await expect(() => checkTargets(page)).toPass({ timeout: 4000, intervals: [150, 300] });
      await page.screenshot({ path: join(out, 'ladder-' + (page === tutor ? 'tutor-' : 'student-') + width + '.png') });
    }
  }
  await heard(student, 1);
  await tap(tutor, 'Show the word');
  const changes = [['slap','a',2], ['flap','f',0], ['flip','i',2], ['flop','o',2]];
  for (const [i, [word, tile, index]] of changes.entries()) {
    await tap(tutor, 'Next word: ' + word);
    await expect(button(board(student), tile)).toBeEnabled();
    await put(tile, index);
    await tap(board(student), 'Check');
    await heard(student, i + 2);
  }
  await expect(board(student)).toContainText('whole ladder');
  const verifyLayout = async id => {
    for (const [width, height] of [[320,568], [568,320], [768,1024], [1366,768]]) {
      await tutor.setViewportSize({ width, height });
      await checkGameDock(tutor, student, id);
      await tutor.screenshot({ path: join(out, id + '-tutor-' + width + '.png') });
    }
    await tap(tutor, 'Game settings');
    await visibleVideo(tutor);
    await tap(tutor, 'Back to game');
  };
  await tap(tutor, 'Games');
  await tap(tutor, 'Start the bridge');
  await expect(tutor.locator('[data-tutor-game="bridge"] [data-game-undo]')).toContainText('Switched to Alphabet Bridge');
  await tap(tutor, 'Dismiss');
  await verifyLayout('bridge');
  await expect(board(student)).toHaveCount(0);
  await tap(tutor, 'Show me the next gap');
  await expect(student.getByRole('list', { name: 'The bridge' }).getByRole('button')).toHaveCount(1);
  // Switching games offers an undo that brings the bridge back as it was.
  await tap(tutor, 'Games');
  await tap(tutor, 'Start Phoneme Pop');
  await tap(tutor, 'Undo: bring back Alphabet Bridge');
  await expect(student.getByRole('list', { name: 'The bridge' }).getByRole('button')).toHaveCount(1);
  await tap(tutor, 'Games');
  await tap(tutor, 'Start Phoneme Pop');
  await tap(tutor, 'Dismiss');
  await tap(tutor, 'Split word');
  await verifyLayout('phoneme');
  await tap(tutor, 'Show me the next sound');
  await expect(student.locator('.pop-choice[aria-pressed=true]')).toHaveCount(1);
  await tap(tutor, 'Undo');
  await expect(student.locator('.pop-choice[aria-pressed=true]')).toHaveCount(0);
  await tap(tutor, 'Game settings');
  await expect(button(tutor, 'Level 2')).toBeVisible();
  return { sizes, simulatedMedia: true, studentAutoplay: true, manualReplay: true, completed: true };
}
