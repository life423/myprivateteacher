import { useLayoutEffect, useRef } from 'react';
import { ChevronRight } from 'lucide-react';
import { PracticeReport } from '../../phoneme-pop/components/Practice.jsx';
import GameArt from '../../games/GameArt.jsx';

// The games a tutor can run, in the order they're offered. The skill tag answers the question a
// tutor actually has when choosing: what does this practise?
export const GAMES = [
  { id: 'ladder', name: 'Word Ladder', skill: 'Sound swap', tone: 'bg-emerald-100 text-emerald-800', line: 'Change one sound at a time: cat → cap → map.', glyph: 'c→m', mark: 'from-violet-400 to-violet-700', open: 'Set up Word Ladder' },
  { id: 'phoneme', name: 'Phoneme Pop', skill: 'Segmenting', tone: 'bg-violet-100 text-violet-800', line: 'Split a word into its sounds, then put them back in order.', glyph: 'ă', mark: 'from-fuchsia-400 to-pink-500', open: 'Start Phoneme Pop' },
  { id: 'bingo', name: 'Sound Bingo', skill: 'Listening', tone: 'bg-amber-100 text-amber-900', line: 'Hear a sound and mark its spelling. Fill a line to win.', glyph: '★', mark: 'from-indigo-500 to-violet-700', open: 'Set up Sound Bingo' },
  { id: 'bridge', name: 'Alphabet Bridge', skill: 'Letter order', tone: 'bg-amber-100 text-amber-800', line: 'Fill in the missing letters in alphabet order.', glyph: 'A_C', mark: 'from-amber-400 to-emerald-600', open: 'Start the bridge' },
];

const ART_ID = { phoneme: 'pop' }; // the picture of each game, as on the Games page

// A big card for each game: a small picture of it being played, then what it practises.
function GameCard({ game, onOpen }) {
  return (
    <button type='button' data-game-choice aria-label={game.open} onClick={onOpen} className='group flex w-full flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white text-left shadow-sm transition-[border-color,box-shadow,transform] duration-150 hover:-translate-y-0.5 hover:border-violet-300 hover:shadow-md motion-reduce:transition-none motion-reduce:hover:translate-y-0 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-500'>
      <span aria-hidden='true' className='flex h-28 items-center justify-center overflow-hidden border-b border-slate-100 bg-gradient-to-b from-violet-50/70 to-white px-3'>
        <GameArt id={ART_ID[game.id] || game.id} className='pointer-events-none max-w-[20rem]' />
      </span>
      <span className='flex items-start gap-2 p-3'>
        <span className='min-w-0 flex-1'>
          <span className='flex flex-wrap items-center gap-x-2 gap-y-1'>
            <span className='text-base font-bold text-slate-900'>{game.name}</span>
            <span className={`rounded-full px-2 py-0.5 text-xs font-bold ${game.tone}`}>{game.skill}</span>
          </span>
          <span className='mt-1 block text-sm leading-snug text-slate-600'>{game.line}</span>
        </span>
        <span className='mt-0.5 inline-flex shrink-0 items-center gap-0.5 rounded-lg bg-violet-600 px-2.5 py-1.5 text-xs font-bold text-white group-hover:bg-violet-700'>
          {game.id === 'ladder' || game.id === 'bingo' ? 'Set up' : 'Start'}<ChevronRight className='h-3.5 w-3.5' aria-hidden='true' />
        </span>
      </span>
    </button>
  );
}

// The active game owns its controls. This panel only chooses or resumes a game.
export default function TutorGamesPanel({ active, lastReport, start, visible, onSetup, onResume }) {
  const panel = useRef(null);
  useLayoutEffect(() => {
    if (visible) panel.current?.closest('[data-games-panel]')?.scrollTo(0, 0);
  }, [visible, active]);

  const moveChoice = (event) => {
    if (!event.target.matches('[data-game-choice]')) return;
    const choices = [...panel.current.querySelectorAll('[data-game-choice]')];
    const index = choices.indexOf(event.target);
    const next = { ArrowDown: index + 1, ArrowUp: index - 1, Home: 0, End: choices.length - 1 }[event.key];
    if (!Number.isInteger(next)) return;
    event.preventDefault();
    choices[(next + choices.length) % choices.length].focus();
  };

  const current = GAMES.find((game) => game.id === active);
  const others = GAMES.filter((game) => game.id !== active);

  return (
    <div ref={panel} role='group' onKeyDown={moveChoice} aria-label='Game choices' className='flex flex-col gap-3 p-3'>
      {current ? (
        <section data-game-id={current.id} data-active-game='true' aria-label={`${current.name} controls`} className='scroll-mt-3 rounded-xl border border-slate-200 bg-white p-3'>
          <div className='mb-3 flex flex-wrap items-center justify-between gap-2'>
            <h3 className='flex items-center gap-2 text-base font-bold text-slate-900'>{current.name}<span className={`rounded-full px-2 py-0.5 text-xs font-bold ${current.tone}`}>{current.skill}</span></h3>
            <span className='inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600'><span className='h-2 w-2 rounded-full bg-[#F4B544]' aria-hidden='true' />Playing</span>
          </div>
          <button type="button" className="bingo-secondary w-full" onClick={onResume}>Back to {current.name}</button>
        </section>
      ) : (
        <div>
          <h3 className='text-sm font-bold text-slate-900'>Choose a game</h3>
          <p className='mt-1 text-xs leading-relaxed text-slate-600'>Starts on both lesson screens. Pick by the skill you’re teaching today.</p>
        </div>
      )}
      {!current && <PracticeReport last report={lastReport} />}
      {current && <h3 className='mt-1 text-xs font-bold uppercase tracking-wide text-slate-500'>Switch to</h3>}
      <div className='grid gap-3 [grid-template-columns:repeat(auto-fill,minmax(15rem,1fr))]'>
        {others.map((game) => <GameCard key={game.id} game={game} onOpen={() => game.id === 'ladder' || game.id === 'bingo' ? onSetup(game.id) : start(game.id)} />)}
      </div>
    </div>
  );
}
