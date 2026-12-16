import { describe, expect, it } from 'vitest';
import {
  catalogCollections, cleanPictureLibraryView, collectionLabel, emptyPictureLibraryView,
  filterLibraryCards, keepPictureLibraryOpen, libraryFaceCrop, loadPictureLibraryView,
  savePictureLibraryView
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
    const view = { query: 'short u', collection: 'Mouth Pictures', scrollTop: 1538, keepOpen: true, filtersOpen };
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
