import { describe, expect, it } from 'vitest';
import { CHAINS, PATTERNS, ladderHint, nextChain, studentLadder, applyLadder, changedBox, chainsFor, cleanLadder, cleanLadderAct, climbed, isFinished, marks, newLadder, positionName, swapSummary, trayFor } from './ladder.js';
import { cleanTileText } from './tiles.js';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { ladderCues } from './ladderCues.js';
import { soundId } from './soundIds.js';

const build = (state, sounds) => sounds.reduce((s, tile, box) => applyLadder(s, { a: 'put', box, tile }), state);

describe('the chains', () => {
  it('change exactly one sound at every step, with no word used twice', () => {
    for (const chain of CHAINS) {
      expect(new Set(chain.words.map((w) => w.word)).size).toBe(chain.words.length);
      for (let step = 1; step < chain.words.length; step += 1) {
        const before = chain.words[step - 1].sounds, now = chain.words[step].sounds;
        expect(now.length, chain.id).toBe(before.length);
        expect(now.filter((sound, i) => sound !== before[i]).length, `${chain.id} step ${step}`).toBe(1);
      }
    }
  });

  it('spell each word with its sounds and use only valid tiles', () => {
    for (const chain of CHAINS) {
      for (const { word, sounds } of chain.words) {
        expect(sounds.join(''), chain.id).toBe(word);
        for (const sound of sounds) expect(cleanTileText(sound)).toBe(sound);
      }
    }
  });

  it('give every pattern at least three chains and unique ids', () => {
    expect(new Set(CHAINS.map((c) => c.id)).size).toBe(CHAINS.length);
    for (const pattern of PATTERNS) expect(chainsFor(pattern.id).length).toBeGreaterThanOrEqual(3);
  });

  it('name where each swap falls', () => {
    const cat = CHAINS.find((c) => c.id === 'cat');
    expect(changedBox(cat, 0)).toBe(-1);
    expect(changedBox(cat, 2)).toBe(0);
    expect(swapSummary(cat)).toBe('last, first, middle, last');
    expect(positionName(1, 4)).toBe('second');
  });

  it('never offer two spellings of one sound on a tray (c and k)', () => {
    for (const chain of CHAINS) {
      const ids = trayFor(chain).map((tile) => soundId(tile));
      expect(new Set(ids).size, chain.id + ': ' + trayFor(chain).join(' ')).toBe(ids.length);
    }
  });

  it('offer the same tray for the whole chain, with every sound it needs', () => {
    const tray = trayFor(CHAINS.find((c) => c.id === 'ship'));
    for (const sound of ['sh', 'ch', 'i', 'o', 'p', 'n', 'th', 'a']) expect(tray).toContain(sound);
    expect(tray.indexOf('p')).toBeLessThan(tray.indexOf('sh'));
    expect(tray.indexOf('sh')).toBeLessThan(tray.indexOf('a'));
  });
});

describe('checking by sound', () => {
  it('marks right, moved and wrong boxes, counting repeated sounds once', () => {
    expect(marks(['m', 'a', 't'], ['m', 'a', 'p'])).toEqual(['right', 'right', 'wrong']);
    expect(marks(['p', 'a', 'm'], ['m', 'a', 'p'])).toEqual(['moved', 'right', 'moved']);
    expect(marks(['p', 'p', 'a'], ['p', 'a', 't'])).toEqual(['right', 'wrong', 'moved']);
  });
});

describe('playing a chain', () => {
  it('builds the first word, checks it and moves on from the word just made', () => {
    let game = newLadder('cat');
    expect(game.boxes).toEqual([null, null, null]);
    expect(applyLadder(game, { a: 'check' })).toBe(game); // not every box is filled
    game = build(game, ['c', 'a', 'p']);
    game = applyLadder(game, { a: 'check' });
    expect(game.check).toMatchObject({ solved: false, marks: ['right', 'right', 'wrong'] });
    expect(game.tries).toBe(1);
    game = applyLadder(game, { a: 'put', box: 2, tile: 't' });
    expect(game.check).toBe(null);
    game = applyLadder(game, { a: 'check' });
    expect(game.check.solved).toBe(true);
    expect(game.tries).toBe(2);
    expect(climbed(game).map((w) => w.word)).toEqual(['cat']);
    expect(applyLadder(game, { a: 'put', box: 0, tile: 'm' })).toBe(game); // solved words are locked
    game = applyLadder(game, { a: 'next' });
    expect(game).toMatchObject({ step: 1, tries: 0, boxes: ['c', 'a', 't'], check: null });
    expect(climbed(game).map((w) => w.word)).toEqual(['cat']);
  });

  it('lets the tutor model a word and skip ahead, and knows when the ladder is done', () => {
    let game = newLadder('cat');
    for (let step = 0; step < 5; step += 1) {
      game = applyLadder(game, { a: 'show' });
      expect(game.check).toMatchObject({ solved: true, shown: true });
      if (step < 4) game = applyLadder(game, { a: 'next' });
    }
    expect(game.step).toBe(4);
    expect(isFinished(game)).toBe(true);
    expect(applyLadder(game, { a: 'next' })).toBe(game);
  });

  it('ignores tiles that are not on the tray and boxes that do not exist', () => {
    const game = newLadder('cat');
    expect(applyLadder(game, { a: 'put', box: 0, tile: 'z' })).toBe(game);
    expect(applyLadder(game, { a: 'put', box: 3, tile: 'c' })).toBe(game);
    expect(applyLadder(game, { a: 'clear', box: 0 })).toBe(game);
    expect(newLadder('nope')).toBe(null);
  });
});

describe('restoring and checking messages', () => {
  it('restores a game from the server and rebuilds its check', () => {
    const game = applyLadder(build(newLadder('ship'), ['sh', 'o', 'p']), { a: 'check' });
    const restored = cleanLadder(JSON.parse(JSON.stringify(game)));
    expect(restored).toEqual(game);
    expect(cleanLadder({ kind: 'ladder', chain: 'ship', step: 9 })).toBe(null);
    expect(cleanLadder({ kind: 'ladder', chain: 'ship', step: 1, boxes: ['zz', 'o', 'p'] }).boxes).toEqual([null, 'o', 'p']);
  });

  it('retains attempts through edits, duplicate checks, refresh and demonstration', () => {
    let game = applyLadder(build(newLadder('cat'), ['s','a','t']), { a: 'check' });
    expect(applyLadder(game, { a: 'check' })).toBe(game);
    game = cleanLadder(applyLadder(game, { a: 'clear', box: 0 }));
    game = applyLadder(game, { a: 'put', box: 0, tile: 'p' });
    game = applyLadder(game, { a: 'check' });
    expect(game.tries).toBe(2);
    expect(cleanLadder(game)).toEqual(game);
    expect(cleanLadder(applyLadder(game, { a: 'show' })).tries).toBe(2);
    expect(applyLadder(game, { a: 'next' }).tries).toBe(0);
  });

  it('only reveals completed words, never a chain ID, target or solution list', () => {
    for (const chain of CHAINS) {
      let game = newLadder(chain.id);
      for (const [i, word] of chain.words.entries()) {
        const view = studentLadder(game);
        expect(view).not.toHaveProperty('chain');
        expect(view.completed).toEqual(chain.words.slice(0, i).map(w => w.word));
        expect(view.finished).toBe(false);
        expect(Object.keys(view).sort()).toEqual(['boxes', 'check', 'completed', 'cue', 'finished', 'kind', 'step', 'tray']);
        expect(view.cue).toBe(ladderCues[word.word]);
        expect(view.cue).toMatch(/^[a-f0-9]{16}$/);
        const audio = readFileSync(new URL(`../public/ladder-cues/${view.cue}.flac`, import.meta.url));
        expect(audio.toString('ascii', 0, 4)).toBe('fLaC');
        expect(createHash('sha256').update(audio).digest('hex').slice(0, 16)).toBe(view.cue);
        for (const upcoming of chain.words.slice(i)) {
          expect(Object.values(view).flat()).not.toContain(upcoming.word);
        }
        game = applyLadder(game, { a: 'show' });
        expect(studentLadder(game).completed.at(-1)).toBe(word.word);
        game = applyLadder(game, { a: 'next' });
      }
      expect(studentLadder(game).finished).toBe(true);
    }
  });

  it('accepts only well-formed student actions', () => {
    expect(cleanLadderAct({ a: 'put', box: 1, tile: 'sh' })).toEqual({ a: 'put', box: 1, tile: 'sh' });
    expect(cleanLadderAct({ a: 'clear', box: 0, extra: 1 })).toEqual({ a: 'clear', box: 0 });
    expect(cleanLadderAct({ a: 'check' })).toEqual({ a: 'check' });
    for (const bad of [null, {}, { a: 'show' }, { a: 'next' }, { a: 'put', box: 9, tile: 'a' }, { a: 'put', box: 0, tile: ' a' }, { a: 'put', box: 0, tile: '<b>' }]) {
      expect(cleanLadderAct(bad)).toBe(null);
    }
  });

  it('gives solo players a hint that names boxes, never the sounds', () => {
    const game = newLadder('cat');
    expect(ladderHint(game)).toBe(null);
    const missed = applyLadder(build(game, ['c', 'a', 'p']), { a: 'check' });
    expect(ladderHint(missed)).toBe('Listen again, then try a new sound in the last box.');
    const two = applyLadder(build(game, ['m', 'a', 'p']), { a: 'check' });
    expect(ladderHint(two)).toBe('Listen again, then try a new sound in the first and last boxes.');
    const swapped = applyLadder(build(game, ['t', 'a', 'c']), { a: 'check' });
    expect(ladderHint(swapped)).toMatch(/swap the first and last boxes/);
    for (const hint of [missed, two, swapped].map(ladderHint)) expect(hint).not.toMatch(/\bcat\b/);
    expect(ladderHint(applyLadder(build(game, ['c', 'a', 't']), { a: 'check' }))).toBe(null);
  });

  it('moves on to the next ladder in the same pattern and wraps round', () => {
    for (const pattern of PATTERNS) {
      const list = chainsFor(pattern.id);
      list.forEach((chain, i) => expect(nextChain(chain.id)).toBe(list[(i + 1) % list.length].id));
    }
    expect(nextChain('nope')).toBe(CHAINS[0].id);
  });
});
