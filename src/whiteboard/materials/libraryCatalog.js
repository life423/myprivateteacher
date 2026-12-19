import { cleanCrop } from '../../../shared/pieces.js';
import { CARD, DIAGRAM, MOUTH_REGION } from '../../articulation/cardLayout.js';

// Keep search independent of optional metadata so legacy mouth-family cards still work.
const normalized = (value) => String(value ?? '').normalize('NFKC').toLowerCase().replaceAll('/', '').trim();
const soundsOf = (card) => [...(Array.isArray(card.sounds) ? card.sounds : []), card.ipa].map(normalized).filter(Boolean);

export const collectionLabel = (name) => name === 'Mouth Pictures' ? 'Articulation cards' : name;

// The sound pictures that ship with the app (server/starterPictures): their sets stay in
// teaching order, after every other collection.
export const isSoundPicture = (card) => card?.kind === 'sound-picture';

// The picture library shows one kind at a time: the mouth cards (photos and diagrams of how a
// sound is made), the word pictures (line drawings for sound boxes), or the tutor's own My
// uploads. Each tutor's browser remembers which one they used last.
export const PICTURE_KINDS = ['mouth', 'words', 'mine'];
export const PICTURE_KIND_LABEL = { mouth: 'Mouth cards', words: 'Word pictures', mine: 'My uploads' };
export const pictureKindOf = (card) => isSoundPicture(card) ? 'words' : 'mouth';
const KIND_KEY = 'mpt.teacher.pictureKind';
const known = (kind) => (PICTURE_KINDS.includes(kind) ? kind : 'mouth');
export function loadPictureKind(storage) {
  try { return known((storage || globalThis.localStorage)?.getItem(KIND_KEY)); }
  catch { return 'mouth'; }
}
export function savePictureKind(kind, storage) {
  try { (storage || globalThis.localStorage)?.setItem(KIND_KEY, known(kind)); } catch { /* Private browsing. */ }
}
// "Sound pictures: short vowel words" → "Short vowel words", for a set's chip.
export const wordSetLabel = (name) => {
  const rest = String(name ?? '').replace(/^Sound pictures:\s*/i, '');
  return rest.charAt(0).toUpperCase() + rest.slice(1);
};

export function catalogCollections(cards) {
  const priority = ['Phoneme Articulation', 'Mouth Pictures'];
  const teaching = new Map();
  for (const card of cards) if (isSoundPicture(card) && card.collection && !teaching.has(card.collection)) teaching.set(card.collection, card.order ?? 0);
  return [...new Set(cards.map((card) => card.collection).filter(Boolean))].sort((a, b) => {
    const rank = (name) => priority.includes(name) ? priority.indexOf(name) : teaching.has(name) ? priority.length + 1 : priority.length;
    return rank(a) - rank(b) || (teaching.get(a) ?? 0) - (teaching.get(b) ?? 0) || a.localeCompare(b);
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
export const emptyPictureLibraryView = () => ({ query: '', collection: '', scrollTop: 0, keepOpen: false, filtersOpen: false, placeAs: 'mouth' });

export function cleanPictureLibraryView(input) {
  const value = input && typeof input === 'object' ? input : {};
  return {
    query: typeof value.query === 'string' ? value.query.slice(0, 200) : '',
    collection: typeof value.collection === 'string' ? value.collection.slice(0, 100) : '',
    scrollTop: Number.isFinite(value.scrollTop) ? Math.min(1_000_000, Math.max(0, value.scrollTop)) : 0,
    keepOpen: value.keepOpen === true,
    filtersOpen: value.filtersOpen === true,
    placeAs: PLACE_AS.includes(value.placeAs) ? value.placeAs : 'mouth',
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

// What Add puts on the board from an articulation card: the mouth photo, the diagram, both
// (as two separate pieces), or the whole card. Other cards keep their own default.
export const PLACE_AS = ['mouth', 'diagram', 'both', 'card'];
export const PLACE_AS_LABEL = { mouth: 'Mouth', diagram: 'Diagram', both: 'Both', card: 'Card' };

// Every articulation card is drawn from one layout (articulation/cardLayout.js), so a card whose
// mouth photo sits exactly where that layout puts it has its diagram where the layout puts it too.
export function articulationParts(card) {
  const face = libraryFaceCrop(card);
  if (!face || !(card.w > 0) || card.w !== card.h) return null;
  const scale = card.w / CARD.width;
  const near = (a, b) => Math.abs(a - b * scale) <= 2;
  if (!near(face.x, MOUTH_REGION.x) || !near(face.y, MOUTH_REGION.y) || !near(face.w, MOUTH_REGION.w) || !near(face.h, MOUTH_REGION.h)) return null;
  const inset = DIAGRAM.border;
  const diagram = cleanCrop({ x: (DIAGRAM.x + inset) * scale, y: (DIAGRAM.y + inset) * scale, w: (DIAGRAM.size - 2 * inset) * scale, h: (DIAGRAM.size - 2 * inset) * scale, r: (DIAGRAM.radius - inset) * scale }, card);
  return diagram ? { mouth: face, diagram } : null;
}

// The crops one Add places, in order. Without a known diagram, Diagram and Both fall back to the face.
export function placeAsCrops(card, placeAs = 'mouth') {
  const whole = card?.w > 0 && card?.h > 0 ? { x: 0, y: 0, w: card.w, h: card.h, r: 0 } : null;
  if (placeAs === 'card') return whole ? [whole] : [];
  const parts = articulationParts(card);
  if (parts && placeAs === 'diagram') return [parts.diagram];
  if (parts && placeAs === 'both') return [parts.mouth, parts.diagram];
  const face = libraryFaceCrop(card);
  return face ? [face] : whole ? [whole] : [];
}

export const placeAsAction = (placeAs, card) => {
  if (placeAs === 'card' || !libraryFaceCrop(card)) return 'Add';
  if (!articulationParts(card)) return 'Add face';
  return { mouth: 'Add face', diagram: 'Add diagram', both: 'Add face + diagram' }[placeAs] || 'Add face';
};

// "This lesson": cards the tutor starred ahead of time, kept in plan order at the top of the
// library. Only this tutor's browser keeps them, like the sidebar width.
const SHELF_KEY = 'mpt.teacher.thisLesson';
export const SHELF_EVENT = 'mpt-lesson-shelf';
export function cleanLessonShelf(value) {
  return Array.isArray(value) ? [...new Set(value.filter((id) => typeof id === 'string' && id && id.length <= 200))].slice(0, 40) : [];
}
export function loadLessonShelf(storage) {
  try { return cleanLessonShelf(JSON.parse((storage || globalThis.localStorage)?.getItem(SHELF_KEY) || '[]')); }
  catch { return []; }
}
export function saveLessonShelf(ids, storage) {
  const clean = cleanLessonShelf(ids);
  try { (storage || globalThis.localStorage)?.setItem(SHELF_KEY, JSON.stringify(clean)); } catch { /* Private browsing. */ }
  try { globalThis.dispatchEvent?.(new CustomEvent(SHELF_EVENT, { detail: clean })); } catch { /* No window in tests. */ }
  return clean;
}
export const toggleLessonShelf = (ids, id) => ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id];
