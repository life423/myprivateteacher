import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { SOUND_PICTURE_SETS, wordParts } from './catalog.js';

// The sound pictures ship with the app, like the starter worksheets: every tutor has them on any
// server, they never touch the cloud library, and a lesson holds them as library cards, so they
// never count against the tutor's own uploads.
export const PICTURE_SIZE = 480;
export const SOUND_PICTURE_KIND = 'sound-picture';
const pictures = fileURLToPath(new URL('./pictures/', import.meta.url));
export const soundPictureId = (word) => `sound-${word}`;

const CARDS = SOUND_PICTURE_SETS.flatMap((set, s) => set.cards.map((item, i) => ({
  id: soundPictureId(item.word),
  title: item.word,
  sounds: [item.sound],
  note: item.note || set.note,
  collection: set.name,
  order: s * 100 + i, // teaching order: the sets, then the cards in each
  ipa: '', keyword: item.word, kind: SOUND_PICTURE_KIND, inventory: '',
  category: item.sound,
  parts: wordParts(item.parts), // the word as letter tiles, in the app's sound colours
  w: PICTURE_SIZE, h: PICTURE_SIZE,
  regions: [],
})));
const byId = new Map(CARDS.map((card) => [card.id, card]));

export const soundPictureCards = () => CARDS;

export function soundPictureImage(id) {
  const card = byId.get(id);
  if (!card) return null;
  return { bytes: readFileSync(`${pictures}${card.id}.png`), w: card.w, h: card.h, title: card.title, regions: [] };
}
