import { useRef, useState } from 'react';
import { ArrowRight, PlayCircle, Presentation, Volume2 } from 'lucide-react';
import { Link } from '../router.jsx';
import { useAccount } from '../account/account.js';
import Photo from './Photo.jsx';
import GameArt from '../games/GameArt.jsx';
import { gameById, lessonPath } from '../games/catalog.js';
import { buttonClass, focusRing, sectionLabel, textLink } from './ui.js';

// The home page's "Practice through play" section: a section title, then one game at a time,
// picked with tabs. Tabs: two by two on phones and beside the picture, four in a row on tablets.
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
    <section aria-labelledby='games-title' data-landing-chapter className='bg-tint py-section'>
      <div className='mx-auto max-w-6xl px-4 sm:px-6'>
        <div className='mb-12 flex flex-wrap items-end justify-between gap-x-8 gap-y-4'>
          <div className='max-w-2xl'>
            <p className={sectionLabel}>Practice through play</p>
            <h2 id='games-title' className='mt-3 font-head text-title font-bold'>Reading games to play together or alone</h2>
          </div>
          <Link to='/games' className={`${textLink} inline-flex min-h-11 items-center gap-1.5`}>
            See all games <ArrowRight className='h-4 w-4 shrink-0' aria-hidden='true' />
          </Link>
        </div>
        <div className='grid items-center gap-8 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)] lg:gap-16'>
          <div className='order-2 min-w-0 rounded-[28px] border border-violet-200 bg-white p-3 shadow-[0_30px_60px_-30px_rgba(30,18,64,0.35)] sm:p-4 lg:order-1'>
            {/* Every game's picture shares one shape, so switching tabs never moves the page. */}
            <div className='aspect-[20/13] overflow-hidden rounded-[20px] border border-violet-100 bg-violet-50/70'>
              {shown.id === 'pop' ? (
                <Photo name='phoneme-pop' width={1200} height={780} alt='Phoneme Pop with sound bubbles and c, short a, and t arranged to spell cat' className='block h-auto w-full' />
              ) : (
                <GameArt id={shown.id} />
              )}
            </div>
          </div>

          <div className='order-1 min-w-0 lg:order-2'>
            <div
              role='tablist'
              aria-label='Games'
              onKeyDown={onKeyDown}
              className='grid grid-cols-2 gap-1 rounded-[14px] bg-[#ebe7fb] p-1 sm:grid-cols-4 lg:grid-cols-2'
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
                    className={`min-h-11 whitespace-nowrap rounded-[10px] px-3 py-2 text-sm font-semibold leading-tight transition-colors ${selected ? 'bg-white text-ink shadow-[0_1px_3px_rgba(15,23,42,0.12)]' : 'text-slate-600 hover:bg-white/60 hover:text-ink'} ${focusRing}`}
                  >
                    {gameById(item.id).name}
                  </button>
                );
              })}
            </div>

            <div id='games-panel' role='tabpanel' aria-labelledby={`games-tab-${shown.id}`} key={shown.id} className={switched ? 'motion-safe:animate-[fadeIn_200ms_ease-out]' : ''}>
              <h3 className='mt-8 font-head text-card font-semibold'>{game.name}</h3>
              <p className='mt-2 text-lg font-semibold leading-snug text-ink'>{shown.headline}</p>
              <p className='mt-3 max-w-lg text-base leading-relaxed text-slate-600'>{shown.body}</p>
              <p className='mt-4 flex items-center gap-2 text-sm text-slate-600'>
                <Volume2 className='h-4 w-4 shrink-0 text-slate-500' aria-hidden='true' />
                {shown.meta}
              </p>
              <div className='mt-6 flex flex-col gap-3 sm:flex-row'>
                <Link to={game.solo || lessonPath(tutor)} className={`group ${buttonClass('neutral')}`}>
                  {game.solo ? <PlayCircle className='h-5 w-5 shrink-0' aria-hidden='true' /> : <Presentation className='h-5 w-5 shrink-0' aria-hidden='true' />}
                  {game.solo ? `Play ${game.name}` : 'Use it in a lesson'}
                  <ArrowRight className='h-5 w-5 shrink-0 transition-transform motion-safe:group-hover:translate-x-1 motion-reduce:transition-none' aria-hidden='true' />
                </Link>
              </div>
              <p className='mt-3 text-[13px] text-slate-600'>
                {game.solo ? 'Free to play. No sign-up needed.' : 'Free for tutors in live lessons. Solo play is coming soon.'}
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
