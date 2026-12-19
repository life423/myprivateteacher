import { Gamepad2 } from 'lucide-react';
import LetterTile from '../landing/LetterTile.jsx';
import { ArticulationCardFrame } from '../articulation/ArticulationCard.jsx';
import { ARTICULATION_CARDS, cardSoundLine } from '../data/articulationCards.js';

// The real Lip Popper card from the app, with its small (360px) photo so the page stays light.
const LIP_POPPER = ARTICULATION_CARDS.find((card) => card.id === 'bilabial-closed');
const PHONE_PHOTOS = import.meta.glob('../assets/articulation/photos/small-360/*.webp', { eager: true, query: '?url', import: 'default' });
const DIAGRAMS = import.meta.glob('../assets/articulation/bilabial-closed.svg', { eager: true, query: '?url', import: 'default' });
const LIP_PHOTO = PHONE_PHOTOS[`../assets/articulation/photos/small-360/${LIP_POPPER.frontPhotoKey}.webp`];
const LIP_DIAGRAM = DIAGRAMS['../assets/articulation/bilabial-closed.svg'];

// A small picture of each tool for the cards on /tools and under each tool page, drawn in HTML
// with the real tile colors so it stays sharp at any size.
export default function ToolArt({ id, small = false }) {
  const size = small ? 'h-24 text-xl' : 'h-36 text-3xl sm:h-40';
  const frame = `flex ${size} items-center justify-center gap-2 rounded-2xl`;
  if (id === 'sound-boxes') {
    return (
      <div className={`${frame} bg-paper`} aria-hidden='true'>
        {['sh', 'i', 'p'].map((part, index) => (
          <span key={part} className='site-art-box'>{index < 2 ? <LetterTile kind={part === 'i' ? 'vowel' : 'consonant'}>{part}</LetterTile> : <span className='site-art-dot' />}</span>
        ))}
      </div>
    );
  }
  if (id === 'letter-tiles') {
    return (
      <div className={`${frame} bg-tint ${small ? '!gap-1 !text-base' : 'max-sm:!gap-1 max-sm:!text-xl'}`} aria-hidden='true'>
        <LetterTile>c</LetterTile><LetterTile kind='vowel'>a</LetterTile><LetterTile>t</LetterTile>
        <span className='px-1 text-slate-400'>→</span>
        <LetterTile className='ring-2 ring-violet-400 ring-offset-2'>s</LetterTile><LetterTile kind='vowel'>a</LetterTile><LetterTile>t</LetterTile>
      </div>
    );
  }
  if (id === 'mouth-pictures') {
    return (
      <div className={`${frame} bg-rose-50 ${small ? '!gap-2 !text-base' : '!gap-4 max-sm:!text-2xl'}`} aria-hidden='true'>
        <ArticulationCardFrame
          title={LIP_POPPER.title}
          instruction={LIP_POPPER.instruction}
          soundText={cardSoundLine(LIP_POPPER)}
          photo={LIP_PHOTO}
          diagram={LIP_DIAGRAM}
          className={`${small ? 'h-20 w-20' : 'h-28 w-28 sm:h-32 sm:w-32'} shrink-0 drop-shadow-sm`}
        />
        <span className='flex gap-1'><LetterTile>p</LetterTile><LetterTile>b</LetterTile><LetterTile>m</LetterTile></span>
      </div>
    );
  }
  if (id === 'phonics-whiteboard') {
    return (
      <div className={`${frame} site-art-lines bg-white`} aria-hidden='true'>
        <svg viewBox='0 0 110 60' className={small ? 'h-14' : 'h-20'} fill='none' stroke='#1d4ed8' strokeWidth='4' strokeLinecap='round' strokeLinejoin='round'>
          <path d='M14 14 V50 M14 34 Q24 24 32 34 V50' />
          <path d='M62 36 Q50 30 46 40 Q46 50 56 50 Q64 50 64 40 V34 V50' />
          <path d='M88 22 V48 Q88 52 94 50 M80 32 H98' stroke='#be123c' />
        </svg>
      </div>
    );
  }
  return (
    <div className={`${frame} bg-amber-50 text-amber-700`} aria-hidden='true'>
      <Gamepad2 className={small ? 'h-10 w-10' : 'h-14 w-14'} />
    </div>
  );
}
