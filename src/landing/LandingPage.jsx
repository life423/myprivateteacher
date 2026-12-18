import LessonJoinForm from './LessonJoinForm.jsx';
import LessonDemoDialog from './LessonDemoDialog.jsx';
import LessonStory from './LessonStory.jsx';
import RecentlyShipped from './RecentlyShipped.jsx';
import StickyStart from './StickyStart.jsx';
import WordBuild from './WordBuild.jsx';
import LandingDialog from './LandingDialog.jsx';
import { useEffect, useRef, useState } from 'react';
import { ArrowRight, Check, KeyRound, Laptop, PlayCircle, Smartphone, Tablet } from 'lucide-react';
import { Link } from '../router.jsx';
import SiteHeader from './SiteHeader.jsx';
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
        {/* Hero: the promise, one main action, then the visitor builds a word the way a student does. */}
        <section className='desk-dots bg-paper pb-section pt-10 sm:pt-14 lg:pt-16'>
          <div className='mx-auto max-w-6xl px-4 text-center sm:px-6'>
            <p className={sectionLabel}>Built for dyslexia tutors</p>
            <h1 className='writing-lines mx-auto mt-3 font-head text-display font-bold'>
              Teach the sounds.{' '}
              <span className='bg-[linear-gradient(transparent_62%,theme(colors.mark.DEFAULT)_62%,theme(colors.mark.DEFAULT)_92%,transparent_92%)] box-decoration-clone px-0.5'>Build the word.</span>
            </h1>
            <p className='mx-auto mt-5 max-w-2xl text-lg leading-relaxed text-slate-600 sm:text-xl'>
              A live lesson space for structured literacy. You and your student share letter tiles, sound boxes, video and reading games, in real time.
            </p>
            <div className='mt-8 flex flex-col justify-center gap-3 sm:flex-row'>
              <Link to={START} data-hero-start className={buttonClass('primary')}>
                Start teaching free <ArrowRight className='h-5 w-5 shrink-0' aria-hidden='true' />
              </Link>
              <button ref={demoTriggerRef} type='button' onClick={() => setDemoOpen(true)} className={buttonClass('neutral')}>
                <PlayCircle className='h-5 w-5 shrink-0' aria-hidden='true' /> Watch the 30-second demo
              </button>
            </div>
            <p className='mt-3 text-[13px] leading-5 text-slate-600'>Free for tutors and students during early access · Sign in with Google</p>
            {/* Students: one quiet line under the tutor's actions, next to the header's amber button. */}
            <p className='mt-4 flex flex-wrap items-center justify-center gap-x-2 text-[15px] text-slate-700'>
              <span>Joining as a student?</span>
              <button type='button' onClick={(event) => openJoin(event.currentTarget)}
                className='inline-flex min-h-11 items-center gap-1.5 rounded-lg px-1 font-semibold text-ink underline decoration-tile-vowel-edge decoration-2 underline-offset-[5px] hover:decoration-[3px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-600'>
                <KeyRound className='h-4 w-4 text-tile-vowel-edge' aria-hidden='true' /> Enter your lesson code
              </button>
            </p>
            <div className='mx-auto mt-10 max-w-3xl text-left sm:mt-12'>
              <WordBuild />
            </div>
            <p className='mx-auto mt-6 flex max-w-xl flex-wrap items-center justify-center gap-x-3 gap-y-1 text-base text-slate-600'>
              <span className='flex items-center gap-1.5 text-slate-500' aria-hidden='true'><Laptop className='h-5 w-5' /><Tablet className='h-5 w-5' /><Smartphone className='h-5 w-5' /></span>
              <span>Any device to any device: laptop, iPad or phone. Nothing to download.</span>
            </p>
          </div>
        </section>

        <div data-landing-chapters>
          <LessonStory />

          <GamesSpotlight />

          <RecentlyShipped />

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
      <StickyStart to={START} />
      <LessonDemoDialog open={demoOpen} onClose={() => setDemoOpen(false)} returnFocusRef={demoTriggerRef} />
      <LandingDialog open={joinOpen} onClose={() => setJoinOpen(false)} onOpen={() => joinFormRef.current?.open()} returnFocusRef={joinReturnRef} title='Join a lesson' keepMounted>
        <div className='p-4 sm:p-5'><LessonJoinForm ref={joinFormRef} /></div>
      </LandingDialog>
    </div>
  );
}
