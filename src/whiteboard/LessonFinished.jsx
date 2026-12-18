import { useEffect, useRef } from 'react';
import { Link } from '../router.jsx';
import '@fontsource-variable/lexend';

const dots = { backgroundImage: 'radial-gradient(#f3e3b5 1px, transparent 1.2px)', backgroundSize: '22px 22px' };

// The student's screen once the tutor ends the lesson. While the tutor can still teach again
// on the same code (waiting), the room goes straight back in when they do.
export default function LessonFinished({ waiting, onDone }) {
  const heading = useRef(null);
  useEffect(() => { heading.current?.focus({ preventScroll: true }); }, []);
  return (
    <main className='flex min-h-dvh items-center justify-center bg-amber-50 px-5 py-10 text-ink' style={dots}>
      <div className='flex w-full max-w-md flex-col items-center gap-7 text-center'>
        <svg width='96' height='96' viewBox='0 0 96 96' aria-hidden='true'>
          <circle cx='48' cy='48' r='44' fill='#fde68a' stroke='#d97706' strokeWidth='4' />
          <path d='M48 22l7.6 15.4 17 2.5-12.3 12 2.9 16.9L48 60.8 32.8 68.8l2.9-16.9-12.3-12 17-2.5z' fill='#fff' stroke='#d97706' strokeWidth='3' strokeLinejoin='round' />
        </svg>
        <div>
          <h1 ref={heading} tabIndex={-1} className='font-head text-[2.125rem] font-bold leading-tight tracking-tight focus:outline-none'>Lesson finished!</h1>
          <p className='mt-3 text-lg leading-relaxed text-slate-600'>
            {waiting ? 'Great work today.' : 'Your tutor has left the lesson. Great work today.'}
          </p>
        </div>
        <div className='flex w-full flex-col gap-3'>
          {waiting && (
            <p role='status' className='flex items-center justify-center gap-2 text-sm text-amber-900'>
              <span className='h-2 w-2 shrink-0 rounded-full bg-amber-600' aria-hidden='true' />
              If your tutor starts again, you’ll go right back in.
            </p>
          )}
          <Link to='/games' className='inline-flex min-h-[52px] items-center justify-center rounded-[14px] border border-amber-300 bg-white px-5 font-semibold text-amber-900 hover:border-amber-500 focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-[3px] focus-visible:outline-amber-600'>
            Play reading games
          </Link>
          <button type='button' onClick={onDone} className='min-h-11 rounded-xl px-4 text-sm font-semibold text-amber-900 underline decoration-amber-300 underline-offset-4 hover:decoration-amber-700 focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-amber-600'>
            Done
          </button>
        </div>
      </div>
    </main>
  );
}
