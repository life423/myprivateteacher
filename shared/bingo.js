import { popSounds } from './popSounds.js';
import { soundId } from './soundIds.js';

// A tile names a spelling, not a file. Both th sounds have the same printed
// form, so they are mutually exclusive even though their clips differ.
export const label = tile => tile === 'th+' ? 'th' : tile;
export const voice = tile => tile === 'th+' ? 'th-voiced' : tile === 'tch' ? 'ch' : soundId(tile);
const consonants = 'm s t p n f b d h k l r v w y z g j sh ch th ng';
const vowels = 'ă ĕ ĭ ŏ ŭ ā ē ī ō ū ou ar or er';
export const SPELLINGS = (consonants + ' ' + vowels + ' th+ c ck ph tch ai ea ee igh oa ir ur').split(' ');
export const DECKS = [
  { id: 'mix', name: 'Mixed sounds', pool: (consonants + ' ' + vowels).split(' ') },
  { id: 'first', name: 'First sounds', pool: 'm s t p n f b d h l r c ă ĕ ĭ ŏ ŭ'.split(' ') },
  { id: 'teams', name: 'Letter teams', pool: 'sh ch th ck ng ph ai ee igh oa ou ar or ir'.split(' ') },
  { id: 'vowels', name: 'Vowels', pool: vowels.split(' ') },
  { id: 'consonants', name: 'Consonants', pool: consonants.split(' ') },
];
export const defaultBingo = { size: 3, deck: 'mix', custom: [], manual: false, two: false };
export const poolFor = settings => settings.deck === 'custom' ? settings.custom : DECKS.find(d => d.id === settings.deck)?.pool;
export const conflict = (tiles, tile) => tiles.find(t => label(t) === label(tile) || voice(t) === voice(tile));
function validPool(pool) {
  return Array.isArray(pool) && pool.length <= SPELLINGS.length &&
    pool.every((tile, i) => SPELLINGS.includes(tile) && popSounds[voice(tile)] && !conflict(pool.slice(0, i), tile));
}
export function validSettings(settings) {
  if (!settings || ![3, 4, 5].includes(settings.size)) return false;
  const pool = poolFor(settings);
  return validPool(pool) && pool.length >= settings.size ** 2;
}

function shuffle(values, rng) {
  const result = [...values];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}
const fresh = {
  hit: false, tutorHit: false, miss: null, tutorMiss: null, pending: null, hint: false,
};
export function newBingo(settings = defaultBingo, rng = Math.random) {
  if (!validSettings(settings)) return null;
  const { size, deck, manual, two } = settings;
  const card = shuffle(poolFor(settings), rng).slice(0, size ** 2);
  const partner = two ? shuffle(card, rng) : null;
  if (partner?.every((tile, i) => card[i] === tile)) [partner[0], partner[1]] = [partner[1], partner[0]];
  return {
    kind: 'bingo', size, deck, custom: deck === 'custom' ? [...settings.custom] : [],
    manual: Boolean(manual), card, partner, order: shuffle(card, rng),
    round: crypto.randomUUID(), turn: 0, step: 0, ...fresh,
  };
}

export function winningLine(card, marked, size) {
  if (marked.length < size) return [];
  const range = Array.from({ length: size }, (_, i) => i);
  const lines = [
    ...range.map(i => range.map(j => i * size + j)),
    ...range.map(i => range.map(j => j * size + i)),
    range.map(i => i * size + i), range.map(i => (i + 1) * (size - 1)),
  ];
  return lines.find(line => line.every(i => marked.includes(card[i]))) ?? [];
}

export const target = game => game.order[game.step];
export const completed = game => game.hit && (!game.partner || game.tutorHit);
function results(game) {
  const previous = game.order.slice(0, game.step);
  const marks = game.hit ? [...previous, target(game)] : previous;
  const teacherMarks = game.tutorHit ? [...previous, target(game)] : previous;
  const line = winningLine(game.card, marks, game.size);
  const teacherLine = game.partner ? winningLine(game.partner, teacherMarks, game.size) : [];
  const winner = !completed(game) ? null : line.length ? teacherLine.length ? 'both' : 'student' : teacherLine.length ? 'tutor' : null;
  return { marks, teacherMarks, line, teacherLine, winner };
}

// A client sees only its own card, marks and the current audio cue. No
// upcoming calls, tutor controls, other card or written answer.
export function bingoView(game, tutor = false) {
  const { size, card, partner, step, turn, round, hint } = game;
  const { marks, teacherMarks, line, teacherLine, winner } = results(game);
  const own = tutor && partner;
  const id = voice(target(game));
  return {
    kind: 'bingo', round, turn, size, step, winner, two: Boolean(partner),
    card: own || card, marks: own ? teacherMarks : marks, line: own ? teacherLine : line,
    hit: own ? game.tutorHit : game.hit, miss: own ? game.tutorMiss : game.miss,
    pending: own ? null : game.pending, ready: completed(game),
    cue: popSounds[id], hint: hint ? id : null,
  };
}

export function cleanBingoAct(act, game) {
  if (!game || act?.a !== 'mark' || act.round !== game.round || act.turn !== game.turn ||
      !Number.isInteger(act.cell) || act.cell < 0 || act.cell >= game.card.length) return null;
  return { a: 'mark', round: game.round, turn: game.turn, cell: act.cell };
}

export function applyBingo(game, action) {
  if (!game || !action) return game;
  const { step, card, partner, order, hit, pending } = game;
  const advance = { ...game, ...fresh, turn: game.turn + 1 };
  if (action.a === 'undo') {
    if (hit || game.tutorHit || pending !== null) return advance;
    // Next needs the sound found (by both players in a two-card game), so undoing it returns
    // to that moment: the previous square stays marked, and a second undo clears it.
    return step > 0 ? { ...advance, step: step - 1, hit: true, tutorHit: Boolean(partner) } : game;
  }
  if (results(game).winner) return game;
  const sound = target(game);
  switch (action.a) {
    case 'mark': {
      if (hit || pending !== null || !cleanBingoAct(action, game)) return game;
      const tile = card[action.cell];
      if (order.indexOf(tile) < step) return game;
      if (game.manual) return { ...game, pending: action.cell, miss: null };
      return tile === sound ? { ...game, hit: true, miss: null } : { ...game, miss: action.cell };
    }
    case 'tutorMark': {
      const tile = partner?.[action.cell];
      if (!tile || game.tutorHit || order.indexOf(tile) < step) return game;
      return tile === sound ? { ...game, tutorHit: true, tutorMiss: null } : { ...game, tutorMiss: action.cell };
    }
    case 'confirm':
      if (pending === null) return game;
      return { ...game, hit: card[pending] === sound, miss: card[pending] === sound ? null : pending, pending: null };
    case 'show':
      return { ...game, hit: true, pending: null, miss: null };
    case 'hint':
      return { ...game, hint: !game.hint };
    case 'skip':
      if (hit || game.tutorHit || step + 1 >= card.length) return game;
      return { ...advance, order: [...order.slice(0, step), ...order.slice(step + 1), sound] };
    case 'next':
      return completed(game) && step + 1 < card.length ? { ...advance, step: step + 1 } : game;
    default:
      return game;
  }
}

export function cleanBingo(value) {
  if (value?.kind !== 'bingo' || !validSettings(value) || !validPool(value.card) ||
      value.card.length !== value.size ** 2 || !value.card.every(t => poolFor(value).includes(t))) return null;
  const { size, deck, manual, card, partner, order, step, turn, round, hit, tutorHit, pending, hint, miss, tutorMiss } = value;
  const permutation = arr => Array.isArray(arr) && arr.length === card.length &&
    new Set(arr).size === card.length && arr.every(t => card.includes(t));
  if (!permutation(order) || (partner !== null && !permutation(partner)) ||
      !Number.isInteger(step) || step < 0 || step >= card.length || !Number.isSafeInteger(turn) || turn < step ||
      typeof round !== 'string' || !/^[a-f0-9-]{36}$/.test(round) ||
      ![manual, hit, tutorHit, hint].every(b => typeof b === 'boolean') || (!partner && tutorHit)) return null;
  const cell = x => x === null || (Number.isInteger(x) && x >= 0 && x < card.length);
  if (![pending, miss, tutorMiss].every(cell) || (pending !== null && (!manual || hit))) return null;
  return { kind: 'bingo', size, deck, custom: deck === 'custom' ? value.custom : [], manual, card, partner,
    order, step, turn, round, hit, tutorHit, pending, hint, miss, tutorMiss };
}
