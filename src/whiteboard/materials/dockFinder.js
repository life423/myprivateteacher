import { cleanTileText, MAX_TILES } from '../../../shared/tiles.js';
import { filterLibraryCards } from './libraryCatalog.js';
import { matchingMaterials } from './materialsView.js';
import { cardMatchesSound, isSoundCard, soundsMatching } from './soundShelf.js';

// One search for the whole dock: a word becomes tiles, a spelling finds its sound and mouth card,
// and titles find pictures, worksheets and games.
const TEAMS = ['igh', 'tch', 'dge', 'sh', 'ch', 'th', 'wh', 'ck', 'ng', 'qu', 'ph', 'ee', 'ea', 'oa', 'ai', 'ay', 'oo', 'ou', 'ow', 'oi', 'oy', 'ar', 'or', 'er', 'ir', 'ur', 'aw', 'au'];

export function tilesFor(query) {
  const text = String(query || '').trim().toLowerCase();
  if (!text || !/^[a-z_]+( +[a-z_]+)*$/.test(text)) return [];
  // Spaces mean the tutor split the tiles already ("sh i p"); a plain word is split greedily ("ship").
  const tiles = text.includes(' ') ? text.split(/ +/) : (() => {
    const out = [];
    for (let i = 0; i < text.length;) {
      const team = TEAMS.find((item) => text.startsWith(item, i));
      const next = team || text[i];
      out.push(next); i += next.length;
    }
    return out;
  })();
  return tiles.length <= MAX_TILES && tiles.every((tile) => cleanTileText(tile)) ? tiles : [];
}

export function findInDock(query, { library = [], pictures = [], games = [] } = {}) {
  const wanted = String(query || '').trim();
  if (!wanted) return null;
  const lower = wanted.toLowerCase();
  const sounds = soundsMatching(wanted).slice(0, 2).map((sound) => ({ sound, cards: library.filter((card) => cardMatchesSound(card, sound)).slice(0, 2) }));
  const soundCardIds = new Set(sounds.flatMap((item) => item.cards.map((card) => card.id)));
  return {
    tiles: tilesFor(wanted),
    sounds: soundsMatching(wanted).length > 6 ? [] : sounds,
    pictures: [
      ...filterLibraryCards(library.filter((card) => !isSoundCard(card) && !soundCardIds.has(card.id)), { query: wanted }).slice(0, 6).map((card) => ({ card })),
      ...matchingMaterials(pictures.filter((picture) => !picture.library), 'picture', wanted).slice(0, 4).map((picture) => ({ picture })),
    ],
    sheets: matchingMaterials(pictures, 'worksheet', wanted).slice(0, 4),
    games: games.filter((game) => `${game.name} ${game.skill}`.toLowerCase().includes(lower)),
  };
}
