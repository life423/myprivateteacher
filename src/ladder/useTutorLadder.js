import { useRef, useState } from 'react';
import { CHAINS, applyLadder, chainById, cleanLadder, newLadder, studentLadder } from '../../shared/ladder.js';

// The tutor's side of Word Ladder, inside the whiteboard. `game` is null while it's put away. This
// copy is the one that counts: it's what the student's screen follows, and the student's taps
// arrive here to be applied. `chain` is the tutor's choice for the next start.
export function useTutorLadder(send, { context, isCurrentContext, blocked } = {}) {
  const [game, setGame] = useState(null);
  const [chain, setChain] = useState(CHAINS[0].id);
  const [selected, setSelected] = useState(null);
  const gameRef = useRef(null);

  // Sets the game here and on the student's screen
  const commit = (next, origin = context, announce = false) => {
    if (isCurrentContext && !isCurrentContext(origin)) return;
    gameRef.current = next;
    setGame(next);
    send({ t: 'game', game: next, announce }, origin);
  };

  const start = (id = chain) => {
    const next = newLadder(id);
    if (!next || blocked) return;
    setChain(id);
    setSelected(null);
    commit(next, context, true);
  };
  const stop = () => {
    if (isCurrentContext && !isCurrentContext(context)) return;
    setSelected(null);
    gameRef.current = null;
    setGame(null);
    send({ t: 'game', game: null }, context);
  };
  // Undo after End game or a switch: the same ladder, without saying the word again
  const resume = (saved) => {
    if (blocked) return;
    setChain(saved.chain);
    setSelected(null);
    commit(saved);
  };
  const act = (action, origin = context) => {
    const next = applyLadder(gameRef.current, action);
    if (!gameRef.current || next === gameRef.current) return;
    if (action.a === 'put' || action.a === 'next' || action.a === 'show') setSelected(null);
    commit(next, origin, action.a === 'next');
  };

  // Messages from the server about Word Ladder. Returns nothing: other parts of the whiteboard
  // handle the same 'board' message.
  const handle = (msg) => {
    if (msg.t === 'board') {
      // A reconnect or a page change brings the game that page has, if it's a ladder
      const ladder = msg.game?.kind === 'ladder' ? cleanLadder(msg.game) : null;
      gameRef.current = ladder;
      setGame(ladder);
      setSelected(null);
      if (ladder) setChain(ladder.chain);
    } else if (msg.t === 'game:act' && msg.act?.a && gameRef.current) {
      act(msg.act, msg.pageId ? { pageId: msg.pageId, pageEpoch: msg.pageEpoch } : context);
    }
  };

  return { game, board: game && studentLadder(game), blocked, chain: chainById(chain), chooseChain: setChain, selected, setSelected, start, stop, resume, act, handle };
}
