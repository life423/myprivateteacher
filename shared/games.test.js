import { describe, expect, it } from 'vitest';
import { gameKind } from './games.js';
import { cleanStudentAct } from '../server/realtime/games.js';
import { newRound } from './bridge.js';
import { newLadder } from './ladder.js';

describe('games by kind', () => {
  it('tells the games apart; the bridge has no kind', () => {
    expect(gameKind(newRound({}))).toBe('bridge');
    expect(gameKind({ kind: 'phoneme' })).toBe('phoneme');
    expect(gameKind(newLadder('cat'))).toBe('ladder');
    expect(gameKind(null)).toBe(null);
    expect(gameKind({ kind: 'chess' })).toBe(null);
  });

  it('checks a student action with the rules of the game that is on', () => {
    const ladder = newLadder('cat');
    expect(cleanStudentAct(ladder, { a: 'put', box: 0, tile: 'c' })).toEqual({ a: 'put', box: 0, tile: 'c' });
    expect(cleanStudentAct(ladder, { a: 'place', slot: 1, letter: 'B' })).toBe(null);
    expect(cleanStudentAct(newRound({}), { a: 'place', slot: 1, letter: 'B' })).toEqual({ a: 'place', slot: 1, letter: 'B' });
    expect(cleanStudentAct({ kind: 'phoneme' }, { type: 'check' })).toEqual({ type: 'check' });
    expect(cleanStudentAct({ kind: 'chess' }, { a: 'check' })).toBe(null);
  });
});
