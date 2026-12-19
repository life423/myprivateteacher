import { describe, expect, it } from 'vitest';
import {
  catalogCollections, cleanPictureLibraryView, collectionLabel, emptyPictureLibraryView,
  filterLibraryCards, keepPictureLibraryOpen, libraryFaceCrop, loadPictureLibraryView,
  savePictureLibraryView, articulationParts, placeAsCrops, placeAsAction, cleanLessonShelf, loadLessonShelf, saveLessonShelf, toggleLessonShelf,
  pictureKindOf, loadPictureKind, savePictureKind, wordSetLabel
} from './libraryCatalog.js';

const cards = [
  { id: 'p', collection: 'Phoneme Articulation', title: 'P sound', sounds: ['p'], keyword: 'pig', ipa: 'p', category: 'consonant', note: 'Close your lips, then release air.' },
  { id: 'f', collection: 'Phoneme Articulation', title: 'F sound', sounds: ['f'], keyword: 'fan', ipa: 'f', note: 'Upper teeth touch the lower lip.' },
  { id: 'sh', collection: 'Phoneme Articulation', title: 'SH sound', sounds: ['sh'], keyword: 'ship', ipa: 'ʃ' },
  { id: 'long-e', collection: 'Phoneme Articulation', title: 'Long ē', sounds: ['ē'], keyword: 'feet', ipa: 'i' },
  { id: 'short-e', collection: 'Phoneme Articulation', title: 'Short ĕ', sounds: ['ĕ'], keyword: 'bed', ipa: 'ɛ' },
  { id: 'family', collection: 'Mouth Pictures', title: 'Lip Popper', sounds: ['p', 'b', 'm'], note: 'Lips close. Pop or hum.' },
  { id: 'old', title: 'Old worksheet', collection: 'Worksheets' },
];

describe('picture library catalog', () => {
  it('keeps phoneme and legacy family collections distinct with familiar display names', () => {
    expect(catalogCollections(cards)).toEqual(['Phoneme Articulation', 'Mouth Pictures', 'Worksheets']);
    expect(collectionLabel('Mouth Pictures')).toBe('Articulation cards');
    expect(collectionLabel('Phoneme Articulation')).toBe('Phoneme Articulation');
  });

  it('keeps the sound picture sets in teaching order, after the other collections', () => {
    const sets = [
      { id: 'sound-ship', collection: 'Sound pictures: digraphs', kind: 'sound-picture', order: 200 },
      { id: 'sound-apple', collection: 'Sound pictures: letter keywords', kind: 'sound-picture', order: 0 },
      { id: 'sound-car', collection: 'Sound pictures: r-controlled vowels', kind: 'sound-picture', order: 600 },
    ];
    expect(catalogCollections([...sets, ...cards])).toEqual(['Phoneme Articulation', 'Mouth Pictures', 'Worksheets',
      'Sound pictures: letter keywords', 'Sound pictures: digraphs', 'Sound pictures: r-controlled vowels']);
  });

  it('finds a phoneme without matching incidental letters in unrelated instructions', () => {
    expect(filterLibraryCards(cards, { query: '/P/' }).map((c) => c.id)).toEqual(['p', 'family']);
    expect(filterLibraryCards(cards, { query: 'ʃ' }).map((c) => c.id)).toEqual(['sh']);
    expect(filterLibraryCards(cards, { query: 'sh' }).map((c) => c.id)).toEqual(['sh']);
  });

  it('searches keywords, titles, instructions and optional category metadata', () => {
    expect(filterLibraryCards(cards, { query: 'SHIP' }).map((c) => c.id)).toEqual(['sh']);
    expect(filterLibraryCards(cards, { query: 'upper teeth' }).map((c) => c.id)).toEqual(['f']);
    expect(filterLibraryCards(cards, { query: 'Lip Popper' }).map((c) => c.id)).toEqual(['family']);
    expect(filterLibraryCards(cards, { query: 'consonant' }).map((c) => c.id)).toEqual(['p']);
  });

  it('preserves vowel diacritics so long and short vowels remain distinguishable', () => {
    expect(filterLibraryCards(cards, { query: 'ē' }).map((c) => c.id)).toEqual(['long-e']);
    expect(filterLibraryCards(cards, { query: 'ĕ' }).map((c) => c.id)).toEqual(['short-e']);
  });

  it('applies collection and sound filters together without modifying the source list', () => {
    expect(filterLibraryCards(cards, { collection: 'Phoneme Articulation', query: 'p' }).map((c) => c.id)).toEqual(['p']);
    expect(filterLibraryCards(cards, { collection: 'Mouth Pictures', query: 'p' }).map((c) => c.id)).toEqual(['family']);
    expect(cards).toHaveLength(7);
  });

  it('handles old records without sounds or optional teaching metadata', () => {
    expect(filterLibraryCards(cards, { query: 'worksheet' }).map((c) => c.id)).toEqual(['old']);
    expect(filterLibraryCards(cards)).toEqual(cards);
    expect(filterLibraryCards(cards, { query: 'not-in-the-catalog' })).toEqual([]);
  });
});

const storage = () => {
  const values = new Map();
  return { getItem: (key) => values.get(key), setItem: (key, value) => values.set(key, value) };
};

describe('picture library view memory', () => {
  it.each([false, true])('preserves search, collection, scroll, touch preference and disclosure state (%s) across reopening', (filtersOpen) => {
    const target = storage();
    const view = { query: 'short u', collection: 'Mouth Pictures', scrollTop: 1538, keepOpen: true, filtersOpen, placeAs: 'both' };
    savePictureLibraryView(view, target);
    expect(loadPictureLibraryView(target)).toEqual(view);
  });

  it('keeps old saved views collapsed and accepts only a boolean disclosure flag', () => {
    expect(cleanPictureLibraryView({ query: 'vowel' }).filtersOpen).toBe(false);
    expect(cleanPictureLibraryView({ filtersOpen: 'true' }).filtersOpen).toBe(false);
    expect(cleanPictureLibraryView({ filtersOpen: true }).filtersOpen).toBe(true);
  });

  it('recovers from malformed, unavailable or untrusted browser storage', () => {
    expect(loadPictureLibraryView({ getItem: () => '{oops' })).toEqual(emptyPictureLibraryView());
    expect(loadPictureLibraryView({ getItem: () => { throw new Error('blocked'); } })).toEqual(emptyPictureLibraryView());
    expect(() => savePictureLibraryView({}, { setItem: () => { throw new Error('blocked'); } })).not.toThrow();
    expect(cleanPictureLibraryView({ query: 3, collection: false, scrollTop: Infinity, keepOpen: 'false' })).toEqual(emptyPictureLibraryView());
    expect(cleanPictureLibraryView({ scrollTop: -8 }).scrollTop).toBe(0);
  });
});

describe('face-first library actions', () => {
  const picture = { w: 1200, h: 1200, regions: [{ id: 'mouth', label: 'Mouth', x: 48, y: 300, w: 744, h: 852, r: 36 }] };
  it('uses the exact curated mouth crop without turning the complete card into a session-only preview', () => {
    expect(libraryFaceCrop(picture)).toEqual({ x: 48, y: 300, w: 744, h: 852, r: 36 });
    expect(libraryFaceCrop({ w: 1200, h: 1200 })).toBeNull();
    expect(libraryFaceCrop({ ...picture, regions: [{ ...picture.regions[0], x: 1300 }] })).toBeNull();
  });
  it('keeps the library open for either platform modifier or the visible touch preference', () => {
    expect(keepPictureLibraryOpen({ ctrlKey: true })).toBe(true);
    expect(keepPictureLibraryOpen({ metaKey: true })).toBe(true);
    expect(keepPictureLibraryOpen({}, true)).toBe(true);
    expect(keepPictureLibraryOpen({})).toBe(false);
  });
});

describe('placing parts of an articulation card', () => {
  const mouth = { id: 'mouth', x: 48, y: 300, w: 744, h: 852, r: 36 };
  const card = { id: 'p', w: 1200, h: 1200, regions: [mouth] };
  it('finds the diagram from the shared card layout, at any image size', () => {
    expect(articulationParts(card)).toEqual({ mouth: { x: 48, y: 300, w: 744, h: 852, r: 36 }, diagram: { x: 852, y: 555, w: 306, h: 306, r: 29 } });
    const half = { w: 600, h: 600, regions: [{ id: 'mouth', x: 24, y: 150, w: 372, h: 426, r: 18 }] };
    expect(articulationParts(half).diagram).toEqual({ x: 426, y: 278, w: 153, h: 153, r: 15 });
  });
  it('places the mouth, the diagram, both, or the whole card', () => {
    expect(placeAsCrops(card, 'mouth')).toEqual([articulationParts(card).mouth]);
    expect(placeAsCrops(card, 'diagram')).toEqual([articulationParts(card).diagram]);
    expect(placeAsCrops(card, 'both')).toEqual([articulationParts(card).mouth, articulationParts(card).diagram]);
    expect(placeAsCrops(card, 'card')).toEqual([{ x: 0, y: 0, w: 1200, h: 1200, r: 0 }]);
    expect(placeAsAction('both', card)).toBe('Add face + diagram');
  });
  it('keeps the face for other cards that have one, and the whole picture otherwise', () => {
    const other = { w: 240, h: 240, regions: [{ id: 'mouth', x: 12, y: 48, w: 132, h: 152 }] };
    expect(articulationParts(other)).toBe(null);
    expect(placeAsCrops(other, 'diagram')).toEqual([{ x: 12, y: 48, w: 132, h: 152, r: 0 }]);
    expect(placeAsAction('diagram', other)).toBe('Add face');
    expect(placeAsCrops({ w: 100, h: 80, regions: [] }, 'both')).toEqual([{ x: 0, y: 0, w: 100, h: 80, r: 0 }]);
  });
});

describe('This lesson', () => {
  it('keeps starred cards in the order they were starred, without repeats or junk', () => {
    expect(cleanLessonShelf(['p', 'p', 3, '', 'sh'])).toEqual(['p', 'sh']);
    expect(cleanLessonShelf('p')).toEqual([]);
    expect(toggleLessonShelf(['p'], 'sh')).toEqual(['p', 'sh']);
    expect(toggleLessonShelf(['p', 'sh'], 'p')).toEqual(['sh']);
    expect(cleanLessonShelf(Array.from({ length: 50 }, (_, i) => `c${i}`))).toHaveLength(40);
  });
  it('remembers the starred cards on this device', () => {
    const data = new Map();
    const storage = { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => data.set(k, v) };
    expect(loadLessonShelf(storage)).toEqual([]);
    saveLessonShelf(['p', 'sh'], storage);
    expect(loadLessonShelf(storage)).toEqual(['p', 'sh']);
    expect(loadLessonShelf({ getItem: () => '{bad' })).toEqual([]);
  });
});

describe('picture kind switch', () => {
  const memory = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)) }; };
  it('splits mouth cards from word pictures', () => {
    expect(pictureKindOf({ id: 'family', collection: 'Mouth Pictures' })).toBe('mouth');
    expect(pictureKindOf({ id: 'sound-fish', kind: 'sound-picture' })).toBe('words');
    expect(pictureKindOf({ id: 'mine', collection: 'My uploads' })).toBe('mouth');
  });
  it('remembers the last kind, and starts on mouth cards', () => {
    const store = memory();
    expect(loadPictureKind(store)).toBe('mouth');
    savePictureKind('words', store);
    expect(loadPictureKind(store)).toBe('words');
    savePictureKind('nonsense', store);
    expect(loadPictureKind(store)).toBe('mouth');
    expect(loadPictureKind({ getItem: () => { throw new Error('blocked'); } })).toBe('mouth');
  });
  it('labels each word set without the shared prefix', () => {
    expect(wordSetLabel('Sound pictures: short vowel words')).toBe('Short vowel words');
    expect(wordSetLabel('Sound pictures: r-controlled vowels')).toBe('R-controlled vowels');
  });
});
