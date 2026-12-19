import { describe, expect, it, vi } from 'vitest';
import { placeLibraryCard } from './placeLibraryCard.js';

const card = { id: 'phoneme-sh', title: 'SH sound', w: 1200, h: 1200, regions: [{ id: 'mouth', x: 48, y: 300, w: 744, h: 852, r: 36 }] };
const stage = { current: { centre: () => ({ x: 800, y: 500 }), bounds: () => ({ left: 0, top: 0, right: 1600, bottom: 1000 }), placementStatus: () => ({}), reportPlacement: vi.fn(), selectPiece: vi.fn() } };

describe('placing a library card from the dock', () => {
  it('adds the card to the lesson once, then places it', async () => {
    const addFromLibrary = vi.fn(async () => ({ id: 'pic-1', w: 1200, h: 1200 }));
    let n = 0; const place = vi.fn(() => `piece-${++n}`);
    const result = await placeLibraryCard({ card, placeAs: 'mouth', pictures: [], addFromLibrary, place, stageApi: stage });
    expect(addFromLibrary).toHaveBeenCalledWith(card);
    expect(result.placed).toEqual(['piece-1']);
    expect(stage.current.selectPiece).toHaveBeenCalledWith('piece-1');
  });
  it('reuses a card already in the lesson and places both parts as two pieces', async () => {
    const addFromLibrary = vi.fn();
    let n = 0; const place = vi.fn(() => `piece-${++n}`);
    const result = await placeLibraryCard({ card, placeAs: 'both', pictures: [{ id: 'pic-1', library: card.id, w: 1200, h: 1200 }], addFromLibrary, place, stageApi: stage });
    expect(addFromLibrary).not.toHaveBeenCalled();
    expect(result.placed).toHaveLength(2);
  });
  it('says why when the card cannot be added', async () => {
    const result = await placeLibraryCard({ card, pictures: [], addFromLibrary: async () => ({ error: 'Reconnect first.' }), place: vi.fn(), stageApi: stage });
    expect(result.error).toBe('Reconnect first.');
  });
});
