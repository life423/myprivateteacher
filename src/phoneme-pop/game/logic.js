import { wordLists } from '../data/wordLists.js';

export const LEVELS = Object.keys(wordLists).map(Number).sort((a, b) => a - b);
export const POINTS_PER_WORD = 10;

export function randomItem(list, rng = Math.random) {
  return list[Math.floor(rng() * list.length)];
}

export function makeTiles(word) {
  return word.phonemes.map((sound, index) => ({ id: `${word.word}-${index}`, sound, index }));
}

const soundsOf = (tiles) => tiles.map((t) => t.sound).join('|');

// Ignore vowel marks and tile boundaries when checking what a child can read.
// The answer checker still compares the individual sounds.
const plain = (text) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
const spelling = (tiles) => plain(tiles.map(t => t.sound).join(''));

export function shuffleTiles(tiles, rng = Math.random, { previous = [], word = '' } = {}) {
  const answers = new Set([spelling(tiles), plain(word)]);
  const repeat = previous.length === tiles.length ? spelling(previous.map(t => tiles[t.index])) : null;
  // Fisher-Yates gives each visible arrangement equal weight, even for repeated
  // sounds. Avoid reusing the previous round's placement when there's a choice.
  for (let attempt = 0; tiles.length > 2 && attempt < 20; attempt += 1) {
    const out = [...tiles];
    for (let i = out.length - 1; i > 0; i -= 1) {
      const j = Math.floor(rng() * (i + 1));
      [out[i], out[j]] = [out[j], out[i]];
    }
    const shown = spelling(out);
    if (!answers.has(shown) && shown !== repeat) return out;
  }

  // A stuck random source must still work. Two-block words have just one
  // unsolved order, so repeating that order is necessary.
  return swapTiles(tiles, answers, repeat);
}

function swapTiles(tiles, answers, repeat) {
  let fallback = null;
  for (let i = 0; i < tiles.length; i += 1) {
    for (let j = i + 1; j < tiles.length; j += 1) {
      const out = [...tiles];
      [out[i], out[j]] = [out[j], out[i]];
      const shown = spelling(out);
      if (answers.has(shown)) continue;
      if (shown !== repeat) return out;
      fallback = out;
    }
  }
  return fallback;
}

export function canShuffle(word) {
  if (!Array.isArray(word?.phonemes) || !word.phonemes.length || !word.word) return false;
  const tiles = makeTiles(word);
  return Boolean(swapTiles(tiles, new Set([spelling(tiles), plain(word.word)])));
}

// A level is finished once every word in it is solved; skipped words come back
// around. Finishing a level moves straight into the next one, wrapping to the first.
// lists: the words by level (the server's word bank, or the built-in words).
export function pickNextWord({ level, solved, currentWord }, rng = Math.random, lists = wordLists) {
  const levels = Object.keys(lists).map(Number).sort((a, b) => a - b);
  const unsolved = (lists[level] || []).filter((w) => !solved.has(w.word));
  if (unsolved.length === 0) {
    const nextLevel = levels.find((l) => l > level) ?? levels[0]; // the next level up, whatever its number
    return { level: nextLevel, solved: new Set(), word: randomItem(lists[nextLevel], rng), levelUp: true };
  }
  const fresh = unsolved.filter((w) => w.word !== currentWord?.word);
  return { level, solved, word: randomItem(fresh.length ? fresh : unsolved, rng), levelUp: false };
}

// Compares sounds rather than tile identity, so a repeated sound still checks out.
export function checkAnswer(selected, word) {
  if (selected.length < word.phonemes.length) return 'incomplete';
  return soundsOf(selected) === word.phonemes.join('|') ? 'correct' : 'wrong-order';
}
