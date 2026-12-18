// Word Ladder: the tutor says a word, the student builds it in sound boxes, then each new word
// changes exactly one sound (cat → cap → map → mop → mob). Pure logic, shared by the tutor's
// screen, the student's screen and the server. The tutor's copy is the one that counts.
//
// Each word is a list of its sounds, written as the letters that spell them (sh, ai, ar), one per
// sound box. Boxes follow sounds, never letters: ship has 3 boxes, slip has 4.

import { cleanTileText, tileKind } from './tiles.js';
import { ladderCues } from './ladderCues.js';

const w = (word, sounds) => ({ word, sounds: sounds.split(' ') });

export const PATTERNS = [
  { id: 'short', title: 'Short vowels' },
  { id: 'digraphs', title: 'Blends & digraphs' },
  { id: 'teams', title: 'Vowel teams' },
  { id: 'r', title: 'Bossy R' },
];

// Every step swaps one sound for another, and no step swaps a spelling while keeping its sound
// (feet → feat), so "change one sound" is always the honest instruction. No tray offers two
// spellings of one sound either (c and k), since a child who only hears the word can't choose
// between them. ladder.test.js checks both.
export const CHAINS = [
  { id: 'cat', pattern: 'short', words: [w('cat', 'c a t'), w('cap', 'c a p'), w('map', 'm a p'), w('mop', 'm o p'), w('mob', 'm o b')], extra: ['s', 'i'] },
  { id: 'sit', pattern: 'short', words: [w('sit', 's i t'), w('sat', 's a t'), w('mat', 'm a t'), w('map', 'm a p'), w('mop', 'm o p')], extra: ['b', 'e'] },
  { id: 'hen', pattern: 'short', words: [w('hen', 'h e n'), w('pen', 'p e n'), w('pin', 'p i n'), w('pit', 'p i t'), w('pot', 'p o t')], extra: ['d', 'u'] },
  { id: 'bug', pattern: 'short', words: [w('bug', 'b u g'), w('bag', 'b a g'), w('big', 'b i g'), w('dig', 'd i g'), w('dog', 'd o g')], extra: ['p', 'e'] },
  { id: 'sun', pattern: 'short', words: [w('sun', 's u n'), w('fun', 'f u n'), w('fan', 'f a n'), w('van', 'v a n'), w('vat', 'v a t')], extra: ['b', 'i'] },
  { id: 'ship', pattern: 'digraphs', words: [w('ship', 'sh i p'), w('shop', 'sh o p'), w('chop', 'ch o p'), w('chip', 'ch i p'), w('chin', 'ch i n')], extra: ['th', 'a'] },
  { id: 'thin', pattern: 'digraphs', words: [w('thin', 'th i n'), w('thick', 'th i ck'), w('chick', 'ch i ck'), w('check', 'ch e ck'), w('deck', 'd e ck')], extra: ['sh', 'o'] },
  { id: 'bath', pattern: 'digraphs', words: [w('bath', 'b a th'), w('math', 'm a th'), w('mash', 'm a sh'), w('cash', 'c a sh'), w('dash', 'd a sh')], extra: ['ch', 'i'] },
  { id: 'slip', pattern: 'digraphs', words: [w('slip', 's l i p'), w('slap', 's l a p'), w('flap', 'f l a p'), w('flip', 'f l i p'), w('flop', 'f l o p')], extra: ['r', 'e'] },
  { id: 'rain', pattern: 'teams', words: [w('rain', 'r ai n'), w('main', 'm ai n'), w('mail', 'm ai l'), w('sail', 's ai l'), w('seal', 's ea l')], extra: ['t', 'oa'] },
  { id: 'boat', pattern: 'teams', words: [w('boat', 'b oa t'), w('coat', 'c oa t'), w('coal', 'c oa l'), w('goal', 'g oa l'), w('goat', 'g oa t')], extra: ['s', 'ai'] },
  { id: 'seat', pattern: 'teams', words: [w('seat', 's ea t'), w('heat', 'h ea t'), w('heap', 'h ea p'), w('leap', 'l ea p'), w('leaf', 'l ea f')], extra: ['m', 'oa'] },
  { id: 'card', pattern: 'r', words: [w('card', 'c ar d'), w('hard', 'h ar d'), w('harm', 'h ar m'), w('farm', 'f ar m'), w('form', 'f or m')], extra: ['t', 'ir'] },
  { id: 'bark', pattern: 'r', words: [w('bark', 'b ar k'), w('park', 'p ar k'), w('part', 'p ar t'), w('dart', 'd ar t'), w('dark', 'd ar k')], extra: ['m', 'or'] },
  { id: 'fork', pattern: 'r', words: [w('fork', 'f or k'), w('fort', 'f or t'), w('port', 'p or t'), w('porch', 'p or ch'), w('torch', 't or ch')], extra: ['d', 'ar'] },
];

export const MAX_BOXES = 6;
const BY_ID = new Map(CHAINS.map((chain) => [chain.id, chain]));
export const chainById = (id) => BY_ID.get(id) || null;
export const chainsFor = (pattern) => CHAINS.filter((chain) => chain.pattern === pattern);

// Which box changed between two words of the same length (-1 for the first word, or none).
export function changedBox(chain, step) {
  if (!chain || step < 1 || step >= chain.words.length) return -1;
  const before = chain.words[step - 1].sounds, now = chain.words[step].sounds;
  return now.findIndex((sound, i) => sound !== before[i]);
}

const POSITION = ['first', 'second', 'third', 'fourth', 'fifth', 'sixth'];
// "first", "middle", "last" reads better than numbers for a three-box word.
export function positionName(index, count) {
  if (index < 0) return '';
  if (index === count - 1) return 'last';
  if (index === 0) return 'first';
  if (count === 3) return 'middle';
  return POSITION[index];
}

// Where the swaps fall along a chain, for choosing one: "last, first, middle, last".
export const swapSummary = (chain) => chain.words.slice(1).map((word, i) => positionName(changedBox(chain, i + 1), word.sounds.length)).join(', ');

// The tiles to pick from: every sound in the chain plus a couple of extras, the same for the whole
// chain so the tray never gives away the next word. Consonants, then letter teams, then vowels.
export function trayFor(chain) {
  const tiles = new Set();
  for (const word of chain.words) for (const sound of word.sounds) tiles.add(sound);
  for (const sound of chain.extra || []) tiles.add(sound);
  const rank = { consonant: 0, team: 1, vowel: 2 };
  return [...tiles].sort((a, b) => rank[tileKind(a)] - rank[tileKind(b)] || a.localeCompare(b));
}

// A new game on a chain, at its first word, with empty boxes.
export function newLadder(chainId) {
  const chain = chainById(chainId);
  if (!chain) return null;
  return { kind: 'ladder', chain: chain.id, step: 0, boxes: chain.words[0].sounds.map(() => null), tray: trayFor(chain), tries: 0, check: null };
}

export const currentWord = (state) => chainById(state?.chain)?.words[state.step] || null;
export const isSolved = (state) => Boolean(state?.check?.solved);
export const isFinished = (state) => {
  const chain = chainById(state?.chain);
  return Boolean(chain && state.step === chain.words.length - 1 && isSolved(state));
};
// Words already climbed: these are safe to show the student. The current and later words are not.
export const climbed = (state) => chainById(state?.chain)?.words.slice(0, state.step + (isSolved(state) ? 1 : 0)) || [];

// Only public play data crosses to the student. The tutor and server keep the
// chain (its ID is also the first answer) for page restores and demonstrations.
export function studentLadder(state) {
  const { step, boxes, tray, check } = state;
  return {
    kind: 'ladder', step, boxes, tray,
    // Only send the opaque clip ID for this step, never a word or the clip map.
    cue: ladderCues[currentWord(state).word],
    completed: climbed(state).map(({ word }) => word),
    finished: isFinished(state),
    check: check && { marks: check.marks, solved: check.solved, shown: Boolean(check.shown) },
  };
}

// Colours for each box after Check, by sound: right (this sound, this box), moved (a sound this
// word has, in another box), or wrong. A sound counts as "moved" only as many times as the word
// still needs it, as in Wordle.
export function marks(boxes, target) {
  const result = boxes.map((tile, i) => (tile === target[i] ? 'right' : null));
  const left = new Map();
  target.forEach((sound, i) => { if (result[i] !== 'right') left.set(sound, (left.get(sound) || 0) + 1); });
  return result.map((mark, i) => {
    if (mark) return mark;
    const n = left.get(boxes[i]) || 0;
    if (n > 0) { left.set(boxes[i], n - 1); return 'moved'; }
    return 'wrong';
  });
}

// Applies one action and returns the new state (the old one is never changed).
//   { a: 'put', box, tile }   a tile from the tray goes into a box
//   { a: 'clear', box }       a box is emptied
//   { a: 'check' }            colour the boxes; all right means the word is built
//   { a: 'show' }             tutor: fill in the word, to model it
//   { a: 'next' }             tutor: on to the next word, starting from this one
export function applyLadder(state, act) {
  const chain = chainById(state?.chain);
  if (!chain || !act) return state;
  const target = chain.words[state.step].sounds;
  const box = act.box;
  const inRange = Number.isInteger(box) && box >= 0 && box < state.boxes.length;
  switch (act.a) {
    case 'put':
      if (!inRange || isSolved(state) || !state.tray.includes(act.tile) || state.boxes[box] === act.tile) return state;
      return { ...state, boxes: state.boxes.map((tile, i) => (i === box ? act.tile : tile)), check: null };
    case 'clear':
      if (!inRange || isSolved(state) || state.boxes[box] === null) return state;
      return { ...state, boxes: state.boxes.map((tile, i) => (i === box ? null : tile)), check: null };
    case 'check': {
      if (state.check || state.boxes.some((tile) => tile === null)) return state;
      const colours = marks(state.boxes, target);
      return { ...state, tries: state.tries + 1, check: { marks: colours, solved: colours.every((m) => m === 'right') } };
    }
    case 'show':
      if (isSolved(state)) return state;
      return { ...state, boxes: [...target], check: { marks: target.map(() => 'right'), solved: true, shown: true } };
    case 'next':
      if (state.step >= chain.words.length - 1) return state;
      return { ...state, step: state.step + 1, tries: 0, boxes: [...target], check: null };
    default:
      return state;
  }
}

// A restored game (from the server, after a reconnect), checked against its chain. Null if unusable.
export function cleanLadder(value) {
  const chain = chainById(value?.chain);
  if (!chain || value.kind !== 'ladder' || !Number.isInteger(value.step) || value.step < 0 || value.step >= chain.words.length) return null;
  const count = chain.words[value.step].sounds.length;
  const tray = trayFor(chain);
  const boxes = Array.isArray(value.boxes) && value.boxes.length === count ? value.boxes.map((tile) => (tray.includes(tile) ? tile : null)) : chain.words[value.step].sounds.map(() => null);
  const attempts = value.tries ?? value.check?.tries;
  const tries = Number.isSafeInteger(attempts) && attempts > 0 ? attempts : 0;
  const state = { kind: 'ladder', chain: chain.id, step: value.step, boxes, tray, tries, check: null };
  if (value.check?.solved && value.check.shown) return applyLadder(state, { a: 'show' });
  if (value.check && boxes.every((tile) => tile !== null)) {
    return applyLadder({ ...state, tries: Math.max(0, tries - 1) }, { a: 'check' });
  }
  return state;
}

// Is this a well-formed student action? The server checks what a student sends before passing it on.
export function cleanLadderAct(act) {
  if (!act || typeof act !== 'object') return null;
  if (act.a === 'check') return { a: 'check' };
  if (!Number.isInteger(act.box) || act.box < 0 || act.box >= MAX_BOXES) return null;
  if (act.a === 'clear') return { a: 'clear', box: act.box };
  if (act.a === 'put') {
    const tile = cleanTileText(act.tile);
    return tile && tile === act.tile ? { a: 'put', box: act.box, tile } : null;
  }
  return null;
}

// A gentle hint after a Check that missed, for solo play where no tutor is there to coach. It names
// only the boxes to fix, never a sound, so it never gives the word away.
export function ladderHint(state) {
  if (!state?.check || isSolved(state)) return null;
  const count = state.boxes.length;
  const off = state.check.marks.map((mark, i) => (mark === 'right' ? -1 : i)).filter((i) => i >= 0);
  if (!off.length) return null;
  const names = off.map((i) => positionName(i, count));
  const where = names.length === 1 ? `the ${names[0]} box` : `the ${names.slice(0, -1).join(', ')} and ${names.at(-1)} boxes`;
  const moved = off.length > 1 && off.every((i) => state.check.marks[i] === 'moved');
  return moved ? `Listen again. Those sounds are right but in the wrong boxes: swap ${where}.` : `Listen again, then try a new sound in ${where}.`;
}

// The ladder after this one in the same pattern, going round to the first again.
export function nextChain(chainId) {
  const chain = chainById(chainId);
  if (!chain) return CHAINS[0].id;
  const list = chainsFor(chain.pattern);
  return list[(list.indexOf(chain) + 1) % list.length].id;
}
