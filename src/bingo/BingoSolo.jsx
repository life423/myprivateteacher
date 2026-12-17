import { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, SlidersHorizontal, Star, Volume2 } from 'lucide-react';
import { Link } from '../router.jsx';
import { applyBingo, bingoView, newBingo } from '../../shared/bingo.js';
import { useWordAudio } from '../useWordAudio.js';
import BingoBoard from './BingoBoard.jsx';
import BingoSetup, { settingsOf } from './BingoSetup.jsx';

function Preview() {
  return <div className="bingo-art" aria-hidden="true">
    <div className="bingo-sample">
      {['sh', 'ă', 'm', 's', 'p', 'ch', 'n', 'f', 't'].map((s,i) =>
        <span key={s} className={i % 4 ? '' : 'bingo-sample-star'}>{s}{i % 4 === 0 && <Star />}</span>)}
    </div>
    <span className="bingo-burst"><Volume2 /></span>
    <Star className="bingo-spark" />
  </div>;
}

export default function BingoSolo() {
  const [game, setGame] = useState(null);
  const [setup, setSetup] = useState(true);
  const view = game && bingoView(game);
  const cue = !setup && view?.cue;
  const prompt = useMemo(() => cue && !game.hit ? { cue } : null, [cue, game?.round, game?.turn, game?.hit]);
  const audio = useWordAudio(cue, prompt, game && game.round + game.turn);
  const start = options => { setGame(newBingo(options)); setSetup(false); };
  const act = action => setGame(current => applyBingo(current, action));
  useEffect(() => {
    if (setup || !view?.hit || view.winner) return;
    const timer = setTimeout(() => act({ a: 'next' }), 1100);
    return () => clearTimeout(timer);
  }, [setup, game?.turn, game?.round, view?.hit, view?.winner]);

  return <div className="bingo-solo">
    <header className="bingo-top">
      <Link to="/activities"><ChevronLeft aria-hidden="true" /> Activities</Link>
      <span><Star aria-hidden="true" /> Sound Bingo</span>
      {!setup ? <button type="button" onClick={() => setSetup(true)}><SlidersHorizontal aria-hidden="true" /> Settings</button> : <i />}
    </header>
    {setup ? <main className="bingo-start">
      <section className="bingo-intro">
        <div>
          <h1>{game ? 'New card' : 'Sound Bingo'}</h1>
          <p>Listen to a sound and tap the letters that spell it. Fill a row, column or diagonal to win.</p>
        </div>
        <Preview />
      </section>
      <section className="bingo-options">
        <h2>Set up your card</h2>
        <BingoSetup initial={game && settingsOf(game)} start={start} cancel={game ? () => setSetup(false) : null} />
      </section>
    </main> :
      <main className="bingo-session">
        <BingoBoard view={view} audio={audio}
          onMark={cell => act({ a: 'mark', round: view.round, turn: view.turn, cell })}
          onHint={() => act({ a: 'hint' })} onAgain={() => start(settingsOf(game))} />
      </main>}
  </div>;
}
