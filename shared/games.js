// The whiteboard's games, by kind. A game's state says which game it is (`kind`); the bridge came
// first and has none, so a game without a kind is the bridge. Shared by the browser and the server.

export const LADDER_VERSION = 1;
export const BINGO_VERSION = 1;
export const GAME_KINDS = ['bridge', 'phoneme', 'ladder', 'bingo'];

// Which game a state belongs to, or null when no game is on.
export function gameKind(game) {
  if (!game || typeof game !== 'object') return null;
  if (game.kind === undefined) return 'bridge';
  return GAME_KINDS.includes(game.kind) ? game.kind : null;
}
