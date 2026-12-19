import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import WorksheetInk from './WorksheetInk.jsx';
import { ChevronLeft, ChevronRight, Crosshair, Eraser, Lock, Unlock, Maximize2, Minimize2, Wand2, X } from 'lucide-react';

// The worksheet page both people read together. The tutor leads: where the page is scrolled to
// travels as a fraction of the page (screens differ in size, pixels would not line up), and the
// student's page follows. The student may scroll on their own only when the tutor allows it;
// then "Back to tutor" returns them, and the tutor's "Bring student here" does it for them.
const button = 'inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center gap-1.5 rounded-xl px-2.5 text-sm font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-violet-600 disabled:opacity-40';
const plain = `${button} text-slate-700 hover:bg-slate-100`;
const pressed = `${button} bg-violet-100 text-violet-800`;
const SEND_EVERY_MS = 80;

const fraction = (element) => {
  const room = element.scrollHeight - element.clientHeight;
  return room > 0 ? element.scrollTop / room : 0;
};

export default function WorksheetView({ tutor = false, sheet, src, title, pages = [], onChange, onMagicSelect, onClose, ink = null }) {
  const scroller = useRef(null);
  const programmatic = useRef(false);
  const timer = useRef(null);
  const latest = useRef(sheet);
  latest.current = sheet;
  const [following, setFollowing] = useState(true);
  const index = pages.findIndex((page) => page.id === sheet.pic);

  // A new page, or the tutor bringing the student back, puts the student on the tutor's place.
  useEffect(() => { setFollowing(true); }, [sheet.pic, sheet.n]);
  useEffect(() => { if (!sheet.free) setFollowing(true); }, [sheet.free]);

  const jump = (y) => {
    const element = scroller.current;
    if (!element) return;
    const top = Math.round(y * Math.max(0, element.scrollHeight - element.clientHeight));
    if (Math.abs(element.scrollTop - top) < 2) return;
    programmatic.current = true;
    element.scrollTop = top;
    requestAnimationFrame(() => { programmatic.current = false; });
  };
  useLayoutEffect(() => {
    if (tutor || following) jump(tutor ? latest.current.y : sheet.y);
  }, [tutor, following, sheet.y, sheet.pic, sheet.n]);
  // The page's size changes with the divider, a rotation or the picture loading.
  useEffect(() => {
    const element = scroller.current;
    if (!element) return undefined;
    const observer = new ResizeObserver(() => { if (tutor || following) jump(latest.current.y); });
    observer.observe(element);
    if (element.firstElementChild) observer.observe(element.firstElementChild);
    return () => observer.disconnect();
  }, [tutor, following]);
  useEffect(() => () => clearTimeout(timer.current), []);

  const scrolled = () => {
    const element = scroller.current;
    if (!element || programmatic.current) return;
    if (tutor) {
      if (timer.current) return;
      timer.current = setTimeout(() => {
        timer.current = null;
        if (scroller.current) onChange?.({ y: fraction(scroller.current) });
      }, SEND_EVERY_MS);
    } else if (sheet.free) setFollowing(false);
  };

  const locked = !tutor && !sheet.free;
  const turn = (step) => { const next = pages[index + step]; if (next) onChange?.({ pic: next.id, y: 0 }); };

  return <section data-worksheet-view={tutor ? 'tutor' : 'student'} aria-label='Shared worksheet'
    className='flex h-full min-h-0 w-full min-w-0 flex-col overflow-hidden rounded-2xl bg-white shadow ring-1 ring-violet-200'>
    <div className='flex shrink-0 flex-wrap items-center gap-1 border-b border-violet-100 bg-white px-1.5 py-1'>
      {tutor && pages.length > 1 && <button type='button' aria-label='Previous page' className={plain} disabled={index <= 0} onClick={() => turn(-1)}><ChevronLeft className='h-5 w-5' aria-hidden='true' /></button>}
      <h2 className='min-w-24 flex-1 truncate px-1 text-sm font-bold text-slate-800' title={title}>{title || 'Worksheet'}</h2>
      {tutor && pages.length > 1 && <button type='button' aria-label='Next page' className={plain} disabled={index < 0 || index >= pages.length - 1} onClick={() => turn(1)}><ChevronRight className='h-5 w-5' aria-hidden='true' /></button>}
      {tutor ? <>
        {/* Says what the student's screen does now; pressing switches it. */}
        <button type='button' data-student-scroll={sheet.free ? 'free' : 'follow'} aria-pressed={sheet.free}
          aria-label={sheet.free ? 'Student can scroll on their own. Press to make them follow you' : 'Student follows your scrolling. Press to let them scroll on their own'}
          title={sheet.free ? 'Your student can scroll on their own. Click to make their page follow yours again.' : 'Your student’s page follows yours as you scroll. Click to let them scroll on their own.'}
          className={sheet.free ? pressed : plain} onClick={() => onChange?.({ free: !sheet.free })}>
          {sheet.free ? <Unlock className='h-4 w-4' aria-hidden='true' /> : <Lock className='h-4 w-4' aria-hidden='true' />}
          <span className='hidden lg:inline'>{sheet.free ? 'Student scrolls freely' : 'Student follows you'}</span>
        </button>
        {sheet.free && <button type='button' title='Bring the student to where you are' className={plain} onClick={() => onChange?.({ n: (sheet.n || 0) + 1, y: scroller.current ? fraction(scroller.current) : sheet.y })}>
          <Crosshair className='h-4 w-4' aria-hidden='true' /><span className='hidden xl:inline'>Bring student here</span>
        </button>}
        {onMagicSelect && <button type='button' title='Pull parts of this page onto the board' className={plain} onClick={onMagicSelect}>
          <Wand2 className='h-4 w-4' aria-hidden='true' /><span className='hidden lg:inline'>Magic select</span>
        </button>}
        {ink?.strokes?.length > 0 && <button type='button' data-clear-ink title='Rub out all the writing on this page, yours and your student’s' className={plain} onClick={ink.onClear}>
          <Eraser className='h-4 w-4' aria-hidden='true' /><span className='hidden xl:inline'>Clear writing</span>
        </button>}
        <span className='mx-0.5 h-6 w-px shrink-0 bg-slate-200' aria-hidden='true' />
        {/* One toggle, always labelled: Full view takes the board away on both screens, and
            the same button, in the same place, brings it back. */}
        <button type='button' data-full-view-toggle aria-pressed={sheet.mode === 'full'}
          title={sheet.mode === 'full' ? 'Bring the whiteboard back, with the worksheet beside it' : 'Worksheet instead of the board, on both screens'}
          className={sheet.mode === 'full' ? pressed : plain} onClick={() => onChange?.({ mode: sheet.mode === 'full' ? 'side' : 'full' })}>
          {sheet.mode === 'full' ? <Minimize2 className='h-4 w-4' aria-hidden='true' /> : <Maximize2 className='h-4 w-4' aria-hidden='true' />}
          <span>{sheet.mode === 'full' ? 'Exit full view' : 'Full view'}</span>
        </button>
        <button type='button' aria-label='Stop sharing the worksheet' title='Close the worksheet on both screens. It stays in your Sheets.'
          className={`${button} text-rose-700 hover:bg-rose-50 hover:text-rose-800`} onClick={onClose}>
          <X className='h-4 w-4' aria-hidden='true' /><span className='hidden sm:inline'>Stop sharing</span>
        </button>
      </> : following
        ? <span data-worksheet-following className='shrink-0 rounded-full bg-sky-50 px-2.5 py-1 text-xs font-bold text-sky-800'>Following your tutor</span>
        : <button type='button' data-worksheet-back className={`${button} bg-sky-600 text-white hover:bg-sky-700`} onClick={() => setFollowing(true)}>Back to tutor</button>}
    </div>
    <div ref={scroller} onScroll={scrolled} data-worksheet-scroll
      className={`min-h-0 flex-1 bg-slate-100 p-2 sm:p-3 ${locked ? 'overflow-hidden touch-none' : 'overflow-y-auto overscroll-contain'}`}>
      {src ? <WorksheetInk {...(ink || {})} me={tutor ? 'tutor' : 'student'} canWrite={Boolean(ink?.canWrite)}>
        <img src={src} alt={title || 'Worksheet page'} draggable={false} className='block w-full select-none bg-white shadow' />
      </WorksheetInk>
        : <p role='status' className='p-6 text-center text-sm text-slate-600'>Loading the worksheet…</p>}
    </div>
  </section>;
}
