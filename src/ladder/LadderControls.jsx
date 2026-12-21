import { ArrowRight, Check, Eye, ListRestart, SkipForward } from 'lucide-react';
import TurnControls from '../whiteboard/controls/TurnControls.jsx';
import LadderBoard from './LadderBoard.jsx';
import { useState } from 'react';
import { PATTERNS, changedBox, chainById, chainsFor, isFinished, isSolved, positionName, swapSummary } from '../../shared/ladder.js';

const label = 'text-xs font-bold uppercase tracking-wide text-slate-500';

// The primary action that starts the game, with its keyboard focus ring.
function GameStartButton({ children, ...props }) {
  return <button type='button' {...props} className='min-h-11 rounded-full bg-violet-600 px-5 py-2 text-base font-bold text-white shadow hover:bg-violet-700 disabled:opacity-40 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-500'>{children}</button>;
}

const secondary = 'min-h-11 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50';

// Choosing a chain before starting. The chain is the tutor's plan: it never shows on the student's
// screen, which only ever sees the words already climbed.
export function LadderSetup({ ladder, onStart, onCancel }) {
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

export function ladderActivity(ladder, audio) {
  const { game, board, act, stop, start } = ladder;
  const chain = chainById(game.chain);
  const word = chain.words[game.step];
  const next = chain.words[game.step + 1];
  const solved = isSolved(game);
  const changed = changedBox(chain, game.step);
  const count = word.sounds.length;
  const wrong = game.check && !solved ? game.check.marks.map((m, i) => (m === 'right' ? null : positionName(i, count))).filter(Boolean) : [];

  const finished = isFinished(game);
  const feedback = finished ? 'Ladder climbed!' : solved ? `Ready for “${next.word}”.`
    : wrong.length ? `Check ${game.tries}: retry ${wrong.join(' & ')}.` : 'Waiting for student';
  const plan = (
    <ol aria-label='Chain' data-slot='chain' className='flex flex-wrap gap-1'>
      {chain.words.map((w, i) => {
        const tone = i < game.step || (i === game.step && solved) ? 'bg-emerald-100 text-emerald-800' : i === game.step ? 'bg-violet-600 text-white' : 'bg-slate-100 text-slate-500';
        return <li key={w.word} aria-current={i === game.step ? 'step' : undefined} className={`rounded-md px-1 py-1.5 text-center text-sm font-bold ${tone}`}>{w.word}</li>;
      })}
    </ol>
  );
  const advance = () => act({ a: 'next' });
  return {
    id: 'ladder', stop, score: `Word ${game.step + 1} of ${chain.words.length}`,
    field: <LadderBoard game={board} plan={plan} selected={ladder.selected} onSelect={ladder.setSelected} onAct={act} />,
    settings: close => <LadderSetup ladder={ladder} onCancel={close} onStart={id => { start(id); close(); }} />,
    controls: edit => <TurnControls cue={word.word} audio={audio} replay={`Hear Word ${game.step + 1}`}
      step={changed < 0 ? 'First word' : `Change ${positionName(changed, count)}`}
      title={changed < 0 ? `${count} sounds` : `${chain.words[game.step - 1].sounds[changed]} → ${word.sounds[changed]}`}
      feedback={ladder.blocked || feedback} success={solved}
      help={{ text: 'Show word', name: 'Show the word', Icon: Eye, disabled: solved, run: () => act({ a: 'show' }) }}
      action={finished ? { text: 'New chain', name: 'Pick a new chain', Icon: ListRestart, run: edit }
        : solved ? { text: 'Next word', name: `Next word: ${next.word}`, Icon: ArrowRight, run: advance }
        : { text: 'Check', Icon: Check, run: () => act({ a: 'check' }), disabled: board.boxes.includes(null) || Boolean(board.check?.marks) }}
      tools={[
        { text: 'Change chain', Icon: ListRestart, run: edit, disabled: finished },
        { text: 'Skip', name: next ? `Skip to “${next.word}”` : 'Skip', Icon: SkipForward, disabled: !next || solved, run: advance },
      ]} />,
  };
}
