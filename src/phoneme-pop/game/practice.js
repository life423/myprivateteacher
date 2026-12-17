import { soundId } from '../../../shared/soundIds.js';
import { popWords } from '../../../shared/popWords.js';
import { popSounds } from '../../../shared/popSounds.js';
import { makeTiles, pickNextWord, randomItem, shuffleTiles } from './logic.js';

export const defaults = { focus: '', listen: false, extras: false, adaptive: true, mouth: false };
export const emptyReport = () => ({ solved: 0, first: 0, helped: 0, retries: 0, sounds: {} });
export const targetIds = word => word.phonemes.map(sound => soundId(sound, word.word));

export function practiceLists(lists, level, options) {
  if (!options?.focus && !options?.listen) return lists;
  const eligible = w => (!options.listen || popWords[w.word]) && (!options.focus || targetIds(w).includes(options.focus));
  if (options.focus) return { [level]: Object.values(lists).flat().filter(eligible) };
  return Object.fromEntries(Object.entries(lists).map(([l, words]) => [l, words.filter(eligible)]).filter(([, words]) => words.length));
}

export function nextPractice(state, lists, rng = Math.random) {
  const { level, word, solved, options, report } = state;
  const pool = practiceLists(lists, level, options);
  if (!pool[level]?.length) return null;
  const next = pickNextWord({ level, solved, currentWord: word }, rng, pool);
  const fresh = pool[next.level].filter(w => !next.solved.has(w.word) && w.word !== word.word);
  if (options?.adaptive && fresh.length) {
    const need = w => Math.max(...targetIds(w).map(id => report?.sounds[id]?.need || 0));
    const highest = Math.max(...fresh.map(need));
    if (highest) next.word = randomItem(fresh.filter(w => need(w) === highest), rng);
  }
  return next;
}

// One attempt per distinct submission. A correction after help doesn't erase
// a practice target. An independent first-try success reduces its priority.
export function recordCheck(state, correct) {
  const report = state.report || emptyReport();
  const sounds = { ...report.sounds };
  const first = !state.assisted && !state.retried;
  const seen = new Set();
  for (const [i, id] of targetIds(state.word).entries()) {
    if (seen.has(id) || (!correct && state.selected[i]?.sound === state.word.phonemes[i])) continue;
    seen.add(id);
    const old = sounds[id] || { misses: 0, need: 0 };
    sounds[id] = {
      misses: old.misses + Number(!correct),
      need: correct ? Math.max(0, old.need - Number(first)) : Math.min(3, old.need + 1),
    };
  }
  return {
    solved: report.solved + Number(correct), retries: report.retries + Number(!correct),
    first: report.first + Number(correct && first), helped: report.helped + Number(correct && state.assisted === true), sounds,
  };
}

export function roundTiles(word, previous, extras, rng = Math.random) {
  const tiles = shuffleTiles(makeTiles(word), rng, { previous, word: word.word });
  if (!tiles) return null;
  const ordered = tiles.map(t => ({ ...t, voice: soundId(t.sound, word.word) }));
  if (extras) {
    const used = new Set(targetIds(word));
    const pool = ['m','s','t','n','p','b','d','f','r','sh','ch','ă','ĕ','ĭ','ŏ','ŭ']
      .filter(sound => !used.has(soundId(sound)) && popSounds[soundId(sound)]);
    if (pool.length) {
      const sound = randomItem(pool, rng);
      ordered.splice(Math.floor(rng() * (ordered.length + 1)), 0, { sound, voice: soundId(sound) });
    }
  }
  // Only the teacher needs the source positions. Tile IDs follow the shuffled tray.
  return { previous: tiles, tiles: ordered.map(({sound, voice}, i) => ({ sound, voice, id: 'tile-' + i })) };
}

export function demonstrate(state) {
  const chosen = [];
  for (const [i, sound] of state.word.phonemes.entries()) {
    if (state.selected[i]?.sound === sound) chosen.push(state.selected[i]);
    else {
      const tile = state.tiles.find(t => t.sound === sound && !chosen.some(x => x.id === t.id));
      if (tile) chosen.push(tile);
      break;
    }
  }
  return chosen;
}
