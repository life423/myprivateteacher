import { ArrowRight, PlayCircle, Presentation } from 'lucide-react';
import { Link } from '../router.jsx';
import { hasAccess, useAccount } from '../account/account.js';
import SiteHeader from '../landing/SiteHeader.jsx';
import SiteFooter from '../landing/SiteFooter.jsx';
import GameArt from './GameArt.jsx';
import { GAMES, TONES, lessonPath } from './catalog.js';

// Every reading game in one place: play one on your own, or take it into a live lesson.
// Phones: one card per row. Tablets and up: two per row.

const focus = 'focus-visible:outline focus-visible:outline-4 focus-visible:outline-offset-2 focus-visible:outline-violet-500';
const primary = `inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-violet-600 px-5 py-2.5 font-semibold text-white shadow-md shadow-violet-600/20 transition-colors hover:bg-violet-700 ${focus}`;
const quiet = `inline-flex min-h-12 items-center gap-1.5 rounded-lg px-1 font-semibold text-violet-700 hover:text-violet-900 hover:underline ${focus}`;

function GameCard({ game, lesson }) {
  const tone = TONES[game.tone];
  const headingId = `game-${game.id}`;
  return (
    <li className='flex'>
      <article aria-labelledby={headingId} className='flex w-full flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm shadow-violet-950/5'>
        <div className={`relative aspect-[16/9] min-h-40 ${tone.art}`}>
          {game.isNew && (
            <span className='absolute left-3 top-3 z-10 rounded-full bg-violet-600 px-2.5 py-1 text-xs font-bold uppercase tracking-wider text-white sm:left-4 sm:top-4'>New</span>
          )}
          <GameArt id={game.id} />
        </div>
        <div className='flex flex-1 flex-col p-5 sm:p-6'>
          <div className='flex flex-wrap items-center gap-x-3 gap-y-2'>
            <h2 id={headingId} className='text-xl font-extrabold tracking-tight text-slate-900 sm:text-2xl'>{game.name}</h2>
            <span className={`rounded-full px-2.5 py-1 text-xs font-semibold sm:text-sm ${tone.tag}`}>{game.tag}</span>
          </div>
          <p className='mt-2 text-base leading-relaxed text-slate-600'>{game.line}</p>
          <div className='mt-auto flex flex-wrap items-center gap-x-4 gap-y-2 pt-5'>
            {game.solo ? (
              <Link to={game.solo} className={primary}>
                <PlayCircle className='h-5 w-5 shrink-0' aria-hidden='true' />
                Play free<span className='sr-only'>: {game.name}</span>
              </Link>
            ) : (
              <Link to={lesson} className={primary}>
                <Presentation className='h-5 w-5 shrink-0' aria-hidden='true' />
                Use in a lesson<span className='sr-only'>: {game.name}</span>
              </Link>
            )}
            {game.solo ? (
              <Link to={lesson} className={quiet}>
                Use in a lesson<span className='sr-only'>: {game.name}</span>
                <ArrowRight className='h-4 w-4 shrink-0' aria-hidden='true' />
              </Link>
            ) : (
              <p className='text-sm text-slate-500'>Solo play coming soon</p>
            )}
          </div>
        </div>
      </article>
    </li>
  );
}

export default function GamesPage() {
  const { tutor } = useAccount();
  const lesson = lessonPath(tutor);
  return (
    <div className='min-h-dvh bg-white text-slate-900'>
      <SiteHeader current='games' />
      <main className='bg-gradient-to-b from-violet-50 via-[#fcfbfe] to-[#f8f6fc]'>
        <div className='mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-14 lg:py-20'>
          <p className='text-xs font-bold uppercase tracking-[0.14em] text-violet-700'>Free reading games</p>
          <h1 className='mt-3 max-w-3xl text-4xl font-extrabold leading-[1.08] tracking-tight sm:text-5xl lg:text-[3.4rem]'>Games that build reading skills</h1>
          <p className='mt-4 max-w-2xl text-lg leading-relaxed text-slate-600'>
            Play on your own on any phone, tablet or computer, or with your tutor in a live lesson. No sign-up needed.
          </p>

          <ul className='mt-8 grid gap-5 sm:mt-10 sm:grid-cols-2 sm:gap-6 lg:gap-8'>
            {GAMES.map((game) => (
              <GameCard key={game.id} game={game} lesson={lesson} />
            ))}
          </ul>

          <section aria-labelledby='tutor-strip' className='mt-8 flex flex-col gap-5 rounded-3xl border border-violet-200 bg-white p-5 shadow-sm shadow-violet-950/5 sm:mt-10 sm:p-6 md:flex-row md:items-center md:justify-between lg:p-8'>
            <div className='min-w-0'>
              <h2 id='tutor-strip' className='text-lg font-bold leading-snug text-slate-900 sm:text-xl'>Tutors: every game runs live on the lesson whiteboard.</h2>
              <p className='mt-1 text-base leading-relaxed text-slate-600'>You choose the words and the pace. Your student plays on their own screen.</p>
            </div>
            <Link to={lesson} className={`${primary} w-full shrink-0 md:w-auto`}>
              {hasAccess(tutor) ? 'Start teaching' : 'Start teaching free'} <ArrowRight className='h-5 w-5 shrink-0' aria-hidden='true' />
            </Link>
          </section>

          <p className='mt-6 text-center text-sm text-slate-600 sm:text-left'>
            Have a lesson code?{' '}
            <Link to='/whiteboard' className='inline-flex min-h-11 items-center rounded-lg px-1 font-semibold text-violet-700 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-600'>
              Join a lesson
            </Link>
          </p>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
