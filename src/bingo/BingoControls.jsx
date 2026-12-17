import { useState } from 'react';
import { label, target } from '../../shared/bingo.js';
import BingoSetup, { settingsOf } from './BingoSetup.jsx';

export function BingoQuickAction({ bingo }) {
  const { game, board, act } = bingo;
  if (board.winner) return <button type="button" className="bingo-primary" onClick={() => bingo.start(settingsOf(game))}>New card</button>;
  if (game.pending !== null) {
    const right = game.card[game.pending] === target(game);
    return <button type="button" className="bingo-primary" onClick={() => act({ a: 'confirm' })}>
      {right ? 'Confirm match' : 'Ask to try again'}
    </button>;
  }
  if (board.ready) return <button type="button" className="bingo-primary" onClick={() => act({ a: 'next' })}>Call next sound</button>;
  return <button type="button" className="bingo-secondary" onClick={() => act({ a: 'hint' })}>
    {game.hint ? 'Hide mouth picture' : 'Show mouth picture'}
  </button>;
}

export default function BingoControls({ bingo, start }) {
  const [editing, setEditing] = useState(false);
  const { game, board, blocked, act } = bingo;
  if (!game || editing) return <BingoSetup classroom blocked={blocked} initial={game && settingsOf(game)}
    cancel={game ? () => setEditing(false) : null}
    start={options => { setEditing(false); start(options); }} />;
  const choice = game.pending ?? game.miss;
  const answer = label(target(game));
  return <div className="bingo-teacher">
    {blocked && <p role="status">{blocked}</p>}
    <BingoQuickAction bingo={bingo} />
    {!board.winner && <div className="bingo-private">
      <span>Current sound · {game.step + 1}</span>
      <strong>{answer}{answer === 'th' && (target(game) === 'th+' ? ' · this' : ' · think')}</strong>
      <p role="status">{game.hit ? 'Student matched!' : choice !== null ? `Student tapped ${label(game.card[choice])}.` : 'Waiting for a match.'}</p>
      {game.partner && <p>{game.tutorHit ? 'Your square is marked.' : 'Tap your own card too.'}</p>}
    </div>}
    {!board.winner && !game.hit && <button type="button" className="bingo-secondary" onClick={() => act({ a: 'show' })}>Show match</button>}
    <div className="bingo-tools">
      {!board.winner && <button type="button" className="bingo-link" onClick={() => act({ a: 'skip' })} disabled={game.hit || game.tutorHit}>Skip</button>}
      <button type="button" className="bingo-link" onClick={() => act({ a: 'undo' })} disabled={!game.step && !game.hit && !game.tutorHit && game.pending === null}>Undo</button>
    </div>
    <button type="button" className="bingo-secondary" onClick={() => setEditing(true)}>Change card</button>
    <button type="button" className="bingo-link" onClick={bingo.stop}>Put Sound Bingo away</button>
  </div>;
}
