import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { WORD_BANK } from '../../../server/words/wordBank.js';
import { gameForStudent, cleanStudentAct } from '../../../server/realtime/games.js';
import { popWords } from '../../../shared/popWords.js';
import { popSounds } from '../../../shared/popSounds.js';
import { phonemeArticulationById } from '../../data/phonemeArticulation.js';
import { checkAnswer } from './logic.js';
import { defaults, demonstrate, emptyReport, nextPractice, practiceLists, recordCheck, roundTiles, targetIds } from './practice.js';
import { reducer } from './useGameState.js';

const find = word => WORD_BANK.find(w => w.word === word);
const lists = Object.groupBy(WORD_BANK, w => w.level);
const tilesFor = word => find(word).phonemes.map(sound => ({ sound }));

describe('Phoneme Pop practice', () => {
  it('has a distinct, nonempty clip for each sound, plus whole words and picture cues', () => {
    const ids = new Set(WORD_BANK.flatMap(targetIds));
    for (const id of ids) {
      expect(phonemeArticulationById(id)?.photoKey, id).toBeTruthy();
      expect(popSounds[id], id).toBeTruthy();
    }
    expect(new Set([...ids].map(id => popSounds[id])).size).toBe(ids.size);
    for (const {word} of WORD_BANK) expect(popWords[word], word).toBeTruthy();
    for (const hash of Object.values({...popWords, ...popSounds})) {
      const bytes = readFileSync(new URL(`../../../public/ladder-cues/${hash}.flac`, import.meta.url));
      expect(bytes.length).toBeGreaterThan(500);
      expect(createHash('sha256').update(bytes).digest('hex').slice(0,16)).toBe(hash);
    }
  });

  it('finds focus words across levels, separating th in this and think', () => {
    const focus = id => practiceLists(lists, 1, { focus: id, listen: true })[1].map(w => w.word);
    expect(focus('sh')).toEqual(expect.arrayContaining(['ship','fish','sheep','shark']));
    expect(focus('th-voiced')).toEqual(['this','that','then']);
    expect(focus('th-unvoiced')).toContain('think');
    expect(focus('th-unvoiced')).not.toContain('this');
    expect(focus('k')).toContain('duck');
  });

  it('adds exactly one distinct distractor without undoing the shuffle or changing scoring', () => {
    for (const word of WORD_BANK) {
      const {tiles} = roundTiles(word, [], true, () => 0);
      const needed = tiles.filter(t => word.phonemes.includes(t.sound));
      expect(tiles.length).toBe(word.phonemes.length + 1);
      expect(needed.length).toBe(word.phonemes.length);
      expect(checkAnswer(needed, word)).toBe('wrong-order');
      const state = { word, tiles, selected: [] };
      for (const _ of word.phonemes) state.selected = demonstrate(state);
      expect(new Set(state.selected.map(t => t.id)).size).toBe(word.phonemes.length);
      expect(checkAnswer(state.selected, word)).toBe('correct');
    }
  });

  it('counts missed positions once per check, favors them, then eases off on independent success', () => {
    const word = find('cat');
    const state = { word, level: 1, solved: new Set(), phase: 'tiles', options: defaults, report: emptyReport(), selected: tilesFor('hat') };
    const miss = { type:'miss', reason:'wrong-order' };
    const retry = reducer(state, miss);
    expect(reducer(retry, miss)).toBe(retry);
    expect(retry.report.sounds).toEqual({ k: { misses: 1, need: 1 } });
    const pool = { 1: [word, find('dog'), find('cup')] };
    expect(nextPractice(retry, pool, () => 0).word.word).toBe('cup');
    expect(nextPractice({ ...retry, options: { adaptive: false } }, pool, () => 0).word.word).toBe('dog');
    const correction = recordCheck({ ...retry, selected: tilesFor('cat') }, true);
    expect(correction).toMatchObject({ solved:1, first:0, retries:1, sounds:{ k:{need:1} } });
    const recovered = recordCheck({ ...state, word: find('cup'), report: correction }, true);
    expect(recovered).toMatchObject({ first:1, sounds:{ k:{need:0} } });
    expect(recordCheck({ ...state, assisted:true }, true)).toMatchObject({ first:0, helped:1 });
  });

  it('keeps listen-only spelling, source order, and teaching results off the student connection', () => {
    const word = find('church');
    const game = { kind:'phoneme', phase:'tiles', options:{ listen:true, focus:'ch' }, report:emptyReport(),
      word, solved:['cat'], tiles:roundTiles(word, [], true).tiles };
    const view = gameForStudent(game);
    expect(view).not.toHaveProperty('report');
    expect(view.word).toEqual({});
    expect(JSON.stringify(view)).not.toContain('church');
    expect(view.tiles.every(tile => !('index' in tile))).toBe(true);
    expect(gameForStudent({...game, phase:'celebrating'}).word).toEqual(word);
    expect(cleanStudentAct(game, {type:'showNext'})).toBeNull();
    expect(cleanStudentAct(game, {type:'chooseLevel',level:2})).toBeNull();
  });
});
