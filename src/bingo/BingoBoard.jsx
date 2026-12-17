import { useLayoutEffect } from 'react';
import { Check, Eye, EyeOff, RefreshCw, Star, Trophy, Volume2 } from 'lucide-react';
import { label } from '../../shared/bingo.js';
import { phonemeArticulationById } from '../data/phonemeArticulation.js';
import { photoFor } from '../articulation/ArticulationCard.jsx';
import { useLadderSpace } from '../ladder/useLadderSpace.js';
import './bingo.css';

function Hint({ id }) {
  const card = phonemeArticulationById(id);
  if (!card) return null;
  return <div className="bingo-hint">
    <img src={photoFor(card.photoKey)} alt="Mouth position" />
    <p>{card.instruction}</p>
  </div>;
}

function message(view, tutor, solo, audio) {
  if (view.winner) {
    if (view.winner === 'both') return 'Bingo together!';
    const won = view.winner === 'student' ? !tutor || !view.two : tutor;
    return won ? 'Bingo!' : tutor ? 'Student bingo!' : 'Teacher bingo!';
  }
  if (view.pending !== null) return tutor ? 'Check your student’s choice.' : 'Your teacher is checking.';
  if (view.hit) {
    if (view.two && !view.ready) return tutor ? 'Waiting for your student.' : 'Waiting for your teacher.';
    return solo ? 'You found it!' : tutor ? 'Ready for the next sound.' : 'You found it!';
  }
  if (audio.status === 'blocked') return 'Tap the speaker to listen.';
  if (audio.status === 'failed') return 'Sound unavailable. Tap to retry.';
  if (view.miss !== null) return 'Try another square.';
  if (tutor && !view.two) return 'Listen together or show a match.';
  return 'Which letters make this sound?';
}

function Card({ view, tutor, audio, onMark, onHint, onAgain, nextAction }) {
  const { card, marks, line, size, winner, hint } = view;
  const status = message(view, tutor, Boolean(onAgain), audio);
  return (
    <div data-bingo-board className="bingo-play" style={{ '--n': size }}>
      <div className="bingo-caller">
        <div className="bingo-count"><Star aria-hidden="true" /> {marks.length} marked <span>·</span> {size} in a row</div>
        <p className={`bingo-status ${view.hit || winner ? 'bingo-success' : ''}`} role="status">
          {winner && <Trophy aria-hidden="true" />}{status}
        </p>
        <div className="bingo-actions">
          {winner && onAgain ? <button className="bingo-primary" type="button" onClick={onAgain}><RefreshCw aria-hidden="true" /> Play again</button> :
            <button type="button" className="bingo-primary" data-playing={audio.status === 'playing'} onClick={audio.play}>
              <Volume2 aria-hidden="true" /> {audio.status === 'blocked' || tutor ? 'Hear sound' : 'Hear it again'}
            </button>}
          {nextAction}
          {!winner && onHint && <button type="button" className="bingo-secondary" aria-pressed={Boolean(hint)} onClick={onHint}>
            {hint ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}{hint ? 'Hide hint' : 'Hint'}
          </button>}
        </div>
        {hint && !winner && <Hint id={hint} />}
      </div>
      <div role="group" aria-label="Bingo card" className="bingo-card">
        {card.map((tile, i) => {
          const marked = marks.includes(tile);
          const pending = view.pending === i;
          const missed = view.miss === i;
          const win = Boolean(winner && line.includes(i));
          return <button type="button" key={tile} data-cell={i}
            aria-label={`${label(tile)}${marked ? ', marked' : pending ? ', selected' : missed ? ', try again' : ''}`}
            disabled={Boolean(winner || view.hit || marked || view.pending !== null)}
            className={win ? 'bingo-win' : marked ? 'bingo-marked' : pending ? 'bingo-pending' : missed ? 'bingo-miss' : ''}
            onClick={() => onMark(i)}>
            {label(tile)}
            {marked ? <Star aria-hidden="true" /> : pending ? <Check aria-hidden="true" /> : null}
          </button>;
        })}
      </div>
    </div>
  );
}

export default function BingoBoard(props) {
  const host = useLadderSpace(props.view.size);
  useLayoutEffect(() => {
    host.current.firstElementChild.scrollTop = 0;
  }, [props.view.turn, props.view.round, props.view.winner, Boolean(props.nextAction), host]);
  return <div className="bingo-space" ref={host}>
    <div className="bingo-scroll"><Card {...props} /></div>
  </div>;
}
