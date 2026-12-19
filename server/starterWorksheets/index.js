import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { STARTER_WORKSHEETS } from './catalog.js';
import { soundPictureCards, soundPictureImage } from '../starterPictures/index.js';

// The starter worksheets ship with the app, so every tutor has them on any server, with or
// without the cloud picture library, and they survive every deploy. Each page is a library
// card of kind 'worksheet', titled "Name (Page N)" so its pages stay together.
const PAGE = { w: 1275, h: 1650 };
const pages = fileURLToPath(new URL('./pages/', import.meta.url));
export const STARTER_COLLECTION = 'Starter worksheets';
export const starterCardId = (sheet, n) => `starter-${sheet}-${n}`;

const CARDS = STARTER_WORKSHEETS.flatMap((sheet, s) => sheet.pages.map((page, i) => ({
  id: starterCardId(sheet.id, i + 1),
  title: `${sheet.name} (Page ${i + 1})`,
  sounds: [],
  note: page.heading,
  collection: STARTER_COLLECTION,
  order: s * 10 + i,
  ipa: '', keyword: '', kind: 'worksheet', inventory: '',
  category: sheet.skill,
  ...PAGE,
  regions: [],
  file: `${sheet.id}-${i + 1}.png`,
  pdf: `/starter-worksheets/${sheet.id}.pdf`, // the whole worksheet as one PDF, to print
})));
const byId = new Map(CARDS.map((card) => [card.id, card]));

export const starterCards = () => CARDS.map(({ file, ...card }) => card); // eslint-disable-line no-unused-vars

export function starterImage(id) {
  const card = byId.get(id);
  if (!card) return null;
  return { bytes: readFileSync(pages + card.file), w: card.w, h: card.h, title: card.title, regions: [], material: 'worksheet' };
}

// The picture library with the starter worksheets in front and the sound pictures after the
// cloud cards, so the curated cards stay where tutors know them. Works with no library at all.
export function withStarterWorksheets(library) {
  return {
    async list() {
      const rest = library ? await library.list().catch((error) => { console.warn(`Library list failed: ${error.message}`); return []; }) : [];
      return [...starterCards(), ...rest, ...soundPictureCards()];
    },
    async image(id) {
      return starterImage(id) || soundPictureImage(id) || (library ? library.image(id) : null);
    },
    close: () => library?.close?.(),
  };
}
