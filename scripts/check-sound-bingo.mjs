import assert from 'node:assert/strict';
import { expect } from '@playwright/test';
import { gamesOpener } from './dock-helpers.mjs';
import { join } from 'node:path';
import { visibleVideo } from './check-game-layout.mjs';
import { popSounds } from '../shared/popSounds.js';
import { label, voice } from '../shared/bingo.js';

const button = (page, name) => page.getByRole('button', { name, exact:true });
const tap = (page, name) => button(page, name).tap();
const card = page => page.locator('[data-bingo-board]');
const cells = page => card(page).locator('[data-cell]');
const state = page => page.evaluate(() => window.smokeReceived.filter(m => m.game?.kind === 'bingo').at(-1).game);
const target = g => g.card.find(t => popSounds[voice(t)] === g.cue);
const sizes = [[320,568],[393,852],[568,320],[667,375],[740,390],[768,1024],[1024,768],[1366,768]];

async function reachable(page) {
  const tutor = await page.locator('.tb-game').isVisible();
  const check = async () => {
    const clipped = await card(page).evaluate(node => {
      const frame = node.closest('.bingo-scroll') || node;
      return frame.scrollWidth > frame.clientWidth+1 || document.documentElement.scrollWidth > innerWidth+1;
    });
    assert(!clipped, 'Bingo must not scroll sideways');
    for (const cell of await card(page).locator('button:visible').all()) {
      // A tutor must be able to respond immediately, with video in sight.
      if (!tutor) await cell.scrollIntoViewIfNeeded();
      const error = await cell.evaluate(el => {
        const r = el.getBoundingClientRect();
        const reached = [[.2,.2],[.5,.5],[.8,.8]].every(([x,y]) =>
          el.contains(document.elementFromPoint(r.left+r.width*x,r.top+r.height*y)));
        if (!reached || r.width < 43.9 || r.height < 43.9) return [el.ariaLabel || el.textContent,r.toJSON(),innerWidth,innerHeight];
      });
      assert(!error,JSON.stringify(error));
    }
  };
  // On timeout, check once more so the report names the cell that failed.
  await expect(check).toPass({ timeout: 5000, intervals:[200,350] }).catch(check);
}

async function playSolo(page, base, out) {
  const calls = [];
  page.on('request', req => {
    const match = req.url().match(/ladder-cues\/([a-f0-9]+)\.flac/);
    if (match) calls.push(match[1]);
  });
  await page.goto(base+'/games');
  await page.getByRole('link',{ name:/^Play free\s*:\s*Sound Bingo$/ }).tap();
  await button(page,'Play Sound Bingo').waitFor();
  await page.screenshot({ path: join(out,'bingo-setup.png') });
  await page.getByLabel('Sound group').selectOption('custom');
  await expect(button(page,'Play Sound Bingo')).toBeDisabled();
  for (const name of ['c','k','m','s','t','p','n','f','sh','ch']) await tap(page,new RegExp('^'+name+' as in '));
  await expect(button(page,/^c as in /)).toHaveAttribute('aria-pressed','false');
  await tap(page,'Play Sound Bingo');
  await expect(cells(page)).toHaveCount(9);
  for (let i=0; i<9; i++) {
    await expect.poll(()=>calls.length).toBe(i+1);
    const letters = await cells(page).allTextContents();
    const match = letters.findIndex(t => popSounds[voice(t)] === calls[i]);
    assert(match >= 0);
    if (i === 0) {
      await cells(page).nth((match+1)%9).tap();
      await expect(card(page)).toContainText('Try another square');
      await tap(page,'Hint');
      await expect(card(page).locator('img')).toBeVisible();
      await tap(page,'Hide hint');
      await tap(page,'Hear it again');
    }
    await cells(page).nth(match).tap();
    await expect(card(page).locator('.bingo-marked,.bingo-win')).toHaveCount(i+1);
    if (await card(page).locator('.bingo-win').count()) break;
  }
  await expect(card(page).locator('.bingo-win')).toHaveCount(3);
  await page.screenshot({ path: join(out,'bingo-won.png') });
  await tap(page,'Play again');
  await expect(card(page).locator('.bingo-win')).toHaveCount(0);
  await tap(page,'Settings');
  await page.getByLabel('Sound group').selectOption('mix');
  await tap(page,'4 × 4');
  await tap(page,'Deal new card');
  await expect(cells(page)).toHaveCount(16);
  await page.setViewportSize({ width:320, height:568 });
  await reachable(page);
}

export async function checkSoundBingo({ tutor, student, context }, base, out) {
  const solo = await context.newPage();
  try { await playSolo(solo,base,out); }
  catch (error) { await solo.screenshot({ path: join(out,'bingo-solo-failure.png') }).catch(() => {}); throw error; }
  finally { await solo.close(); }
  await student.getByText(/^Room [0-9]{4}$/).first().tap();
  await gamesOpener(tutor).tap();
  await tap(tutor,'Set up Sound Bingo');
  await expect(tutor.getByRole('dialog', { name:'Sound Bingo' })).toBeVisible();
  await tutor.getByLabel('Confirm each tap').check();
  await tutor.getByLabel('Play my own card').check();
  // A short consonant may finish before the first board assertion runs.
  await student.evaluate(() => {
    window.bingoPlayed = new Promise(resolve => {
      const observer = new MutationObserver(() => {
        if (document.querySelector('[data-bingo-board] [data-playing=true]')) {
          observer.disconnect();
          resolve(true);
        }
      });
      observer.observe(document.body, { subtree:true, childList:true, attributes:true, attributeFilter:['data-playing'] });
    });
  });
  await tap(tutor,'Start Sound Bingo');
  await expect(cells(student)).toHaveCount(9);
  await expect(cells(tutor)).toHaveCount(9);
  const initial = await state(student);
  assert(!('order' in initial || 'partner' in initial || 'target' in initial));
  assert.notDeepEqual(await cells(tutor).allTextContents(),await cells(student).allTextContents());
  await student.waitForFunction(() => window.bingoPlayed, undefined, { timeout:5000 });
  await tap(tutor,'Show mouth picture');
  await expect(card(student).locator('img')).toBeVisible();
  await tap(tutor,'Hide mouth picture');
  await cells(student).nth(initial.card.findIndex(t=>t!==target(initial))).tap();
  await tap(tutor,'Ask to try again');
  await expect(card(student)).toContainText('Try another square');
  await tap(tutor,'Skip');
  await expect.poll(async()=> (await state(student)).turn).toBe(1);
  for (let i=0; i<9; i++) {
    const view = await state(student);
    const sound = label(target(view));
    await tap(card(student),sound);
    await expect(card(student)).toContainText('teacher is checking');
    await tap(tutor,'Confirm match');
    await expect(card(student)).toContainText('Waiting for your teacher');
    await tap(card(tutor),sound);
    await expect.poll(async()=> (await state(student)).ready).toBe(true);
    if ((await state(student)).winner) break;
    await tap(tutor,'Call next sound');
    await expect.poll(async()=> (await state(student)).turn).toBe(view.turn+1);
  }
  await expect(card(student)).toContainText(/bingo/i);
  await tap(tutor,'Undo');
  await expect.poll(async()=> (await state(student)).winner).toBeNull();
  await tap(tutor,'Game settings');
  await tutor.getByLabel('Confirm each tap').uncheck();
  await tutor.getByLabel('Play my own card').uncheck();
  await tap(tutor,'5 × 5');
  await tap(tutor,'Deal new card');
  await expect(cells(student)).toHaveCount(25);
  const shared = await state(student);
  await tap(card(student),label(target(shared)));
  await expect(card(tutor).locator('.bingo-marked')).toHaveCount(1);
  await student.reload();
  await expect(card(student).locator('.bingo-marked')).toHaveCount(1);
  assert.equal((await state(student)).round, shared.round);
  await tap(tutor,'Undo');
  await expect(card(student).locator('.bingo-marked')).toHaveCount(0);
  // A tablet's normally open materials sheet must not replace a restored game.
  await tutor.setViewportSize({ width:768, height:1024 });
  await tutor.reload();
  await expect(cells(tutor)).toHaveCount(25);
  assert.equal((await state(student)).round, shared.round);
  await tap(tutor,'Start video');
  await tap(student,/Start video|Join .* on video/);
  const screens = [tutor,student];
  await Promise.all(screens.map(p=>p.waitForFunction(()=>document.querySelector('[data-video-media] .camera-frame > video')?.videoWidth>0)));
  for (const [width,height] of sizes) {
    await Promise.all(screens.map(p=>p.setViewportSize({width,height})));
    await visibleVideo(tutor);
    await visibleVideo(student);
    await expect(student.getByRole('button', { name:'Show match' })).toHaveCount(0);
    for (const page of screens) {
      await reachable(page);
      await page.screenshot({ path:join(out,'bingo-'+(page===tutor?'teacher-':'student-')+width+'.png') });
    }
  }
  // Resizing a phone-emulated page can leave Chrome pinch-zoomed, which sends taps to the wrong place.
  const cdp = await tutor.context().newCDPSession(tutor);
  await cdp.send('Emulation.setPageScaleFactor', { pageScaleFactor: 1 });
  await cdp.detach();
  await tap(tutor,'Show match');
  await expect(card(student).locator('.bingo-marked')).toHaveCount(1);
  await tutor.setViewportSize({ width:393, height:852 });
  const before = await state(student);
  await tap(tutor,'Game settings');
  await visibleVideo(tutor);
  await tap(tutor,'Keep playing');
  await gamesOpener(tutor).tap();
  await visibleVideo(tutor);
  await tap(tutor,'Back to Sound Bingo');
  await tap(tutor,'Materials');
  await visibleVideo(tutor);
  await tap(tutor,'Back to game');
  assert.deepEqual(await state(student),before);
  await tap(card(tutor),'Call next sound');
  await expect.poll(async()=> (await state(student)).step).toBe(1);
  // End game is one tap, so it offers an undo that brings back the same card and turn.
  const playing = await state(student);
  await tap(tutor,'Put Sound Bingo away');
  await expect(card(student)).toHaveCount(0);
  await tap(tutor,'Undo: bring back Sound Bingo');
  await expect(card(student)).toHaveCount(1);
  assert.deepEqual(await state(student),playing);
  await expect(tutor.locator('[data-game-undo]')).toHaveCount(0);
  await tap(tutor,'Put Sound Bingo away');
  await expect(card(student)).toHaveCount(0);
  await expect(student.locator('[data-board-surface]')).toBeVisible();
  await expect(tutor.locator('[data-game-undo]')).toBeVisible();
  return { solo:true, classroom:true, twoCards:true, automatic:true, manual:true, sizes };
}
