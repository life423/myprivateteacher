import { ArrowRight, Check, Eye, EyeOff, RefreshCw, SkipForward, Smile, Trophy, Undo2 } from 'lucide-react';
import { label, target } from '../../shared/bingo.js';
import BingoSetup, { exampleFor, settingsOf } from './BingoSetup.jsx';
import { BingoCard, Hint } from './BingoBoard.jsx';
import TurnControls from '../whiteboard/controls/TurnControls.jsx';

function response(game, board) {
  if (board.winner === 'both') return 'Bingo together!';
  if (board.winner) return board.two ? board.winner === 'student' ? 'Student bingo!' : 'Teacher bingo!' : 'Bingo!';
  if (game.pending !== null) return 'Student tapped ' + label(game.card[game.pending]) + '.';
  if (board.ready) return board.two ? 'Both matched!' : 'Matched!';
  if (game.tutorMiss !== null) return 'Try another square.';
  if (game.hit) return 'Your turn to match.';
  if (game.miss !== null) return 'Student tried ' + label(game.card[game.miss]) + '.';
  return board.two && !game.tutorHit ? 'Tap your card too.' : 'Waiting for student';
}

function turnAction({ game, board, start, act, blocked }) {
  if (board.winner) return { text: 'New card', Icon: RefreshCw, run: () => start(settingsOf(game)), disabled: Boolean(blocked) };
  if (game.pending !== null) {
    const right = game.card[game.pending] === target(game);
    return { text: right ? 'Confirm' : 'Try again', name: right ? 'Confirm match' : 'Ask to try again',
      Icon: right ? Check : RefreshCw, run: () => act({ a: 'confirm' }) };
  }
  if (board.ready) return { text: 'Next sound', name: 'Call next sound', Icon: ArrowRight, run: () => act({ a: 'next' }) };
  return { text: 'Show match', Icon: Eye, run: () => act({ a: 'show' }), reveal: true, disabled: game.hit };
}

export function bingoActivity(bingo) {
  const { game, board, audio, blocked, act, start, mark, stop } = bingo;
  const sound = target(game);
  return {
    id: 'bingo', stop,
    score: `${board.marks.length} marked · ${board.size} in a row`,
    fieldStyle: { '--n': board.size },
    field: <BingoCard view={board} onMark={mark} />,
    settings: close => <BingoSetup classroom initial={settingsOf(game)} blocked={blocked} cancel={close}
      start={options => { start(options); close(); }} />,
    controls: () => <TurnControls cue={label(sound)} audio={audio} replay="Replay sound"
      step={`Sound ${game.step + 1}`} title={`as in ${exampleFor(sound)}`}
      feedback={<>{board.winner && <Trophy aria-hidden="true" />}{blocked || response(game, board)}</>}
      success={board.ready} hint={board.hint && !board.winner && <Hint id={board.hint} />}
      help={{ text: game.hint ? 'Hide hint' : 'Mouth hint', name: game.hint ? 'Hide mouth picture' : 'Show mouth picture',
        Icon: game.hint ? EyeOff : Smile, pressed: game.hint, disabled: Boolean(board.winner), run: () => act({ a: 'hint' }) }}
      action={turnAction(bingo)}
      tools={[
        { text: 'Undo', Icon: Undo2, disabled: !game.step && !game.hit && !game.tutorHit && game.pending === null, run: () => act({ a: 'undo' }) },
        { text: 'Skip', Icon: SkipForward, disabled: game.hit || game.tutorHit || game.pending !== null, run: () => act({ a: 'skip' }) },
      ]} />,
  };
}
