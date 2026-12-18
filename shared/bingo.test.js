import { describe, expect, it } from 'vitest';
import { applyBingo, bingoView, cleanBingo, conflict, DECKS, defaultBingo, label, newBingo, SPELLINGS, target, validSettings, voice, winningLine } from './bingo.js';
import { cleanGame, cleanStudentAct, gameForStudent } from '../server/realtime/games.js';
import { BINGO_VERSION } from './games.js';
import { popSounds } from './popSounds.js';
import { phonemeArticulationById } from '../src/data/phonemeArticulation.js';

const tap = (game, tile = target(game)) => ({ a: 'mark', cell: game.card.indexOf(tile), turn: game.turn, round: game.round });
const action = (game, a) => applyBingo(game, { a });

describe('Sound Bingo', () => {
  it('has a clip and picture for every spelling and never offers two matches', () => {
    for (const tile of SPELLINGS) {
      expect(popSounds[voice(tile)], tile).toBeTruthy();
      expect(phonemeArticulationById(voice(tile))?.photoKey, tile).toBeTruthy();
    }
    for (const [a,b] of [['c','ck'],['k','c'],['th','th+'],['ch','tch'],['ir','ur'],['f','ph'],['ē','ee']]) {
      expect(conflict([a], b)).toBe(a);
      expect(validSettings({ size:3, deck:'custom', custom:['m','n','s','v','p','d','b',a,b] })).toBe(false);
    }
    expect(validSettings({ size: 5, deck: 'teams' })).toBe(false);
  });

  it.each([3,4,5])('identifies complete lines on a %i-wide card and rejects partial lines', size => {
    const card = Array.from({length:size ** 2}, (_,i) => i);
    const indices = Array.from({length:size}, (_,i) => i);
    for (const line of [indices.map(i=>size+i), indices.map(i=>i*size+1), indices.map(i=>i*(size+1)), indices.map(i=>(i+1)*(size-1))]) {
      expect(winningLine(card,line,size)).toEqual(line);
      expect(winningLine(card,line.slice(1),size)).toEqual([]);
    }
  });

  it('every preset can finish, even with a constant random source and two cards', () => {
    for (const { id:deck, pool } of DECKS) for (const size of [3,4,5]) for (const two of [false,true]) {
      if (pool.length < size ** 2) continue;
      let g = newBingo({ size, deck, two }, () => 0.999);
      expect(new Set(g.card.map(voice)).size).toBe(size ** 2);
      expect(new Set(g.card.map(label)).size).toBe(size ** 2);
      if (two) expect(g.partner).not.toEqual(g.card);
      for (let n = 0; n < size ** 2 && !bingoView(g).winner; n++) {
        const before = g;
        g = applyBingo(g,tap(g));
        if (two) {
          expect(action(g,'next')).toBe(g);
          g = applyBingo(g,{ a:'tutorMark', cell:g.partner.indexOf(target(g)) });
        }
        expect(cleanGame(JSON.parse(JSON.stringify(g)))).toEqual(g);
        if (!bingoView(g).winner) {
          g = action(g,'next');
          expect(applyBingo(g,tap(before))).toBe(g);
        }
      }
      expect(bingoView(g).winner).toBeTruthy();
      expect(action(g,'next')).toBe(g);
    }
  });

  it('keeps the full plan private and ignores a forged or stale student action', () => {
    const g = newBingo({ ...defaultBingo, two:true });
    expect(gameForStudent(g,{})).toBeNull();
    const view = gameForStudent(g,{ bingoVersion:BINGO_VERSION });
    expect(view.card).toEqual(g.card);
    for (const key of ['order','partner','manual','custom','target']) expect(view).not.toHaveProperty(key);
    expect(view.hint).toBeNull();
    expect(view.cue).toBe(popSounds[voice(target(g))]);
    expect(cleanStudentAct(g,tap(g))).toEqual(tap(g));
    for (const bad of [{a:'next'}, {a:'confirm'}, {a:'tutorMark'}, {a:'show'}, {cell:9}, {cell:-1}, {cell:1.2}, {round:'old'}, {turn:3}])
      expect(cleanStudentAct(g,{...tap(g),...bad})).toBeNull();
    expect(cleanBingo({...g, order: g.card.map(()=>g.card[0])})).toBeNull();
    expect(cleanBingo({...g, step: 99})).toBeNull();
    expect(cleanBingo({...g, partner: []})).toBeNull();
  });

  it('keeps the same sound after a miss, handles manual checks and puts skips back in the queue', () => {
    let g = newBingo({ ...defaultBingo, manual:true });
    const first = target(g);
    const wrong = tap(g,g.order[1]);
    g = applyBingo(g,wrong);
    expect(g.pending).toBe(wrong.cell);
    expect(applyBingo(g,tap(g))).toBe(g);
    g = action(g,'confirm');
    expect(g.miss).toBe(wrong.cell);
    expect(target(g)).toBe(first);
    expect(bingoView(g).marks).toEqual([]);
    g = action(applyBingo(g,tap(g)),'confirm');
    expect(bingoView(g).marks).toEqual([first]);
    expect(action(g,'undo').hit).toBe(false);
    expect(target(action(action(g,'next'),'undo'))).toBe(first);
    g = action(action(g,'undo'),'skip');
    expect(g.order.at(-1)).toBe(first);
    expect(bingoView(action(g,'hint')).hint).toBe(voice(target(g)));
    expect(bingoView(action(g,'show')).marks).toEqual([target(g)]);
  });

  it('undoing Next keeps the square that was just found', () => {
    let g = action(newBingo(defaultBingo),'show');
    const found = target(g);
    const back = action(action(g,'next'),'undo');
    expect(target(back)).toBe(found);
    expect(bingoView(back).marks).toEqual([found]);
    expect(bingoView(action(back,'undo')).marks).toEqual([]);
    expect(action(newBingo(defaultBingo),'undo').step).toBe(0);
    const two = { ...newBingo({ ...defaultBingo, two:true }), hit:true, tutorHit:true };
    const twoBack = action(action(two,'next'),'undo');
    expect(twoBack).toMatchObject({ step:0, hit:true, tutorHit:true });
    expect(action(two,'next').step).toBe(1);
  });
});
