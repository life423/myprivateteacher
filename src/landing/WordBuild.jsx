import { useState } from 'react';
import { Check, Laptop, RotateCcw, Smartphone, Tablet, Volume2, VolumeX } from 'lucide-react';
import { ladderCues } from '../../shared/ladderCues.js';
import { popSounds } from '../../shared/popSounds.js';
import { TILE_COLORS } from '../../shared/tileColors.js';
import { useCueAudio } from './useCueAudio.js';
import CameraTile from './CameraTile.jsx';

// The hero: the visitor builds "ship" the way a student does in a lesson. Each tile plays its
// recorded sound when tapped and drops into the next empty sound box; tapping a filled box sends
// the tile back. "ship" has three sounds, with sh as one tile (see TEACHING.md).
const WORD = 'ship';
const TILES = [
  { id: 'p', kind: 'consonant', sound: popSounds.p },
  { id: 'i', kind: 'vowel', sound: popSounds['short-i'] },
  { id: 'sh', kind: 'consonant', sound: popSounds.sh },
];
const ANSWER = ['sh', 'i', 'p'];
const tileById = Object.fromEntries(TILES.map((tile) => [tile.id, tile]));

export const checkBuild = (boxes) => !boxes.every(Boolean) ? 'building' : boxes.join() === ANSWER.join() ? 'built' : 'wrong';

function Tile({ id, className = '', ...rest }) {
  const colors = TILE_COLORS[tileById[id].kind];
  return <span className={`wb-tile ${className}`} style={{ background: colors.fill, borderColor: colors.edge }} {...rest}>{id}</span>;
}

export default function WordBuild() {
  const { play, speaking, muted, toggleMute } = useCueAudio();
  const [boxes, setBoxes] = useState([null, null, null]);
  const state = checkBuild(boxes);

  const place = (id) => {
    const next = [...boxes];
    next[next.indexOf(null)] = id;
    setBoxes(next);
    const result = checkBuild(next);
    if (result === 'built') play(tileById[id].sound, ladderCues[WORD]);
    else if (result === 'wrong') play(...next.map((tile) => tileById[tile].sound));
    else play(tileById[id].sound);
  };
  const remove = (index) => setBoxes(boxes.map((tile, n) => (n === index ? null : tile)));
  const reset = () => setBoxes([null, null, null]);

  const message = state === 'built'
    ? <><Check className='h-5 w-5' strokeWidth={3} aria-hidden='true' /> You built ship. That's a lesson moment.</>
    : state === 'wrong'
      ? 'Close. Tap a box to send a tile back, then listen again.'
      : boxes.some(Boolean) ? 'Keep going. Tap the next sound.' : 'Hear the word, then tap the tiles to build it.';

  return (
    <div className='wb-desk relative'>
      <CameraTile className='wb-cam-you' initials='You' label='Tutor' picture='/landing/cam-tutor' speaking={speaking} />
      <CameraTile className='wb-cam-student' initials='S' label='Student' picture='/landing/cam-student' tone='student' />
      <section className={`wb-board ${state === 'built' ? 'is-built' : ''}`} aria-label='Try it: build the word ship'>
        <div className='wb-bar'>
          <button type='button' className='wb-hear' onClick={() => play(ladderCues[WORD])}>
            <Volume2 size={18} aria-hidden='true' /> Hear the word
          </button>
          <div className='flex items-center gap-1'>
            <button type='button' className='wb-icon' onClick={toggleMute} aria-pressed={muted} aria-label={muted ? 'Turn sound on' : 'Turn sound off'} title={muted ? 'Sound off' : 'Sound on'}>
              {muted ? <VolumeX size={18} aria-hidden='true' /> : <Volume2 size={18} aria-hidden='true' />}
            </button>
            <button type='button' className='wb-icon' onClick={reset} aria-label='Start again' title='Start again'><RotateCcw size={18} aria-hidden='true' /></button>
          </div>
        </div>
        <div className='wb-body'>
          <div className='wb-boxes' role='group' aria-label='Sound boxes'>
            {boxes.map((id, index) => (
              <button key={index} type='button' className='wb-box' disabled={!id} onClick={() => remove(index)} aria-label={id ? `Box ${index + 1}: ${id}. Send it back` : `Box ${index + 1}: empty`}>
                {id ? <Tile id={id} className='wb-placed' /> : <span className='wb-dot' aria-hidden='true' />}
              </button>
            ))}
          </div>
          {state !== 'built' && <div className='wb-tray' role='group' aria-label='Letter tiles'>
            {TILES.map(({ id }) => (
              <span key={id} className='wb-slot'>
                {!boxes.includes(id) && (
                  <button type='button' className='wb-tile-button' onClick={() => place(id)} aria-label={`Tile ${id}`}>
                    <Tile id={id} aria-hidden='true' />
                  </button>
                )}
              </span>
            ))}
          </div>}
          <p className={`wb-message ${state === 'built' ? 'is-built' : ''}`} role='status'>{message}</p>
          {state === 'built' && <button type='button' className='wb-again' onClick={reset}>Build it again</button>}
        </div>
        <p className='wb-foot'>
          <span className='wb-foot-icons' aria-hidden='true'><Laptop size={19} /><Tablet size={19} /><Smartphone size={19} /></span>
          <span>Works on a laptop, iPad or phone. <span className='whitespace-nowrap'>Nothing to download.</span></span>
        </p>
      </section>
    </div>
  );
}
