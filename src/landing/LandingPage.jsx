import LessonJoinForm from './LessonJoinForm.jsx';
import LessonPreview from './LessonPreview.jsx';
import LessonDemoDialog from './LessonDemoDialog.jsx';
import LessonWalkthrough from './LessonWalkthrough.jsx';
import LandingDialog from './LandingDialog.jsx';
import { useEffect, useRef, useState } from 'react';
import { ArrowRight, Check, PlayCircle, Users } from 'lucide-react';
import { Link } from '../router.jsx';
import SiteHeader from './SiteHeader.jsx';
import SiteFooter from './SiteFooter.jsx';
import GamesSpotlight from './GamesSpotlight.jsx';
import { useAccount } from '../account/account.js';

// The public home page: what My Private Teacher is, for the tutors who subscribe to it, with a
// quick way in for students who already have a lesson code.
const START = '/trial'; // a tutor starts the free trial: sign in, then Stripe Checkout

function Button({ to, kind = 'primary', compact = false, children, className = '' }) {
  const look =
    kind === 'primary'
      ? 'bg-violet-600 text-white shadow-lg shadow-violet-600/25 hover:bg-violet-700'
      : kind === 'demo'
        ? 'border border-violet-200 bg-violet-50 text-violet-800 hover:border-violet-400 hover:bg-violet-100'
        : 'border border-slate-300 bg-white text-slate-800 hover:border-violet-400 hover:text-violet-700';
  const size = compact ? 'gap-1.5 whitespace-nowrap px-2.5 text-sm sm:gap-2 sm:px-5 sm:text-base' : 'gap-2 px-5 text-base';
  return (
    <Link to={to} className={`inline-flex min-h-12 items-center justify-center rounded-xl py-3 font-semibold transition-colors focus-visible:outline focus-visible:outline-4 focus-visible:outline-offset-4 focus-visible:outline-violet-500 ${size} ${look} ${className}`}>
      {children}
    </Link>
  );
}

function Ticks({ items, className = '' }) {
  return (
    <ul className={`flex flex-col gap-2.5 ${className}`}>
      {items.map((item) => (
        <li key={item} className='flex items-start gap-3 text-slate-700'>
          <span className='mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-violet-100 text-violet-700'>
            <Check className='h-3.5 w-3.5' strokeWidth={3} aria-hidden='true' />
          </span>
          {item}
        </li>
      ))}
    </ul>
  );
}

const Eyebrow = ({ children }) => <p className='text-xs font-bold uppercase tracking-[0.14em] text-violet-700'>{children}</p>;

export default function LandingPage() {
  const [demoOpen, setDemoOpen] = useState(false);
  const [joinOpen, setJoinOpen] = useState(false);
  const demoTriggerRef = useRef(null);
  const joinReturnRef = useRef(null);
  const joinFormRef = useRef(null);
  const { tutor } = useAccount();
  const openJoin = (returnTo) => {
    joinReturnRef.current = returnTo;
    setJoinOpen(true);
  };
  useEffect(() => {
    if (window.location.hash === '#join-lesson') setJoinOpen(true);
  }, []);
  return (
    <div className='min-h-dvh bg-white text-slate-900'>
      <SiteHeader current='home' onJoin={openJoin} />

      <main className='bg-[#fcfbfe]'>
        <section className='relative overflow-hidden bg-gradient-to-b from-violet-50 via-[#fcfbfe] to-[#f8f6fc]'>
          <div className='pointer-events-none absolute -right-40 -top-32 h-[32rem] w-[32rem] rounded-full bg-violet-200/40 blur-3xl' aria-hidden='true' />
          <div className='relative mx-auto grid max-w-6xl grid-cols-1 items-center gap-10 px-4 py-10 sm:gap-12 sm:px-6 sm:py-14 lg:grid-cols-[1fr_1.15fr] lg:py-20'>
            <div className='min-w-0'>
              <Eyebrow>Built for dyslexia tutors</Eyebrow>
              <h1 className='mt-4 text-4xl font-extrabold leading-[1.08] tracking-tight sm:text-5xl lg:text-[3.4rem]'>
                A live lesson workspace for <span className='text-violet-600'>structured literacy</span>
              </h1>
              <p className='mt-5 max-w-xl text-lg leading-relaxed text-slate-600'>
                Teach phonics, spelling, and reading in a shared, interactive space with tools designed for dyslexia instruction.
              </p>
              <Ticks
                className='mt-6 hidden sm:flex'
                items={['Live whiteboard with video', 'Letter tiles, sound boxes, and manipulatives', 'Use your own worksheets and pictures', 'Reading games you play together live']}
              />
              <div className='mt-6 flex flex-wrap items-center gap-x-3 gap-y-2'>
                <Button to={START} compact className='w-full min-w-0 sm:w-auto'>
                  Start free trial <ArrowRight className='h-4 w-4 shrink-0 sm:h-5 sm:w-5' aria-hidden='true' />
                </Button>
                <button ref={demoTriggerRef} type='button' onClick={() => setDemoOpen(true)} className='inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl border border-violet-200 bg-white px-3 py-3 text-sm font-semibold text-violet-800 transition-colors hover:border-violet-400 hover:bg-violet-50 focus-visible:outline focus-visible:outline-4 focus-visible:outline-offset-4 focus-visible:outline-violet-500 sm:w-auto sm:px-4'>
                  <PlayCircle className='h-4 w-4 shrink-0' aria-hidden='true' /> Watch a 30-second demo
                </button>
                <p className='basis-full text-xs leading-5 text-slate-600'>
                  14 days free · No credit card required
                </p>
              </div>
              {!tutor && <p className='text-center text-[13px] leading-5 text-slate-600 sm:text-left lg:hidden'>
                Already have an account?{' '}
                <Link to='/login' className='inline-flex min-h-11 items-center rounded-lg px-1 font-semibold text-violet-700 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-600'>
                  Sign in
                </Link>
              </p>}
            </div>
            <LessonPreview />
          </div>
        </section>

        <div data-landing-chapters>
          <LessonWalkthrough />

          <GamesSpotlight />

          <section id='pricing' aria-labelledby='pricing-title' data-landing-chapter className='scroll-mt-20 bg-gradient-to-b from-[#fcfbfe] to-[#f2eefb]'>
            <div className='mx-auto max-w-5xl px-4 py-16 sm:px-6 lg:py-24'>
              <div className='mx-auto max-w-xl text-center'>
                <Eyebrow>Simple pricing</Eyebrow>
                <h2 id='pricing-title' className='mt-3 text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl'>One plan for every lesson.</h2>
                <p className='mt-4 text-base leading-relaxed text-slate-600'>All your teaching tools, with room for your own materials.</p>
              </div>
              <div className='relative mt-8 overflow-hidden rounded-3xl border border-violet-200 bg-white shadow-xl shadow-violet-950/5 sm:mt-10'>
                <div className='absolute inset-x-0 top-0 h-1 bg-violet-500' aria-hidden='true' />
                <div className='grid gap-7 p-6 pt-8 sm:gap-10 sm:p-8 sm:pt-10 md:grid-cols-[0.85fr_1.15fr] md:p-10'>
                  <div>
                    <div className='flex flex-wrap items-center gap-3'>
                      <h3 className='text-lg font-bold'>Tutor plan</h3>
                      <span className='rounded-full bg-violet-50 px-2.5 py-1 text-xs font-semibold text-violet-800'>14-day free trial</span>
                    </div>
                    <p className='mt-5 flex items-baseline gap-2'>
                      <span className='text-6xl font-extrabold tracking-tight'>$19</span>
                      <span className='text-base text-slate-600'>/ month</span>
                    </p>
                    <p className='mt-4 flex items-center gap-2 text-sm font-medium text-slate-700'>
                      <Users className='h-5 w-5 shrink-0 text-violet-600' aria-hidden='true' />
                      Your students always join free.
                    </p>
                  </div>
                  <div className='border-t border-slate-200 pt-6 md:border-l md:border-t-0 md:pl-10 md:pt-0'>
                    <p className='text-xs font-bold uppercase tracking-wider text-slate-600'>Included in your plan</p>
                    <Ticks
                      className='mt-4 text-sm'
                      items={['Unlimited lessons', 'All whiteboard tools', 'Every reading game, including Word Ladder', 'Use your own materials', 'Students join with a code, no accounts']}
                    />
                  </div>
                </div>
                <div className='flex flex-col items-center justify-between gap-4 border-t border-violet-100 bg-violet-50/50 px-6 py-5 sm:flex-row sm:gap-6 sm:px-8 md:px-10'>
                  <div className='order-2 text-center sm:order-1 sm:text-left'>
                    <p className='text-sm font-semibold text-slate-700'>Make room for your next lesson.</p>
                    <p className='mt-1 text-xs text-slate-600'>14 days free · No credit card required</p>
                  </div>
                  <Button to={START} compact className='order-1 w-full shrink-0 sm:order-2 sm:w-auto'>
                    Start 14-day free trial <ArrowRight className='h-5 w-5 shrink-0' aria-hidden='true' />
                  </Button>
                </div>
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
