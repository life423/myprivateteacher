import LessonJoinForm from './LessonJoinForm.jsx';
import LessonPreview from './LessonPreview.jsx';
import LessonDemoDialog from './LessonDemoDialog.jsx';
import LessonWalkthrough from './LessonWalkthrough.jsx';
import LandingDialog from './LandingDialog.jsx';
import { useEffect, useRef, useState } from 'react';
import { ArrowRight, Check, PlayCircle } from 'lucide-react';
import { Link } from '../router.jsx';
import SiteHeader from './SiteHeader.jsx';
import LetterTile from './LetterTile.jsx';
import SiteFooter from './SiteFooter.jsx';
import GamesSpotlight from './GamesSpotlight.jsx';
import { buttonClass, sectionLabel } from './ui.js';
import './landing.css';

// The public home page: what My Private Teacher is, for the tutors who teach with it, with a
// quick way in for students who already have a lesson code.
const START = '/whiteboard/teach'; // free during early access: sign in with Google, then teach

// A tick list. Teal checks mean "included", so they never compete with the main button.
function Ticks({ items, className = '' }) {
  return (
    <ul className={`flex flex-col gap-2 ${className}`}>
      {items.map((item) => (
        <li key={item} className='flex items-start gap-3'>
          <span className='mt-0.5 flex h-[22px] w-[22px] shrink-0 items-center justify-center rounded-full bg-good-soft text-good'>
            <Check className='h-3.5 w-3.5' strokeWidth={3} aria-hidden='true' />
          </span>
          {item}
        </li>
      ))}
    </ul>
  );
}

// Your camera in a lesson: a simple drawing, not a photo, so it reads as "you". It sits on the
// board's right edge beside the sound boxes, and is left out on phones where there is no room.
function TutorTile() {
  return (
    <div className='lp-video absolute -right-3 top-[24%] z-10 hidden aspect-[4/3] w-[112px] overflow-hidden rounded-[18px] border-[3px] border-white bg-gradient-to-br from-violet-300 to-violet-600 shadow-[0_18px_36px_-14px_rgba(15,23,42,0.45)] sm:block lg:-right-4 lg:w-[104px] xl:-right-11 xl:w-[136px]' aria-hidden='true'>
      <svg viewBox='0 0 160 120' className='h-full w-full'>
        <circle cx='80' cy='54' r='22' fill='#fde68a' />
        <path d='M58 48c2-16 42-18 44 0-6-6-14-10-22-10s-16 4-22 10z' fill='#3b2a1a' />
        <rect x='44' y='82' width='72' height='50' rx='30' fill='#047857' />
        <circle cx='72' cy='54' r='2.4' fill='#1e293b' />
        <circle cx='88' cy='54' r='2.4' fill='#1e293b' />
        <path d='M73 63q7 5 14 0' stroke='#1e293b' strokeWidth='2' fill='none' strokeLinecap='round' />
      </svg>
      <span className='absolute bottom-1.5 left-2 rounded-md bg-slate-900/60 px-1.5 py-0.5 text-[11px] font-semibold text-white'>You</span>
    </div>
  );
}

export default function LandingPage() {
  const [demoOpen, setDemoOpen] = useState(false);
  const [joinOpen, setJoinOpen] = useState(false);
  const demoTriggerRef = useRef(null);
  const joinReturnRef = useRef(null);
  const joinFormRef = useRef(null);
  const openJoin = (returnTo) => {
    joinReturnRef.current = returnTo;
    setJoinOpen(true);
  };
  useEffect(() => {
    if (window.location.hash === '#join-lesson') setJoinOpen(true);
  }, []);
  return (
    <div className='min-h-dvh bg-white text-ink'>
      <SiteHeader current='home' onJoin={openJoin} />

      <main>
        {/* Hero: one main action (start teaching), one neutral one (the demo), and the live preview. */}
        <section className='desk-dots bg-paper pb-section pt-10 sm:pt-14 lg:pt-20'>
          <div className='mx-auto grid max-w-6xl grid-cols-1 items-center gap-6 px-4 sm:gap-12 sm:px-6 lg:grid-cols-2 lg:gap-16'>
            <div className='min-w-0 max-sm:text-left sm:max-lg:mx-auto sm:max-lg:max-w-2xl sm:max-lg:text-center'>
              <p className={sectionLabel}>Built for dyslexia tutors</p>
              <h1 className='writing-lines mt-3 font-head text-display font-bold sm:max-lg:mx-auto'>
                A live lesson workspace for{' '}
                <span className='bg-[linear-gradient(transparent_62%,theme(colors.mark.DEFAULT)_62%,theme(colors.mark.DEFAULT)_92%,transparent_92%)] box-decoration-clone px-0.5'>structured literacy</span>
              </h1>
              <p className='mt-4 max-w-xl text-lg leading-relaxed text-slate-600 sm:text-xl sm:max-lg:mx-auto'>
                Teach phonics, spelling and reading in one shared, interactive space with tools made for dyslexia instruction.
              </p>
              <Ticks
                className='mt-6 text-slate-600 sm:max-lg:flex-row sm:max-lg:flex-wrap sm:max-lg:justify-center sm:max-lg:gap-x-6'
                items={['Live whiteboard with video', 'Letter tiles, sound boxes and reading games', 'Bring your own worksheets and pictures']}
              />
              <div className='mt-8 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:max-lg:justify-center'>
                <Link to={START} className={buttonClass('primary')}>
                  Start teaching free <ArrowRight className='h-5 w-5 shrink-0' aria-hidden='true' />
                </Link>
                <button ref={demoTriggerRef} type='button' onClick={() => setDemoOpen(true)} className={buttonClass('neutral')}>
                  <PlayCircle className='h-5 w-5 shrink-0' aria-hidden='true' /> Watch the 30-second demo
                </button>
              </div>
              <p className='mt-3 text-[13px] leading-5 text-slate-600'>Free for tutors and students during early access · Sign in with Google</p>
            </div>
            {/* The practice board, with your video tile on its right edge, as in a live lesson. */}
            <div className='lp-desk relative min-w-0 sm:max-lg:mx-auto sm:max-lg:w-full sm:max-lg:max-w-2xl'>
              <TutorTile />
              <span className='pointer-events-none absolute -left-4 top-[48%] z-10 hidden items-center gap-2 rounded-full border border-slate-200 bg-white py-2 pl-2.5 pr-3.5 text-[13px] font-semibold shadow-[0_10px_24px_-12px_rgba(15,23,42,0.3)] xl:flex' aria-hidden='true'>
                <LetterTile className='text-[13px]'>b</LetterTile> Letter tiles
              </span>
              <LessonPreview />
            </div>
          </div>
        </section>

        <div data-landing-chapters>
          <LessonWalkthrough />

          <GamesSpotlight />

          {/* Closing band: what it costs (nothing, for now) and the one thing to do next. */}
          <section id='free' aria-labelledby='free-title' data-landing-chapter className='scroll-mt-20 bg-deep py-section text-deep-text'>
            <div className='mx-auto grid max-w-6xl items-center gap-12 px-4 sm:px-6 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:gap-16'>
              <div className='min-w-0'>
                <p className='text-sm font-semibold text-deep-muted'>Early access</p>
                <h2 id='free-title' className='mt-3 font-head text-title font-bold text-white'>Free while we build it with tutors</h2>
                <p className='mt-4 max-w-md text-lg leading-relaxed'>
                  My Private Teacher is free for tutors and students during early access. Sign in with Google and teach your first lesson today.
                </p>
              </div>
              <div className='min-w-0 rounded-[28px] bg-white p-6 text-ink shadow-[0_30px_60px_-20px_rgba(0,0,0,0.5)] sm:p-8 lg:p-10'>
                <h3 className='font-head text-xl font-semibold'>Everything is included</h3>
                <Ticks
                  className='mt-6 text-base text-slate-700'
                  items={['Unlimited lessons', 'All whiteboard tools', 'Every reading game', 'Use your own worksheets and pictures', 'Students join with a code, no accounts']}
                />
                <Link to={START} className={`${buttonClass('primary')} mt-8 w-full`}>
                  Start teaching free <ArrowRight className='h-5 w-5 shrink-0' aria-hidden='true' />
                </Link>
                <p className='mt-3 text-center text-[13px] text-slate-600'>Tutors sign in with Google. Students join free with a lesson code.</p>
              </div>
            </div>
          </section>
        </div>
      </main>

      <SiteFooter />
      <LessonDemoDialog open={demoOpen} onClose={() => setDemoOpen(false)} returnFocusRef={demoTriggerRef} />
      <LandingDialog open={joinOpen} onClose={() => setJoinOpen(false)} onOpen={() => joinFormRef.current?.open()} returnFocusRef={joinReturnRef} title='Join a lesson' keepMounted>
        <div className='p-4 sm:p-5'><LessonJoinForm ref={joinFormRef} onDismiss={() => setJoinOpen(false)} inDialog /></div>
      </LandingDialog>
    </div>
  );
}
