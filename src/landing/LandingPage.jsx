import LessonJoinForm from './LessonJoinForm.jsx';
import LessonDemoDialog from './LessonDemoDialog.jsx';
import LessonStory from './LessonStory.jsx';
import RecentlyShipped from './RecentlyShipped.jsx';
import StickyStart from './StickyStart.jsx';
import ClosingCta from './ClosingCta.jsx';
import WordBuild from './WordBuild.jsx';
import SoundFaces from './SoundFaces.jsx';
import TogetherBand from './TogetherBand.jsx';
import LandingDialog from './LandingDialog.jsx';
import { useEffect, useRef, useState } from 'react';
import { ArrowRight, PlayCircle } from 'lucide-react';
import { Link } from '../router.jsx';
import SiteHeader from './SiteHeader.jsx';
import SiteFooter from './SiteFooter.jsx';
import GamesSpotlight from './GamesSpotlight.jsx';
import { focusRing, sectionLabel } from './ui.js';
import './landing.css';

// The public home page: what My Private Teacher is, for the tutors who teach with it, with a
// quick way in for students who already have a lesson code.
const START = '/whiteboard/teach'; // free during early access: sign in with Google, then teach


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
              <Link to={START} data-hero-start className={`tile-go tile-go-md ${focusRing}`}>
                Start teaching free <ArrowRight className='tile-arrow h-5 w-5 shrink-0' aria-hidden='true' />
              </Link>
              <button ref={demoTriggerRef} type='button' onClick={() => setDemoOpen(true)} className={`tile-quiet ${focusRing}`}>
                <PlayCircle className='h-5 w-5 shrink-0' aria-hidden='true' /> Watch the 30-second demo
              </button>
            </div>
            <p className='mt-6 text-sm leading-5 text-slate-600'>Free for tutors and students during early access · Sign in with Google</p>
            {/* Students: type the lesson code right here, under the tutor's actions. The header's
                gold button opens the same form from anywhere on the page. */}
            <div className='mt-6 flex justify-center'><LessonJoinForm variant='strip' /></div>
            <div className='mx-auto mt-12 max-w-3xl text-left sm:mt-16'>
              <WordBuild />
            </div>
          </div>
        </section>

        <div data-landing-chapters>
          <TogetherBand />

          <LessonStory />

          <SoundFaces />

          <GamesSpotlight />

          <RecentlyShipped />

          {/* Closing band: what it costs (nothing, for now) and the one thing to do next. */}
          <ClosingCta id='free' />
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
