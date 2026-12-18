import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, Eye, Lightbulb } from 'lucide-react';
import { TopBar } from '../whiteboard/ui.jsx';
import LadderBoard from './LadderBoard.jsx';
import { useWordAudio } from '../useWordAudio.js';
import { speak } from '../phoneme-pop/speechUtils.js';
import { PATTERNS, applyLadder, chainById, chainsFor, currentWord, isFinished, isSolved, ladderHint, newLadder, nextChain, studentLadder } from '../../shared/ladder.js';

// Word Ladder on your own, with no tutor. The rules are the lesson's (shared/ladder.js) and the
// board is the student's board from the lesson; this page does the tutor's part: it says each
// word, moves on after a right Check, and gives a gentle hint after a miss.

const NEXT_DELAY = 1600; // long enough to hear the built word and see it go green
const SHOW_AFTER = 2; // misses before "Show me" is offered

export default function LadderSolo() {
  const [game, setGame] = useState(() => newLadder(chainsFor(PATTERNS[0].id)[0].id));
  const [selected, setSelected] = useState(null);
  const chain = chainById(game.chain);
  const board = studentLadder(game);
  const solved = isSolved(game);
  const finished = isFinished(game);

  // Each new word is said once as it comes up (browsers hold it until the first tap).
  const prompt = useMemo(() => (solved ? null : { cue: board.cue }), [board.cue, solved]);
  const audio = useWordAudio(board.cue, prompt, `${game.chain}:${game.step}`);
  // A recorded word that won't load falls back to the device's own voice.
  const word = currentWord(game).word;
  const spoken = useRef(null);
  const failed = audio.status === 'failed';
  useEffect(() => {
    if (failed && spoken.current !== word) {
      spoken.current = word;
      speak(word);
    }
  }, [failed, word]);
  const voice = failed ? { status: 'idle', play: () => speak(word) } : audio;

  const act = (action) => {
    setGame((current) => applyLadder(current, action));
    if (action.a === 'put' || action.a === 'next' || action.a === 'show') setSelected(null);
  };
  const start = (id) => {
    setGame(newLadder(id));
    setSelected(null);
  };

  // After a right Check the next word comes up by itself, as a tutor would say it.
  useEffect(() => {
    if (!solved || finished) return undefined;
    const timer = setTimeout(() => act({ a: 'next' }), NEXT_DELAY);
    return () => clearTimeout(timer);
  }, [solved, finished, game.chain, game.step]);

  const hint = ladderHint(game);
  const button = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-full px-5 py-2 font-bold shadow-sm';
  let coach = null;
  if (finished) {
    coach = (
      <button type='button' onClick={() => start(nextChain(game.chain))} className={`${button} bg-emerald-600 text-white hover:bg-emerald-700`}>
        Next ladder <ArrowRight aria-hidden='true' className='h-5 w-5' />
      </button>
    );
  } else if (hint) {
    coach = (
      <div className='flex max-w-xl flex-col items-center gap-2 text-center'>
        <p className='flex items-start gap-2 rounded-2xl bg-amber-50 px-3 py-1.5 text-sm font-semibold sm:px-4 sm:py-2 sm:text-base text-amber-950 ring-1 ring-amber-200'>
          <Lightbulb aria-hidden='true' className='mt-0.5 h-5 w-5 shrink-0 text-amber-600' />
          {hint}
        </p>
        {game.tries >= SHOW_AFTER && (
          <button type='button' onClick={() => act({ a: 'show' })} className={`${button} border border-violet-200 bg-white text-violet-800 hover:bg-violet-50`}>
            <Eye aria-hidden='true' className='h-5 w-5' /> Show me
          </button>
        )}
      </div>
    );
  }

  return (
    <div className='flex h-dvh flex-col bg-gradient-to-b from-emerald-50 to-violet-50'>
      <TopBar back='/games' title='Word Ladder' />
      <div className='flex shrink-0 flex-wrap items-center justify-center gap-1.5 px-2 pt-2 sm:gap-2 sm:px-3 sm:pt-3' role='group' aria-label='Sound pattern'>
        {PATTERNS.map((pattern) => {
          const on = chain.pattern === pattern.id;
          return (
            <button
              key={pattern.id}
              type='button'
              aria-pressed={on}
              onClick={() => start(on ? nextChain(game.chain) : chainsFor(pattern.id)[0].id)}
              title={on ? 'Try another ladder with this pattern' : undefined}
              className={`min-h-11 rounded-full px-3 py-2 text-sm font-bold sm:px-4 shadow-sm sm:text-base ${on ? 'bg-violet-600 text-white' : 'bg-white text-violet-700 hover:bg-violet-50'}`}
            >
              {pattern.title}
            </button>
          );
        })}
      </div>
      <p className='shrink-0 px-3 pt-1 text-center text-xs font-semibold text-slate-600 sm:pt-2 sm:text-sm'>
        Ladder {chainsFor(chain.pattern).indexOf(chain) + 1} of {chainsFor(chain.pattern).length} · Word {game.step + 1} of {chain.words.length}
      </p>
      <main className='flex min-h-0 flex-1 flex-col'>
        <LadderBoard key={game.chain} game={board} selected={selected} onSelect={setSelected} onAct={act} audio={voice} coach={coach} />
      </main>
    </div>
  );
}
