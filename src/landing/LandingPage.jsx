import LessonJoinForm from './LessonJoinForm.jsx';
import LessonDemoDialog from './LessonDemoDialog.jsx';
import LessonStory from './LessonStory.jsx';
import RecentlyShipped from './RecentlyShipped.jsx';
import StickyStart from './StickyStart.jsx';
import ClosingCta from './ClosingCta.jsx';
import WordBuild from './WordBuild.jsx';
import LandingDialog from './LandingDialog.jsx';
import { useEffect, useRef, useState } from 'react';
import { ArrowRight, KeyRound, Laptop, PlayCircle, Smartphone, Tablet } from 'lucide-react';
import { Link } from '../router.jsx';
import SiteHeader from './SiteHeader.jsx';
import SiteFooter from './SiteFooter.jsx';
import GamesSpotlight from './GamesSpotlight.jsx';
import { focusRing, sectionLabel } from './ui.js';
import { useAccount } from '../account/account.js';
import { DESK } from '../account/TeacherNav.jsx';
import './landing.css';

// The public home page: what My Private Teacher is, for the tutors who teach with it, with a
// quick way in for students who already have a lesson code.
const START = '/whiteboard/teach'; // free during early access: sign in with Google, then teach


export default function LandingPage() {
  const { tutor } = useAccount();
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
        <section className='desk-dots bg-paper pb-section pt-12 sm:pt-16 lg:pt-20'>
          <div className='mx-auto max-w-6xl px-4 text-center sm:px-6'>
            <p className={sectionLabel}>Built for dyslexia tutors</p>
            <h1 className='writing-lines mx-auto mt-4 font-head text-display font-bold'>
              Teach the sounds.{' '}
              <span className='bg-[linear-gradient(transparent_62%,theme(colors.mark.DEFAULT)_62%,theme(colors.mark.DEFAULT)_92%,transparent_92%)] box-decoration-clone px-0.5'>Build the word.</span>
            </h1>
            <p className='mx-auto mt-6 max-w-2xl text-lg leading-relaxed text-slate-600 sm:text-xl'>
              A live lesson space for structured literacy and Orton-Gillingham tutoring. You and your student share letter tiles, sound boxes, video and reading games, in real time.
            </p>
            <div className='mt-10 flex flex-col items-stretch justify-center gap-4 sm:flex-row sm:items-center sm:gap-6'>
              {/* Signed in, the hero's main button takes a tutor back to their desk. */}
              <Link to={tutor ? DESK.to : START} data-hero-start className={`tile-go tile-go-md ${focusRing}`}>
                {tutor ? `Go to ${DESK.label.toLowerCase()}` : 'Start teaching free'} <ArrowRight className='tile-arrow h-5 w-5 shrink-0' aria-hidden='true' />
              </Link>
              <button ref={demoTriggerRef} type='button' onClick={() => setDemoOpen(true)} className={`tile-quiet ${focusRing}`}>
                <PlayCircle className='h-5 w-5 shrink-0' aria-hidden='true' /> Watch the 30-second demo
              </button>
            </div>
            <p className='mt-6 text-sm leading-5 text-slate-600'>
              {tutor
                ? <>Signed in as {tutor.name || tutor.email} · Your lessons, calendar, invoices and reports</>
                : 'Free for tutors and students during early access · Sign in with Google'}
            </p>
            {/* Students: one quiet line under the tutor's actions, next to the header's amber button. */}
            <p className='mt-3 flex flex-wrap items-center justify-center gap-x-2 text-[15px] text-slate-700'>
              <span>Joining as a student?</span>
              <button type='button' onClick={(event) => openJoin(event.currentTarget)}
                className='inline-flex min-h-11 items-center gap-1.5 rounded-lg px-1 font-semibold text-ink underline decoration-tile-vowel-edge decoration-2 underline-offset-[5px] hover:decoration-[3px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-600'>
                <KeyRound className='h-4 w-4 text-tile-vowel-edge' aria-hidden='true' /> Enter your lesson code
              </button>
            </p>
            <div className='mx-auto mt-12 max-w-3xl text-left sm:mt-16'>
              <WordBuild />
            </div>
            <p className='mx-auto mt-8 flex max-w-xl flex-wrap items-center justify-center gap-x-3 gap-y-1 text-base text-slate-600'>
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
          <ClosingCta id='free' />
        </div>
      </main>

      <SiteFooter />
      <StickyStart to={tutor ? DESK.to : START} label={tutor ? `Go to ${DESK.label.toLowerCase()}` : undefined} />
      <LessonDemoDialog open={demoOpen} onClose={() => setDemoOpen(false)} returnFocusRef={demoTriggerRef} />
      <LandingDialog open={joinOpen} onClose={() => setJoinOpen(false)} onOpen={() => joinFormRef.current?.open()} returnFocusRef={joinReturnRef} title='Join a lesson' keepMounted>
        <div className='p-4 sm:p-5'><LessonJoinForm ref={joinFormRef} /></div>
      </LandingDialog>
    </div>
  );
}
