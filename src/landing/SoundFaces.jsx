import { useState } from 'react';
import { ArrowRight, Volume2 } from 'lucide-react';
import { Link } from '../router.jsx';
import { Band } from './blocks.jsx';
import LetterTile from './LetterTile.jsx';
import PhonemeArticulationCard from '../articulation/PhonemeArticulationCard.jsx';
import { phonemeArticulationById } from '../data/phonemeArticulation.js';
import { popSounds } from '../../shared/popSounds.js';
import { tileKind } from '../../shared/tiles.js';
import { useCueAudio } from './useCueAudio.js';
import { focusRing, sectionLabel, textLink } from './ui.js';

const START = '/whiteboard/teach';

// One word on a small board: tap a tile and its mouth card shows, as tapping a tile does in a
// lesson. A teaser of that feature on three sounds, not the mouth card library itself.
// "ship" has three sounds, and sh is one of them, so it is one tile (TEACHING.md).
// Tile colours come from the whiteboard's own rule, so sh is blue there and here.
export const WORD = [
  { text: 'sh', id: 'sh' },
  { text: 'i', id: 'short-i' },
  { text: 'p', id: 'p' },
].map((tile) => ({ ...tile, kind: tileKind(tile.text) }));

function Cta({ className = '' }) {
  return (
    <p className={`text-base leading-relaxed text-slate-700 ${className}`}>
      Every sound has its own mouth card inside the lesson.{' '}
      <Link to={START} className={`${textLink} inline-flex items-center gap-1`}>Start teaching free <ArrowRight className='h-4 w-4 shrink-0' aria-hidden='true' /></Link>
    </p>
  );
}

export default function SoundFaces() {
  const { play } = useCueAudio();
  const [id, setId] = useState(WORD[0].id);
  const card = phonemeArticulationById(id);
  const tap = (tile) => {
    setId(tile.id);
    if (popSounds[tile.id]) play(popSounds[tile.id]);
  };

  return (
    <Band tone='paper' aria-labelledby='faces-title' data-landing-chapter data-sound-faces
      inner='grid items-center gap-8 md:grid-cols-[minmax(0,1fr)_minmax(0,0.9fr)] lg:gap-14'>
      <div className='min-w-0'>
        <p className={sectionLabel}>Sound by sound</p>
        <h2 id='faces-title' className='writing-lines mt-3 font-head text-title font-bold'>Every sound has a face</h2>
        <p className='mt-4 text-lg leading-relaxed text-slate-700 sm:text-xl'>In a lesson, tap any tile on the board and its mouth card opens. Try it on <strong className='font-semibold text-ink'>ship</strong>.</p>
        <div className='mt-6 rounded-3xl border border-paper-edge bg-white p-5 shadow-[0_18px_40px_-28px_rgba(15,23,42,0.35)] sm:p-7'>
          <div className='flex justify-center gap-3 sm:gap-4' role='group' aria-label='The word ship, one tile per sound'>
            {WORD.map((tile) => {
              const on = tile.id === id;
              const each = phonemeArticulationById(tile.id);
              return (
                <span key={tile.id} className='grid h-24 w-20 place-items-center rounded-2xl border-2 border-slate-400 bg-white sm:h-28 sm:w-24'>
                  <button type='button' onClick={() => tap(tile)} aria-pressed={on} data-sound-tile={tile.id}
                    aria-label={`${tile.text}: show the mouth card for the ${each.title}`}
                    className={`grid min-h-16 min-w-16 place-items-center rounded-2xl p-1 transition-transform [-webkit-tap-highlight-color:transparent] active:translate-y-px motion-reduce:transition-none ${on ? 'ring-[3px] ring-violet-600 ring-offset-2' : '[@media(hover:hover)]:hover:-translate-y-0.5'} ${focusRing}`}>
                    <LetterTile kind={tile.kind} className='text-4xl sm:text-5xl'>{tile.text}</LetterTile>
                  </button>
                </span>
              );
            })}
          </div>
          <p className='mt-4 flex items-center justify-center gap-1.5 text-sm text-slate-600'>
            <Volume2 className='h-4 w-4 shrink-0' aria-hidden='true' /> 3 sounds, 3 tiles: sh is one sound
          </p>
        </div>
        <Cta className='mt-8 hidden md:block' />
      </div>
      <div className='mx-auto w-full max-w-[26rem] min-w-0'>
        <div aria-live='polite' data-sound-card={id}>
          <PhonemeArticulationCard card={card} className='h-auto w-full drop-shadow-xl' />
        </div>
        <Cta className='mt-6 md:hidden' />
      </div>
    </Band>
  );
}
