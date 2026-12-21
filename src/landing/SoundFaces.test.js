import { describe, expect, it } from 'vitest';
import { WORD } from './SoundFaces.jsx';
import { phonemeArticulationById } from '../data/phonemeArticulation.js';
import { popSounds } from '../../shared/popSounds.js';
import { tileKind } from '../../shared/tiles.js';

describe('home page tap-a-sound word', () => {
  it('spells ship as three sounds, with sh as one tile', () => {
    expect(WORD.map((tile) => tile.text)).toEqual(['sh', 'i', 'p']);
  });

  it('gives every tile a mouth card, a recorded sound and the whiteboard tile colour', () => {
    for (const tile of WORD) {
      expect(phonemeArticulationById(tile.id), tile.id).toBeTruthy();
      expect(popSounds[tile.id], tile.id).toBeTruthy();
      expect(tile.kind).toBe(tileKind(tile.text));
    }
  });
});
