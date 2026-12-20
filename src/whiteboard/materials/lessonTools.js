import { DECKS, defaultBingo } from '../../../shared/bingo.js';
import { chainById } from '../../../shared/ladder.js';
import { parseLessonGame } from '../../../shared/lessons.js';
import { pageOf } from './worksheetPages.js';

// The pages of the starter worksheet a lesson step names, in page order.
export function starterWorksheetPages(library = [], id) {
  if (!id) return [];
  const prefix = `starter-${id}-`;
  return library.filter((card) => card.kind === 'worksheet' && card.id.startsWith(prefix) && /^\d+$/.test(card.id.slice(prefix.length)))
    .sort((a, b) => pageOf(a.title).n - pageOf(b.title).n);
}

// How to start a lesson step's game: straight away with its chain or deck, or through the game's
// own setup when the step names none (or one that no longer exists).
export function lessonGameStart(value) {
  const game = parseLessonGame(value);
  if (!game) return null;
  if (game.id === 'ladder') return chainById(game.option) ? { id: 'ladder', option: game.option } : { id: 'ladder', setup: true };
  if (game.id === 'bingo') return DECKS.some((deck) => deck.id === game.option) ? { id: 'bingo', option: { ...defaultBingo, deck: game.option } } : { id: 'bingo', setup: true };
  return { id: game.id };
}
