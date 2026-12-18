import { useRef, useState } from 'react';
import { newBingo, applyBingo, bingoView, cleanBingo, cleanBingoAct } from '../../shared/bingo.js';
import { useWordAudio } from '../useWordAudio.js';

export function useTutorBingo(send, { context, isCurrentContext, blocked }) {
  const [game, setGame] = useState(null);
  const current = useRef(null);
  const board = game && bingoView(game, true);
  const audio = useWordAudio(board?.cue, null, game && game.round + game.turn);
  const adopt = next => {
    current.current = next;
    setGame(next);
  };
  const publish = (next, origin = context) => {
    if (!isCurrentContext(origin) || next === current.current) return;
    const announce = next !== null && (next.round !== current.current?.round || next.turn !== current.current?.turn);
    adopt(next);
    send({ t: 'game', game: next, announce }, origin);
  };
  const start = options => {
    if (blocked) return;
    const next = newBingo(options);
    if (next) publish(next);
  };
  // Undo after End game or a switch: the same card and turn, without calling the sound again
  const resume = saved => {
    if (blocked || !isCurrentContext(context)) return;
    adopt(saved);
    send({ t: 'game', game: saved, announce: false }, context);
  };
  const act = (action, origin) => publish(applyBingo(current.current, action), origin);
  const handle = msg => {
    if (msg.t === 'board') adopt(cleanBingo(msg.game));
    if (msg.t === 'game:act' && current.current) {
      const action = cleanBingoAct(msg.act, current.current);
      if (action) act(action, msg.pageId ? { pageId: msg.pageId, pageEpoch: msg.pageEpoch } : context);
    }
  };
  const mark = cell => act(game.partner ? { a: 'tutorMark', cell } : { a: 'mark', cell, turn: game.turn, round: game.round });
  return { game, board, blocked, audio, start, resume, act, mark, handle, stop: () => publish(null) };
}
