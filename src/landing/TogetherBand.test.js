import { describe, expect, it } from 'vitest';
import { ANSWER, checkWord, mayaMove, placeTile, removeTile } from './TogetherBand.jsx';
import { ladderCues } from '../../shared/ladderCues.js';
import { popSounds } from '../../shared/popSounds.js';

describe('two screens, one lesson', () => {
  it('drops a tile into the first empty box, or the box it was dragged onto', () => {
    expect(placeTile([null, null, null], 'ch')).toEqual(['ch', null, null]);
    expect(placeTile(['ch', null, null], 'p', 2)).toEqual(['ch', null, 'p']);
  });
  it('moves a tile that is already on the board, and sends the old occupant back', () => {
    expect(placeTile(['ch', null, null], 'ch', 1)).toEqual([null, 'ch', null]);
    expect(placeTile(['ch', 'o', null], 'p', 0)).toEqual(['p', 'o', null]);
  });
  it('ignores a drop when every box is full and no box is named', () => {
    const full = ['ch', 'o', 'p'];
    expect(placeTile(full, 'ch', -1)).toBe(full);
  });
  it('sends a tile back to the tray', () => {
    expect(removeTile(['ch', 'o', null], 0)).toEqual([null, 'o', null]);
  });
  it('accepts chop as three sounds, ch o p, and nothing else', () => {
    expect(checkWord([null, 'o', null])).toBe('building');
    expect(checkWord(ANSWER)).toBe('built');
    expect(checkWord(['p', 'o', 'ch'])).toBe('wrong');
  });
  it('has Maya place the next sound the word needs, in its own box when free', () => {
    expect(mayaMove(['ch', null, null])).toEqual({ id: 'o', target: 1 });
    expect(mayaMove([null, null, 'p'])).toEqual({ id: 'ch', target: 0 });
    expect(mayaMove(['o', null, null])).toEqual({ id: 'ch', target: 1 });
    expect(mayaMove(ANSWER)).toBeNull();
  });
  it('has a recorded clip for every sound and for the word', () => {
    for (const id of [popSounds.ch, popSounds['short-o'], popSounds.p, ladderCues.chop]) expect(id).toMatch(/^[0-9a-f]{16}$/);
  });
});
