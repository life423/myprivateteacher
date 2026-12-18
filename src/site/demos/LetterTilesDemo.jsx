import { useState } from 'react';
import { Check, Delete, RotateCcw, Volume2, VolumeX } from 'lucide-react';
import { ladderCues } from '../../../shared/ladderCues.js';
import { popSounds } from '../../../shared/popSounds.js';
import { TILE_COLORS } from '../../../shared/tileColors.js';
import { useCueAudio } from '../../landing/useCueAudio.js';

// Letter tiles: build the word you hear, then change one tile at a time to climb a word chain
// (cat, sat, sit, ...). Tap a tile in the tray to add it; tap a tile in the word to pick it, and
// the next tray tile replaces it. Every word in the chain has a recorded clip.
const TRAY = [
  { id: 'c', sound: 'k' }, { id: 's', sound: 's' }, { id: 'p', sound: 'p' }, { id: 'h', sound: 'h' },
  { id: 'n', sound: 'n' }, { id: 't', sound: 't' }, { id: 'sh', sound: 'sh' },
  { id: 'a', sound: 'short-a', kind: 'vowel' }, { id: 'i', sound: 'short-i', kind: 'vowel' }, { id: 'e', sound: 'short-e', kind: 'vowel' }, { id: 'o', sound: 'short-o', kind: 'vowel' },
];
export const CHAIN = [['c', 'a', 't'], ['s', 'a', 't'], ['s', 'i', 't'], ['p', 'i', 't'], ['p', 'i', 'n'], ['p', 'e', 'n'], ['h', 'e', 'n']];
const MAX = 5;
const tileOf = Object.fromEntries(TRAY.map((tile) => [tile.id, tile]));
const wordOf = (tiles) => tiles.join('');

// Put a tile in the word: replacing the picked tile, or at the end when nothing is picked.
export function placeTile(word, picked, id) {
  if (picked !== null) return word.map((tile, n) => (n === picked ? id : tile));
  return word.length < MAX ? [...word, id] : word;
}

function Tile({ id, className = '' }) {
  const colors = TILE_COLORS[tileOf[id].kind || 'consonant'];
  return <span className={`wb-tile ${className}`} style={{ background: colors.fill, borderColor: colors.edge }}>{id}</span>;
}

export default function LetterTilesDemo() {
  const { play, muted, toggleMute } = useCueAudio();
  const [step, setStep] = useState(0);
  const [word, setWord] = useState([]);
  const [picked, setPicked] = useState(null);
  const target = CHAIN[step];
  const done = wordOf(word) === wordOf(target);
  const finished = done && step === CHAIN.length - 1;

  const add = (id) => {
    if (done) return;
    const next = placeTile(word, picked, id);
    setWord(next); setPicked(null);
    if (wordOf(next) === wordOf(target)) play(popSounds[tileOf[id].sound], ladderCues[wordOf(target)]);
    else play(popSounds[tileOf[id].sound]);
  };
  const pick = (n) => {
    if (done) return;
    setPicked(picked === n ? null : n);
    play(popSounds[tileOf[word[n]].sound]);
  };
  const removeLast = () => { setWord(picked !== null ? word.filter((_, n) => n !== picked) : word.slice(0, -1)); setPicked(null); };
  const next = () => {
    const following = (step + 1) % CHAIN.length;
    setStep(following); setPicked(null);
    if (following === 0) setWord([]);
    play(ladderCues[wordOf(CHAIN[following])]);
  };
  const restart = () => { setStep(0); setWord([]); setPicked(null); };

  const goal = step === 0 ? `Build ${wordOf(target)}.` : `Change one tile to make ${wordOf(target)}.`;
  const message = finished
    ? <><Check className='h-5 w-5' strokeWidth={3} aria-hidden='true' /> You climbed the whole chain, from cat to hen.</>
    : done
      ? <><Check className='h-5 w-5' strokeWidth={3} aria-hidden='true' /> That's {wordOf(target)}.</>
      : picked !== null ? 'Now tap a tile below to swap it in.' : step > 0 && word.length ? 'Tap the tile that needs to change.' : goal;

  return (
    <section className={`wb-board site-demo ${done ? 'is-built' : ''}`} aria-label='Try it: letter tiles'>
      <div className='wb-bar'>
        <button type='button' className='wb-hear' onClick={() => play(ladderCues[wordOf(target)])}>
          <Volume2 size={18} aria-hidden='true' /> Hear the word
        </button>
        <div className='flex items-center gap-1'>
          <button type='button' className='wb-icon' onClick={removeLast} disabled={!word.length || done} aria-label='Take a tile away' title='Take a tile away'><Delete size={20} aria-hidden='true' /></button>
          <button type='button' className='wb-icon' onClick={restart} aria-label='Start the chain again' title='Start again'><RotateCcw size={20} aria-hidden='true' /></button>
          <button type='button' className='wb-icon' onClick={toggleMute} aria-pressed={muted} aria-label={muted ? 'Turn sound on' : 'Turn sound off'} title={muted ? 'Sound off' : 'Sound on'}>
            {muted ? <VolumeX size={20} aria-hidden='true' /> : <Volume2 size={20} aria-hidden='true' />}
          </button>
        </div>
      </div>
      <div className='wb-body'>
        <ol className='flex flex-wrap justify-center gap-1.5 text-sm font-semibold' aria-label='Word chain'>
          {CHAIN.map((item, n) => (
            <li key={wordOf(item)} aria-current={n === step ? 'step' : undefined} className={`site-step ${n < step || (n === step && done) ? 'is-done' : ''} ${n === step ? 'is-now' : ''}`}>{wordOf(item)}</li>
          ))}
        </ol>
        <div className='site-word mt-6' role='group' aria-label={word.length ? `Your word: ${word.join(' ')}` : 'Your word: empty'}>
          {word.length ? word.map((id, n) => (
            <button key={n} type='button' className={`wb-tile-button ${picked === n ? 'site-picked' : ''}`} onClick={() => pick(n)} aria-pressed={picked === n} aria-label={`${id}, tile ${n + 1}${picked === n ? ', picked' : ''}`}>
              <Tile id={id} />
            </button>
          )) : <span className='site-word-empty'>Tap tiles to build {wordOf(target)}</span>}
        </div>
        <div className='site-tray mt-5' role='group' aria-label='Letter tiles'>
          {TRAY.map(({ id }) => (
            <button key={id} type='button' className='wb-tile-button' onClick={() => add(id)} disabled={done} aria-label={`Add ${id}`}>
              <Tile id={id} className='site-tray-tile' />
            </button>
          ))}
        </div>
        <div className='mt-5 flex min-h-12 items-center justify-center'>
          {done && <button type='button' onClick={next} className='site-push'>{finished ? 'Start again' : 'Next word'}</button>}
        </div>
        <p className={`wb-message ${done ? 'is-built' : ''}`} role='status'>{message}</p>
      </div>
    </section>
  );
}
