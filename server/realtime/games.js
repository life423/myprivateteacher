import { cleanAct } from '../../shared/bridge.js';
import { cleanIntent } from '../../shared/phoneme.js';
import { cleanLadder, cleanLadderAct, studentLadder } from '../../shared/ladder.js';
import { bingoView, cleanBingo, cleanBingoAct } from '../../shared/bingo.js';
import { gameKind, BINGO_VERSION, LADDER_VERSION } from '../../shared/games.js';

const studentActs = { bridge: cleanAct, phoneme: cleanIntent, ladder: cleanLadderAct, bingo: cleanBingoAct };

export function cleanStudentAct(game, act) {
  if (game?.kind === 'phoneme' && ['showNext', 'chooseLevel'].includes(act?.type)) return null;
  return studentActs[gameKind(game)]?.(act, game) ?? null;
}

export function cleanGame(game) {
  if (!game || typeof game !== 'object' || Array.isArray(game)) return undefined;
  const json = JSON.stringify(game);
  if (json.length > 8000) return undefined;
  if (game.kind === 'bingo') return cleanBingo(game) ?? undefined;
  if (game.kind === 'ladder') return cleanLadder(game) ?? undefined;
  return JSON.parse(json);
}

// Older clients interpret any unknown game as Alphabet Bridge. Keep them on
// the whiteboard until they refresh, including when joining mid-game.
export function gameForStudent(game, student) {
  if (game?.kind === 'bingo') return student?.bingoVersion === BINGO_VERSION ? bingoView(game) : null;
  if (game?.kind === 'phoneme') {
    const { report, ...view } = game;
    if (view.options?.listen && view.phase !== 'celebrating') {
      view.word = {};
      view.solved = (game.solved || []).map((_, i) => i);
      view.options = { listen: true, extras: view.options.extras, mouth: view.options.mouth };
    }
    return view;
  }
  if (game?.kind !== 'ladder') return game;
  return student?.ladderVersion === LADDER_VERSION ? studentLadder(game) : null;
}
