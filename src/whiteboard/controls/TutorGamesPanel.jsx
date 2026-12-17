import { useLayoutEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import BridgeControls from '../../bridge/BridgeControls.jsx';
import { Practice, PracticeReport } from '../../phoneme-pop/components/Practice.jsx';
import BingoControls from '../../bingo/BingoControls.jsx';
import LadderControls from '../../ladder/LadderControls.jsx';

// The games a tutor can run, in the order they're offered. The skill tag answers the question a
// tutor actually has when choosing: what does this practise?
export const GAMES = [
  { id: 'ladder', name: 'Word Ladder', skill: 'Sound swap', tone: 'bg-emerald-100 text-emerald-800', line: 'Change one sound at a time: cat → cap → map.', glyph: 'c→m', mark: 'from-violet-400 to-violet-700', open: 'Set up Word Ladder' },
  { id: 'phoneme', name: 'Phoneme Pop', skill: 'Segmenting', tone: 'bg-violet-100 text-violet-800', line: 'Split a word into its sounds, then put them back in order.', glyph: 'ă', mark: 'from-fuchsia-400 to-pink-500', open: 'Start Phoneme Pop' },
  { id: 'bingo', name: 'Sound Bingo', skill: 'Listening', tone: 'bg-amber-100 text-amber-900', line: 'Hear a sound and mark its spelling. Fill a line to win.', glyph: '★', mark: 'from-indigo-500 to-violet-700', open: 'Set up Sound Bingo' },
  { id: 'bridge', name: 'Alphabet Bridge', skill: 'Letter order', tone: 'bg-amber-100 text-amber-800', line: 'Fill in the missing letters in alphabet order.', glyph: 'A_C', mark: 'from-amber-400 to-emerald-600', open: 'Start the bridge' },
];

function GameRow({ game, onOpen }) {
  return (
    <button type='button' data-game-choice aria-label={game.open} onClick={onOpen} className='group flex w-full items-center gap-3 rounded-xl border border-slate-200 bg-white p-3 text-left hover:border-violet-300 hover:bg-violet-50/40 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-500'>
      <span aria-hidden='true' className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br text-sm font-extrabold text-white shadow-sm ${game.mark}`}>{game.glyph}</span>
      <span className='min-w-0 flex-1'>
        <span className='flex flex-wrap items-center gap-x-2 gap-y-1'>
          <span className='text-base font-bold text-slate-900'>{game.name}</span>
          <span className={`rounded-full px-2 py-0.5 text-xs font-bold ${game.tone}`}>{game.skill}</span>
        </span>
        <span className='mt-0.5 block text-sm leading-snug text-slate-600'>{game.line}</span>
      </span>
      <ChevronRight className='h-5 w-5 shrink-0 text-slate-400 group-hover:text-violet-600' aria-hidden='true' />
    </button>
  );
}

function PhonemeControls({ phoneme }) {
  return (
    <div className='flex flex-col items-start gap-3'>
      <div role='group' aria-label='Level' className='grid w-full grid-cols-2 gap-2'>
        {phoneme.bank.levels.map((level) => <button key={level.level} type='button' aria-pressed={!phoneme.state.options?.focus && phoneme.state.level === level.level} onClick={() => phoneme.act({ type: 'chooseLevel', level: level.level })} className={`min-h-11 rounded-lg px-3 py-2 text-sm font-bold ${!phoneme.state.options?.focus && phoneme.state.level === level.level ? 'bg-violet-600 text-white' : 'bg-slate-100 text-slate-700 hover:bg-violet-50'}`}>Level {level.level}</button>)}
      </div>
      <Practice game={phoneme} />
      <PracticeReport report={phoneme.state.report} />
      <div role='group' aria-label='Phoneme Pop actions' className='flex flex-wrap gap-2'>
        <button type='button' onClick={() => phoneme.act({ type: 'showNext' })} disabled={phoneme.state.phase !== 'tiles'} className='min-h-11 rounded-full bg-violet-600 px-4 py-2 text-sm font-bold text-white hover:bg-violet-700 disabled:opacity-40'>Show me the next sound</button>
        <button type='button' onClick={phoneme.stop} className='min-h-11 rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50'>Put Phoneme Pop away</button>
      </div>
    </div>
  );
}

// One chooser for every game. The game that's on comes first, with its controls; the others stay
// listed below it, so switching is one tap. Ladder and Bingo offer setup before replacing a running game.
export default function TutorGamesPanel({ bridge, phoneme, ladder, bingo, start, visible }) {
  const panel = useRef(null);
  const focusNext = useRef(false);
  const [setup, setSetup] = useState(null);
  const active = phoneme.active ? 'phoneme' : bridge.game ? 'bridge' : ladder.game ? 'ladder' : bingo.game ? 'bingo' : null;
  const open = setup || active;

  const choose = (id) => {
    focusNext.current = true;
    if (id === 'ladder' || id === 'bingo') setSetup(id);
    else { setSetup(null); start(id); }
  };
  const back = () => { focusNext.current = true; setSetup(null); };

  useLayoutEffect(() => {
    if (!visible || !panel.current) return;
    // Reset the game list itself before paint. Scrolling the whole section into
    // view can move the surrounding sheet and hide its open/close control.
    panel.current.closest('[data-games-panel]')?.scrollTo(0, 0);
    if (focusNext.current) {
      focusNext.current = false;
      panel.current.querySelector('button:not(:disabled), select:not(:disabled)')?.focus({ preventScroll: true });
    }
  }, [visible, open, setup]);

  const moveChoice = (event) => {
    if (!event.target.matches('[data-game-choice]')) return;
    const choices = [...panel.current.querySelectorAll('[data-game-choice]')];
    const index = choices.indexOf(event.target);
    const next = { ArrowDown: index + 1, ArrowUp: index - 1, Home: 0, End: choices.length - 1 }[event.key];
    if (!Number.isInteger(next)) return;
    event.preventDefault();
    choices[(next + choices.length) % choices.length].focus();
  };

  const current = GAMES.find((game) => game.id === open);
  const others = GAMES.filter((game) => game.id !== open);

  return (
    <div ref={panel} role='group' onKeyDown={moveChoice} aria-label='Game choices' className='flex flex-col gap-3 p-3'>
      {current ? (
        <section data-game-id={current.id} data-active-game='true' aria-label={`${current.name} controls`} className='scroll-mt-3 rounded-xl border border-slate-200 bg-white p-3'>
          {setup && <button type='button' onClick={back} className='-ml-1 mb-2 inline-flex min-h-9 items-center gap-1 rounded-lg px-1 text-sm font-semibold text-violet-700 hover:bg-violet-50'><ChevronLeft className='h-4 w-4' aria-hidden='true' />All games</button>}
          <div className='mb-3 flex flex-wrap items-center justify-between gap-2'>
            <h3 className='flex items-center gap-2 text-base font-bold text-slate-900'>{current.name}<span className={`rounded-full px-2 py-0.5 text-xs font-bold ${current.tone}`}>{current.skill}</span></h3>
            {current.id === active && <span className='inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600'><span className='h-2 w-2 rounded-full bg-[#F4B544]' aria-hidden='true' />Playing</span>}
          </div>
          {current.id === 'bridge' && <BridgeControls actionsFirst bridge={bridge} />}
          {current.id === 'phoneme' && <PhonemeControls phoneme={phoneme} />}
          {current.id === 'bingo' && <BingoControls bingo={bingo} start={options => { setSetup(null); focusNext.current = true; start('bingo', options); }} />}
          {current.id === 'ladder' && <LadderControls ladder={ladder} onStart={(chain) => { setSetup(null); focusNext.current = true; start('ladder', chain); }} />}
        </section>
      ) : (
        <div>
          <h3 className='text-sm font-bold text-slate-900'>Choose a game</h3>
          <p className='mt-1 text-xs leading-relaxed text-slate-600'>Starts on both lesson screens. Pick by the skill you’re teaching today.</p>
        </div>
      )}
      {!current && <PracticeReport last report={phoneme.lastReport} />}
      {current && <h3 className='mt-1 text-xs font-bold uppercase tracking-wide text-slate-500'>{active && !setup ? 'Switch to' : 'Other games'}</h3>}
      <div className='flex flex-col gap-2'>
        {others.map((game) => <GameRow key={game.id} game={game} onOpen={() => choose(game.id)} />)}
      </div>
    </div>
  );
}
