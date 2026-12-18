import { useRef, useState } from 'react';
import { ArrowRight, Gamepad2, PlayCircle, Presentation, Volume2 } from 'lucide-react';
import { Link } from '../router.jsx';
import { useAccount } from '../account/account.js';
import Photo from './Photo.jsx';
import GameArt from '../games/GameArt.jsx';
import { gameById, lessonPath } from '../games/catalog.js';

// The home page's "Practice through play" section: one game at a time, picked with tabs.
// Tabs: two by two on phones and beside the picture, four in a row on tablets.
// Phones and tablets: the tabs and words first, the picture below. Laptops and up: side by side.
const SPOTLIGHT = [
  {
    id: 'ladder',
    headline: 'Change one sound. Make a new word.',
    body: 'Students swap one sound at a time, cat to cap to map, so they notice exactly which sound changed and how it’s spelled.',
    meta: 'Words read aloud · Color feedback by sound',
  },
  {
    id: 'bingo',
    headline: 'Hear a sound. Find its spelling.',
    body: 'Students listen for a sound and tap the letters that spell it, so sound-to-spelling links get quick and sure. Fill a row, column or diagonal to win.',
    meta: 'Sounds read aloud · Pick the sounds to practice',
  },
  {
    id: 'pop',
    headline: 'Hear it. Break it apart. Build it again.',
    body: 'Help students hear the sounds in a word and put them back in order. Play together in a lesson, or try the activity yourself.',
    meta: 'Words read aloud · Choose your practice level',
  },
  {
    id: 'bridge',
    headline: 'Fill the gaps. Know your letters.',
    body: 'Students drag the missing letters into place to finish the bridge, building quick, sure knowledge of alphabet order.',
    meta: 'Three levels · Drag or tap the tiles',
  },
];

const focus = 'focus-visible:outline focus-visible:outline-4 focus-visible:outline-offset-4 focus-visible:outline-violet-500';

export default function GamesSpotlight() {
  const [index, setIndex] = useState(0);
  const [switched, setSwitched] = useState(false); // fade only a game someone picked, not the first one
  const pick = (i) => {
    setIndex(i);
    setSwitched(true);
  };
  const tabs = useRef([]);
  const { tutor } = useAccount();
  const shown = SPOTLIGHT[index];
  const game = gameById(shown.id);

  // Arrow keys, Home and End move between the tabs (and show that game).
  const onKeyDown = (event) => {
    const last = SPOTLIGHT.length - 1;
    const next = { ArrowRight: index + 1, ArrowLeft: index - 1, Home: 0, End: last }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    const wrapped = next < 0 ? last : next > last ? 0 : next;
    pick(wrapped);
    tabs.current[wrapped]?.focus();
  };

  return (
    <section aria-labelledby='games-eyebrow' data-landing-chapter className='bg-gradient-to-b from-[#f2eff9] via-[#faf9fd] to-[#fcfbfe]'>
      <div className='mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:py-24'>
        <div className='grid items-center gap-8 lg:grid-cols-[1.1fr_0.9fr] lg:gap-14'>
          <div className='order-2 min-w-0 rounded-[1.75rem] border border-violet-200 bg-white p-3 shadow-lg shadow-violet-950/5 sm:p-5 lg:order-1'>
            <div className='mb-3 flex items-center gap-2 px-1 text-xs font-semibold text-slate-600 sm:mb-4'>
              <Gamepad2 className='h-4 w-4 text-violet-700' aria-hidden='true' />
              Inside the game
            </div>
            {/* Every game's picture shares one shape, so switching tabs never moves the page. */}
            <div className='aspect-[20/13] overflow-hidden rounded-2xl border border-violet-100 bg-violet-50/70'>
              {shown.id === 'pop' ? (
                <Photo name='phoneme-pop' width={1200} height={780} alt='Phoneme Pop with sound bubbles and c, short a, and t arranged to spell cat' className='block h-auto w-full' />
              ) : (
                <GameArt id={shown.id} />
              )}
            </div>
          </div>

          <div className='order-1 min-w-0 lg:order-2'>
            <p id='games-eyebrow' className='text-xs font-bold uppercase tracking-[0.14em] text-violet-700'>Practice through play</p>
            <div
              role='tablist'
              aria-label='Games'
              onKeyDown={onKeyDown}
              className='mt-4 grid grid-cols-2 gap-1 rounded-2xl bg-violet-100/70 p-1 sm:grid-cols-4 lg:grid-cols-2'
            >
              {SPOTLIGHT.map((item, i) => {
                const selected = i === index;
                return (
                  <button
                    key={item.id}
                    ref={(el) => (tabs.current[i] = el)}
                    type='button'
                    role='tab'
                    id={`games-tab-${item.id}`}
                    aria-selected={selected}
                    aria-controls='games-panel'
                    tabIndex={selected ? 0 : -1}
                    onClick={() => pick(i)}
                    className={`min-h-11 whitespace-nowrap rounded-xl px-3 py-2 text-sm font-semibold leading-tight transition-colors sm:text-base ${selected ? 'bg-white text-violet-800 shadow-sm' : 'text-violet-700 hover:bg-white/60'} focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-600`}
                  >
                    {gameById(item.id).name}
                  </button>
                );
              })}
            </div>

            <div id='games-panel' role='tabpanel' aria-labelledby={`games-tab-${shown.id}`} key={shown.id} className={switched ? 'motion-safe:animate-[fadeIn_200ms_ease-out]' : ''}>
              <h2 className='mt-6 text-4xl font-extrabold leading-tight tracking-tight sm:text-5xl'>{game.name}</h2>
              <p className='mt-3 text-xl font-semibold leading-snug text-slate-800'>{shown.headline}</p>
              <p className='mt-4 max-w-lg text-base leading-relaxed text-slate-600 sm:text-lg'>{shown.body}</p>
              <p className='mt-5 flex items-center gap-2 text-sm text-slate-600'>
                <Volume2 className='h-4 w-4 shrink-0 text-violet-700' aria-hidden='true' />
                {shown.meta}
              </p>
              <div className='mt-7 flex flex-wrap items-center gap-x-5 gap-y-3'>
                <Link
                  to={game.solo || lessonPath(tutor)}
                  className={`group inline-flex min-h-14 w-full items-center justify-center gap-2 rounded-xl border border-violet-200 bg-violet-50 px-5 py-3 text-base font-semibold text-violet-800 transition-colors hover:border-violet-400 hover:bg-violet-100 sm:w-auto ${focus}`}
                >
                  {game.solo ? <PlayCircle className='h-6 w-6 shrink-0' aria-hidden='true' /> : <Presentation className='h-6 w-6 shrink-0' aria-hidden='true' />}
                  {game.solo ? `Play ${game.name}` : 'Use it in a lesson'}
                  <ArrowRight className='h-5 w-5 shrink-0 transition-transform motion-safe:group-hover:translate-x-1 motion-reduce:transition-none' aria-hidden='true' />
                </Link>
                <Link to='/games' className={`mx-auto inline-flex min-h-11 items-center rounded-lg px-1 text-base font-semibold text-violet-700 hover:underline sm:mx-0 ${focus}`}>
                  See all games
                </Link>
              </div>
              <p className='mt-3 text-center text-xs text-slate-600 sm:text-left'>
                {game.solo ? 'Free to play. No sign-up needed.' : 'Included in the tutor plan. Solo play is coming soon.'}
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
