import { describe, expect, it } from 'vitest';
import { findInDock, tilesFor } from './dockFinder.js';

describe('the dock search', () => {
  it('turns a word into tiles, keeping letter teams together', () => {
    expect(tilesFor('ship')).toEqual(['sh', 'i', 'p']);
    expect(tilesFor('night')).toEqual(['n', 'igh', 't']);
    expect(tilesFor('sh i p')).toEqual(['sh', 'i', 'p']);
    expect(tilesFor('sh')).toEqual(['sh']);
    expect(tilesFor('lip popper!')).toEqual([]);
  });
  it('finds a sound with its mouth card, pictures, worksheets and games together', () => {
    const library = [
      { id: 'phoneme-sh', title: 'SH sound', ipa: 'ʃ', collection: 'Phoneme Articulation Reference', kind: 'phoneme' },
      { id: 'shell', title: 'Shell', collection: 'Animals' },
    ];
    const pictures = [{ id: 'w1', title: 'Digraph sh practice', material: 'worksheet' }, { id: 'u1', title: 'ship photo' }];
    const games = [{ id: 'bingo', name: 'Sound Bingo', skill: 'Listening' }];
    const found = findInDock('sh', { library, pictures, games });
    expect(found.tiles).toEqual(['sh']);
    expect(found.sounds[0].sound.id).toBe('sh');
    expect(found.sounds[0].cards.map((card) => card.id)).toEqual(['phoneme-sh']);
    expect(found.pictures.map((item) => item.card?.id || item.picture?.id)).toEqual(['shell', 'u1']);
    expect(found.sheets.map((sheet) => sheet.id)).toEqual(['w1']);
    expect(findInDock('bingo', { games }).games.map((game) => game.id)).toEqual(['bingo']);
    expect(findInDock('', {})).toBeNull();
  });
});
