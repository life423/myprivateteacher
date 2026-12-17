import { useState } from 'react';
import { PATTERNS, changedBox, chainById, chainsFor, isFinished, isSolved, positionName, swapSummary } from '../../shared/ladder.js';
import GameStartButton from '../whiteboard/controls/GameStartButton.jsx';

const label = 'text-xs font-bold uppercase tracking-wide text-slate-500';
const secondary = 'min-h-11 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50';

// Choosing a chain before starting. The chain is the tutor's plan: it never shows on the student's
// screen, which only ever sees the words already climbed.
function LadderSetup({ ladder, onStart, onCancel }) {
  const chosen = ladder.chain;
  const [pattern, setPattern] = useState(chosen.pattern);
  const chains = chainsFor(pattern);
  const choosePattern = (id) => {
    setPattern(id);
    if (chosen.pattern !== id) ladder.chooseChain(chainsFor(id)[0].id);
  };
  return (
    <div className='flex flex-col gap-3'>
      <p className='text-sm leading-relaxed text-slate-600'>Your student hears each word, builds it in sound boxes, then changes one sound at a time.</p>
      <div>
        <p id='ladder-pattern' className={label}>Pattern</p>
        <div role='group' aria-labelledby='ladder-pattern' className='mt-1.5 grid grid-cols-2 gap-2'>
          {PATTERNS.map((p) => (
            <button key={p.id} type='button' aria-pressed={pattern === p.id} onClick={() => choosePattern(p.id)} className={`min-h-11 rounded-lg px-2 py-2 text-sm font-bold ${pattern === p.id ? 'bg-violet-600 text-white' : 'bg-slate-100 text-slate-700 hover:bg-violet-50'}`}>{p.title}</button>
          ))}
        </div>
      </div>
      <div>
        <p id='ladder-chain' className={label}>Chain · 5 words</p>
        <div role='group' aria-labelledby='ladder-chain' className='mt-1.5 flex flex-col gap-2'>
          {chains.map((chain) => {
            const on = chain.id === chosen.id;
            return (
              <button key={chain.id} type='button' aria-pressed={on} onClick={() => ladder.chooseChain(chain.id)} className={`rounded-lg px-3 py-2 text-left ${on ? 'border-2 border-violet-600 bg-violet-50' : 'border border-slate-200 bg-white hover:bg-slate-50'}`}>
                <span className='block text-sm font-bold text-slate-900'>{chain.words.map((w) => w.word).join(' → ')}</span>
                <span className='block text-xs text-slate-600'>Swaps: {swapSummary(chain)}</span>
              </button>
            );
          })}
        </div>
      </div>
      <div className='flex flex-wrap items-center gap-2'>
        <GameStartButton disabled={Boolean(ladder.blocked)} onClick={() => onStart(chosen.id)}>Start Word Ladder</GameStartButton>
        {onCancel && <button type='button' onClick={onCancel} className={secondary}>Keep this chain</button>}
      </div>
      {ladder.blocked && <p role='status' className='text-sm font-semibold text-amber-900'>{ladder.blocked}</p>}
      <p className='text-xs text-slate-500'>Only you see the chain. Your student sees each word once it’s built.</p>
    </div>
  );
}

// The tutor's panel while Word Ladder is on: what to say, what changed, and how to help.
export default function LadderControls({ ladder, onStart }) {
  const [choosing, setChoosing] = useState(false);
  const { game } = ladder;
  if (!game || choosing) {
    return <LadderSetup ladder={ladder} onStart={(id) => { setChoosing(false); onStart(id); }} onCancel={game ? () => setChoosing(false) : null} />;
  }
  const chain = chainById(game.chain);
  const word = chain.words[game.step];
  const next = chain.words[game.step + 1];
  const solved = isSolved(game);
  const changed = changedBox(chain, game.step);
  const count = word.sounds.length;
  const wrong = game.check && !solved ? game.check.marks.map((m, i) => (m === 'right' ? null : positionName(i, count))).filter(Boolean) : [];

  return (
    <div className='flex flex-col gap-3'>
      <ol aria-label='Chain' className='flex flex-wrap gap-1'>
        {chain.words.map((w, i) => {
          const tone = i < game.step || (i === game.step && solved) ? 'bg-emerald-100 text-emerald-800' : i === game.step ? 'bg-violet-600 text-white' : 'bg-slate-100 text-slate-500';
          return <li key={w.word} aria-current={i === game.step ? 'step' : undefined} className={`rounded-md px-1 py-1.5 text-center text-sm font-bold ${tone}`}>{w.word}</li>;
        })}
      </ol>
      <p className='text-base text-slate-800'>
        Current word <strong>“{word.word}”</strong>
        <span className="block text-sm text-slate-600">Your student hears each new word. Tap the speaker to listen here.</span>
        {changed >= 0 && <span className='block text-sm text-slate-600'>Changed sound: <strong>{positionName(changed, count)}</strong> ({chain.words[game.step - 1].sounds[changed]} → {word.sounds[changed]})</span>}
      </p>
      <p role='status' aria-live='polite' className='text-sm'>
        {isFinished(game) ? <span className='block rounded-lg bg-emerald-50 px-3 py-2 font-semibold text-emerald-800'>Ladder climbed. Pick a new chain or put it away.</span>
          : solved ? <span className='block rounded-lg bg-emerald-50 px-3 py-2 font-semibold text-emerald-800'>{game.check.shown ? 'Shown. ' : 'Built it! '}Ready for “{next.word}”.</span>
          : wrong.length ? <span className='block rounded-lg bg-amber-50 px-3 py-2 text-amber-900'>Check {game.tries}: the {wrong.join(' and ')} {wrong.length > 1 ? 'sounds aren’t' : 'sound isn’t'} right yet. Say the word again, slowly.</span>
          : null}
      </p>
      <div className='flex flex-col gap-2'>
        {next && <button type='button' onClick={() => ladder.act({ a: 'next' })} className={`min-h-11 rounded-full px-4 py-2 text-base font-bold ${solved ? 'bg-violet-600 text-white hover:bg-violet-700' : 'border border-violet-300 bg-white text-violet-700 hover:bg-violet-50'}`}>{solved ? `Next word: ${next.word}` : `Skip to “${next.word}”`}</button>}
        {isFinished(game) && <GameStartButton onClick={() => setChoosing(true)}>Pick a new chain</GameStartButton>}
        <div className='grid grid-cols-2 gap-2'>
          <button type='button' onClick={() => ladder.act({ a: 'show' })} disabled={solved} className={`${secondary} disabled:opacity-40`}>Show the word</button>
          <button type='button' onClick={() => setChoosing(true)} className={secondary}>Change chain</button>
        </div>
        <button type='button' onClick={ladder.stop} className={secondary}>Put Word Ladder away</button>
      </div>
    </div>
  );
}

// The one action the collapsed Games panel offers while Word Ladder is on.
export function LadderQuickAction({ ladder }) {
  const game = ladder.game;
  const next = chainById(game.chain)?.words[game.step + 1];
  if (!next) return null;
  return <button type='button' onClick={() => ladder.act({ a: 'next' })} className='mt-1 min-h-11 w-full rounded-lg bg-violet-50 px-3 text-sm font-semibold text-violet-800 hover:bg-violet-100'>{isSolved(game) ? `Next word: ${next.word}` : `Skip to “${next.word}”`}</button>;
}
