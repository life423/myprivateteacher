import { Gamepad2 } from 'lucide-react';
import LetterTile from '../landing/LetterTile.jsx';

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
      <div className={`${frame} bg-rose-50`} aria-hidden='true'>
        <svg viewBox='0 0 120 60' className={small ? 'h-14' : 'h-20'}>
          <path d='M10 30 Q60 -4 110 30 Q60 64 10 30 Z' fill='#f9a8b4' stroke='#be123c' strokeWidth='3' />
          <path d='M22 30 Q60 18 98 30 Q60 42 22 30 Z' fill='#7f1d1d' />
          <rect x='42' y='22' width='36' height='7' rx='2' fill='#fff' />
        </svg>
        <LetterTile>m</LetterTile>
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
