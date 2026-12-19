import { useEffect, useRef, useState } from 'react';
import { ChevronDown, Copy, FileText, Fish, Ship, Video } from 'lucide-react';
import LetterTile from './LetterTile.jsx';
import CameraTile from './CameraTile.jsx';
import { sectionLabel } from './ui.js';

// "How a lesson works": one sample lesson told in four steps. On wide screens the board stays
// put beside the steps and changes as each step reaches the middle of the screen; on phones each
// step shows its own board. Drawn in HTML with the real tile colours, so it stays sharp.

// A word as letter tiles, one tile per spelling of a sound: [['sh'], ['i', 'vowel'], ['p']].
function Word({ parts, className = '' }) {
  return <span className={`inline-flex gap-[0.12em] ${className}`}>{parts.map(([text, kind], index) => <LetterTile key={index} kind={kind}>{text}</LetterTile>)}</span>;
}
const SHIP = [['sh'], ['i', 'vowel'], ['p']];
const CHIP = [['ch'], ['i', 'vowel'], ['p']];
const CHOP = [['ch'], ['o', 'vowel'], ['p']];
const SHOP = [['sh'], ['o', 'vowel'], ['p']];

function Board({ children, code = true }) {
  return (
    <div className='ls-board'>
      <div className='ls-bar'>
        <span>Lesson · sh</span>
        {code && <span className='ls-code-chip'>4821</span>}
      </div>
      <div className='ls-stage'>{children}</div>
    </div>
  );
}

function PrepareFrame() {
  return (
    <Board code={false}>
      <p className='ls-caption'>Today's words</p>
      <div className='flex flex-wrap justify-center gap-3 text-2xl sm:text-3xl'><Word parts={SHIP} /><Word parts={SHOP} /><Word parts={CHIP} /></div>
      <p className='ls-caption mt-6'>Pictures and worksheets</p>
      <div className='grid w-full max-w-sm grid-cols-3 gap-3'>
        <span className='ls-card'><Ship className='h-8 w-8 text-sky-700' aria-hidden='true' />ship</span>
        <span className='ls-card'><Fish className='h-8 w-8 text-amber-600' aria-hidden='true' />fish</span>
        <span className='ls-card'><FileText className='h-8 w-8 text-slate-500' aria-hidden='true' />Your PDF</span>
      </div>
    </Board>
  );
}

function ShareFrame() {
  return (
    <Board code={false}>
      <p className='ls-caption'>Your lesson code</p>
      <div className='flex gap-2 text-4xl sm:text-5xl'>{['4', '8', '2', '1'].map((digit) => <LetterTile key={digit}>{digit}</LetterTile>)}</div>
      <span className='ls-pill mt-4'><Copy className='h-4 w-4' aria-hidden='true' /> Copy lesson link</span>
      <div className='ls-toast mt-6'>
        <CameraTile className='ls-toast-cam' initials='M' label='' tone='student' />
        <span><b>Maya joined</b><br /><span className='text-slate-500'>from her tablet, no account</span></span>
      </div>
    </Board>
  );
}

function TeachFrame() {
  const screen = (who, cursor) => (
    <div className={`ls-screen ${who === 'tablet' ? 'is-tablet' : ''}`}>
      <span className='ls-screen-label'>{who === 'tablet' ? "Maya's tablet" : 'Your laptop'}</span>
      <div className='ls-boxes text-xl sm:text-2xl'>
        <span className='ls-box'><LetterTile>sh</LetterTile></span>
        <span className='ls-box'><LetterTile kind='vowel'>i</LetterTile></span>
        <span className='ls-box ls-target' />
      </div>
      <div className='ls-tray text-xl sm:text-2xl'><LetterTile className='ls-moving'>p</LetterTile></div>
      {cursor && <span className='ls-cursor'>Maya</span>}
    </div>
  );
  return (
    <Board>
      <div className='grid w-full grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)] items-center gap-3'>
        {screen('laptop', false)}
        {screen('tablet', true)}
      </div>
      <p className='ls-caption mt-5 flex items-center gap-2'><Video className='h-4 w-4' aria-hidden='true' /> Video beside the board, on both screens</p>
    </Board>
  );
}

function PracticeFrame() {
  return (
    <Board>
      <p className='ls-caption'>Word Ladder: change one sound</p>
      <div className='flex flex-col items-center gap-2 text-2xl sm:text-3xl'>
        <Word parts={SHIP} />
        <span className='ls-rung' aria-hidden='true'>sh → ch</span>
        <Word parts={CHIP} />
        <span className='ls-rung' aria-hidden='true'>i → o</span>
        <Word parts={CHOP} className='ls-ladder-new' />
      </div>
      <span className='ls-pill mt-5 border-emerald-200 bg-emerald-50 text-emerald-800'>Free to play again at home</span>
    </Board>
  );
}

const STEPS = [
  { title: 'Plan the lesson', text: 'Pick the words, picture cards and sound boxes for today, or bring a worksheet you already use.', points: ['Word lists, picture cards and sound boxes', 'Import a PDF worksheet and lift out just the parts you need'], Frame: PrepareFrame },
  { title: 'Share a four-digit code', text: 'Your student goes to myprivateteacher.com and types the code. No account and no download.', points: ['Laptop to laptop, iPad to laptop, or a phone', 'Or copy the lesson link and send that instead'], Frame: ShareFrame },
  { title: 'Teach on one board', text: 'You both move the same tiles, with video beside the board. When your student moves a tile, you see it straight away.', points: ['Tiles keep their sound colors on both screens', 'Video sits beside the board for both of you'], Frame: TeachFrame },
  { title: 'Finish with a reading game', text: 'Play Word Ladder or another game on the same board. Your student can play it again at home, free.', points: ['Word Ladder, Sound Bingo, Phoneme Pop and Alphabet Bridge', 'Word Ladder can be played again solo, free'], Frame: PracticeFrame },
];

// While the section is on screen, the open step moves on by itself every few seconds, so a
// visitor who only looks still sees the whole lesson. Hovering or focusing the steps pauses it,
// and picking a step stops it for good.
const AUTO_ADVANCE_MS = 6000;

function StepNumber({ index, active }) {
  return <LetterTile className='shrink-0 text-2xl' kind={active ? 'vowel' : 'consonant'} aria-hidden='true'>{index + 1}</LetterTile>;
}

export default function LessonStory() {
  const [active, setActive] = useState(0);
  const [inView, setInView] = useState(false);
  const [paused, setPaused] = useState(false);
  const [picked, setPicked] = useState(false);
  const scene = useRef(null);
  useEffect(() => {
    if (!('IntersectionObserver' in window) || !scene.current) return undefined;
    const observer = new IntersectionObserver(([entry]) => setInView(entry.isIntersecting), { threshold: 0.6 });
    observer.observe(scene.current);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    if (!inView || paused || picked || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
    const timer = setTimeout(() => setActive((step) => (step + 1) % STEPS.length), AUTO_ADVANCE_MS);
    return () => clearTimeout(timer);
  }, [active, inView, paused, picked]);
  const showStep = (index) => { setPicked(true); setActive(index); };

  return (
    <section id='features' aria-labelledby='story-title' data-landing-chapter className='scroll-mt-20 bg-white py-section'>
      <div id='how-it-works' className='mx-auto max-w-6xl scroll-mt-24 px-4 sm:px-6'>
        <div className='max-w-2xl'>
          <p className={sectionLabel}>How a lesson works</p>
          <h2 id='story-title' className='writing-lines mt-3 font-head text-title font-bold'>One lesson, start to finish</h2>
          <p className='mt-4 text-lg leading-relaxed text-slate-600'>Everything happens on one shared board, from planning to the last game.</p>
          <p className='mt-2 text-sm text-slate-500'>A sample lesson. Maya is an example student.</p>
        </div>

        {/* Phones and tablets: each step with its own board. */}
        <ol className='mt-12 flex flex-col gap-14 lg:hidden'>
          {STEPS.map(({ title, text, Frame }, index) => (
            <li key={title}>
              <Frame />
              <div className='mt-6 flex items-start gap-4'>
                <StepNumber index={index} active />
                <div>
                  <h3 className='font-head text-card font-semibold'>{title}</h3>
                  <p className='mt-2 max-w-md text-lg leading-relaxed text-slate-600'>{text}</p>
                </div>
              </div>
            </li>
          ))}
        </ol>

        {/* Wide screens: the steps open one at a time and the board beside them follows. */}
        <div ref={scene} className='mt-12 hidden grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)] items-center gap-16 lg:grid'>
          <div onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)} onFocus={() => setPaused(true)} onBlur={() => setPaused(false)}>
            <ol className='ls-rail'>
              {STEPS.map(({ title, text, points }, index) => (
                <li key={title} className={`ls-rail-step ${active === index ? 'is-active' : ''}`}>
                  <button type='button' onClick={() => showStep(index)} aria-expanded={active === index} className='flex w-full items-start gap-4 rounded-2xl text-left'>
                    <StepNumber index={index} active={active === index} />
                    <span className='min-w-0 flex-1'>
                      <span className='flex items-center justify-between gap-3'>
                        <span className='font-head text-card font-semibold'>{title}</span>
                        <span className='ls-rail-chevron' aria-hidden='true'><ChevronDown className='h-5 w-5' /></span>
                      </span>
                      <span className='ls-rail-detail'>
                        <span className='block min-h-0'>
                          <span className='mt-2 block text-lg leading-relaxed text-slate-600'>{text}</span>
                          <span className='mt-3 flex flex-col gap-1.5'>
                            {points.map((point) => <span key={point} className='ls-point'>{point}</span>)}
                          </span>
                        </span>
                      </span>
                    </span>
                  </button>
                </li>
              ))}
            </ol>
            <p className='ls-rail-hint'>Pick a step to see it on the board.</p>
          </div>
          <div aria-hidden='true'>
            <div className='relative'>
              {STEPS.map(({ title, Frame }, index) => <div key={title} className={`ls-frame ${active === index ? 'is-active' : ''}`}><Frame /></div>)}
            </div>
            <div className='ls-progress'>{STEPS.map(({ title }, index) => <span key={title} className={index <= active ? 'is-on' : ''} />)}</div>
          </div>
        </div>
      </div>
    </section>
  );
}
