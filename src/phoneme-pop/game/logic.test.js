import { describe, expect, it } from 'vitest';
import { wordLists } from '../data/wordLists.js';
import { checkAnswer, makeTiles, pickNextWord, shuffleTiles } from './logic.js';
import { playableBank } from './wordBank.js';
import { WORD_BANK } from '../../../server/words/wordBank.js';

const solvedAll = (level) => new Set(wordLists[level].map((w) => w.word));
const sounds = (tiles) => tiles.map((t) => t.sound).join('|');

describe('shuffleTiles', () => {
  it('keeps the blocks but never opens on the answer across the full bank', () => {
    for (const word of WORD_BANK) {
      const tiles = makeTiles(word);
      let previous = [];
      for (const rng of [() => 0, () => 0, () => 0.999, Math.random, Math.random]) {
        const out = shuffleTiles(tiles, rng, { previous, word: word.word });
        expect([...out].sort((a,b) => a.index - b.index)).toEqual(tiles);
        expect(checkAnswer(out, word)).toBe('wrong-order');
        const visible = out.map(t => t.sound).join('').normalize('NFD').replace(/\p{M}/gu, '');
        expect(visible).not.toBe(word.word);
        if (tiles.length > 2) expect(sounds(out)).not.toBe(sounds(previous));
        previous = out;
      }
    }
  });

  it('can use all five unsolved orders for cat and varies the placement on the next word', () => {
    const [cat, dog] = wordLists[1].map(makeTiles);
    const orders = new Set();
    for (const first of [0, 0.4, 0.8]) for (const second of [0, 0.6]) {
      let draw = 0;
      const rng = () => draw++ % 2 ? second : first;
      const previous = shuffleTiles(cat, rng);
      orders.add(sounds(previous));
      const next = shuffleTiles(dog, rng, { previous });
      expect(next.map(t => t.index)).not.toEqual(previous.map(t => t.index));
    }
    expect(orders.size).toBe(5);
  });

  it('excludes impossible words from play and progress, including matching letters with different marks', () => {
    const impossible = [{ word: 'a', phonemes: ['ă'] }, { word: 'aa', phonemes: ['ă', 'ā'] }, { word: 'sss', phonemes: ['s', 'ss'] }];
    for (const word of impossible) expect(shuffleTiles(makeTiles(word))).toBeNull();
    const cat = wordLists[1][0];
    const levels = [{ level: 1 }, { level: 2 }];
    expect(playableBank({ levels, words: { 1: [...impossible, cat], 2: impossible } }))
      .toEqual({ levels: [{ level: 1, count: 1 }], words: { 1: [cat] } });
    expect(playableBank({ levels, words: { 1: impossible } })).toBeNull();
  });
});

describe('pickNextWord', () => {
  it('finishing a level moves straight to a word from the next level', () => {
    const next = pickNextWord({ level: 1, solved: solvedAll(1), currentWord: wordLists[1][0] });
    expect(next.levelUp).toBe(true);
    expect(next.level).toBe(2);
    expect(wordLists[2]).toContain(next.word);
    expect(next.solved.size).toBe(0);
  });

  it('wraps from the last level back to level 1', () => {
    const next = pickNextWord({ level: 3, solved: solvedAll(3), currentWord: wordLists[3][0] });
    expect(next.level).toBe(1);
  });

  it('brings skipped words back until they are solved', () => {
    const [a, b] = wordLists[1];
    const solved = new Set(wordLists[1].slice(2).map((w) => w.word));
    const next = pickNextWord({ level: 1, solved, currentWord: a });
    expect(next.levelUp).toBe(false);
    expect(next.word).toBe(b);
  });

  it('only repeats the current word when it is the last one left', () => {
    const [a] = wordLists[1];
    const solved = new Set(wordLists[1].slice(1).map((w) => w.word));
    expect(pickNextWord({ level: 1, solved, currentWord: a }).word).toBe(a);
  });
});

describe('checkAnswer', () => {
  const word = wordLists[1][0];
  const tiles = makeTiles(word);

  it('accepts the sounds in order', () => {
    expect(checkAnswer(tiles, word)).toBe('correct');
  });

  it('flags the right sounds in the wrong order', () => {
    expect(checkAnswer([...tiles].reverse(), word)).toBe('wrong-order');
  });

  it('waits for every sound before judging', () => {
    expect(checkAnswer(tiles.slice(0, 1), word)).toBe('incomplete');
  });
});

describe('a bigger word bank', () => {
  const lists = {
    1: [{ word: 'cat', phonemes: ['c', 'ă', 't'], display: 'căt' }],
    4: [{ word: 'car', phonemes: ['c', 'ar'], display: 'c[ar]' }],
  };
  it('plays from the lists it is given and moves through their levels', () => {
    const next = pickNextWord({ level: 1, solved: new Set(['cat']), currentWord: lists[1][0] }, Math.random, lists);
    expect(next).toMatchObject({ level: 4, levelUp: true, word: lists[4][0] });
    const wrap = pickNextWord({ level: 4, solved: new Set(['car']), currentWord: lists[4][0] }, Math.random, lists);
    expect(wrap).toMatchObject({ level: 1, levelUp: true });
  });
});
