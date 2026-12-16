import { cleanCrop } from '../../../shared/pieces.js';

// Keep search independent of optional metadata so legacy mouth-family cards still work.
const normalized = (value) => String(value ?? '').normalize('NFKC').toLowerCase().replaceAll('/', '').trim();
const soundsOf = (card) => [...(Array.isArray(card.sounds) ? card.sounds : []), card.ipa].map(normalized).filter(Boolean);

export const collectionLabel = (name) => name === 'Mouth Pictures' ? 'Articulation cards' : name;

export function catalogCollections(cards) {
  const priority = ['Phoneme Articulation', 'Mouth Pictures'];
  return [...new Set(cards.map((card) => card.collection).filter(Boolean))].sort((a, b) => {
    const rank = (name) => priority.includes(name) ? priority.indexOf(name) : priority.length;
    return rank(a) - rank(b) || a.localeCompare(b);
  });
}

export function filterLibraryCards(cards, { collection = '', query = '' } = {}) {
  const wanted = normalized(query);
  // A sound search such as /p/ or sh must not match every instruction containing that letter.
  const exactSound = wanted && !wanted.includes(' ') && cards.some((card) => soundsOf(card).includes(wanted));
  const terms = wanted.split(/\s+/).filter(Boolean);
  return cards.filter((card) => {
    if (collection && card.collection !== collection) return false;
    if (!wanted) return true;
    if (exactSound) return soundsOf(card).includes(wanted);
    const text = normalized([card.title, ...(card.sounds || []), card.note, card.keyword, card.ipa, card.category, card.kind].filter(Boolean).join(' '));
    return terms.every((term) => text.includes(term));
  });
}

const KEY = 'mpt.picture-library-view';
export const emptyPictureLibraryView = () => ({ query: '', collection: '', scrollTop: 0, keepOpen: false, filtersOpen: false });

export function cleanPictureLibraryView(input) {
  const value = input && typeof input === 'object' ? input : {};
  return {
    query: typeof value.query === 'string' ? value.query.slice(0, 200) : '',
    collection: typeof value.collection === 'string' ? value.collection.slice(0, 100) : '',
    scrollTop: Number.isFinite(value.scrollTop) ? Math.min(1_000_000, Math.max(0, value.scrollTop)) : 0,
    keepOpen: value.keepOpen === true,
    filtersOpen: value.filtersOpen === true,
  };
}

export function loadPictureLibraryView(storage) {
  try {
    const target = storage || globalThis.sessionStorage;
    return cleanPictureLibraryView(JSON.parse(target?.getItem(KEY) || 'null'));
  } catch {
    return emptyPictureLibraryView();
  }
}

export function savePictureLibraryView(value, storage) {
  try { (storage || globalThis.sessionStorage)?.setItem(KEY, JSON.stringify(cleanPictureLibraryView(value))); }
  catch { /* Browsing still works when private storage is unavailable. */ }
}

// Primary Add face uses the curated crop, never a guessed portion of the card.
export function libraryFaceCrop(picture) {
  const face = picture?.regions?.find((region) => region.id === 'mouth');
  return face ? cleanCrop(face, picture) : null;
}

export const keepPictureLibraryOpen = (event, preference = false) => Boolean(preference || event?.ctrlKey || event?.metaKey);
