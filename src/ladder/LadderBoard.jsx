import { useLayoutEffect } from 'react';
import { Check, MoveHorizontal, Volume2, X } from 'lucide-react';
import { useLadderSpace } from './useLadderSpace.js';
import './ladder.css';
import '@fontsource-variable/lexend';
import { tileKind } from '../../shared/tiles.js';
import { useTileDrag } from '../useTileDrag.js';

// The tutor supplies a private plan and a separate Check action. Otherwise
// only show words already climbed, the boxes and the tiles.
// A tile can be dragged into a box, a placed tile dragged to another box (swapping with what's
// there) or off the boxes to empty its box. Tapping works too: pick a tile, then tap its box;
// tapping a filled box with no tile picked empties it.

const TILE = {
  vowel: 'border-amber-600 bg-amber-200 text-slate-900',
  consonant: 'border-slate-400 bg-white text-slate-900',
  team: 'border-blue-500 bg-blue-200 text-slate-900',
};
const BOX = {
  right: 'border-emerald-600 bg-emerald-50',
  moved: 'border-amber-500 bg-amber-50',
  wrong: 'border-slate-400 bg-slate-100',
};
const MARK_ICON = { right: Check, moved: MoveHorizontal, wrong: X };
const MARK_LABEL = { right: 'right sound, right box', moved: 'this sound goes in another box', wrong: 'not a sound in this word' };

function WordCue({ audio, solved, children }) {
  const { play, status } = audio;
  return (
    <>
      <button type="button" onClick={play} title="Hear word"
        className={`inline-flex min-h-11 items-center gap-2 rounded-full px-3 py-1 text-base font-bold shadow-sm ${status === 'playing' ? 'ring-4 ring-violet-300' : ''} ${solved ? 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200' : 'bg-violet-600 text-white hover:bg-violet-700'}`}>
        <Volume2 aria-hidden="true" className="h-5 w-5" />
        <span className="sr-only">Hear </span>
        {children}
      </button>
      {status === 'blocked' && <span role="status" className="text-sm font-semibold text-violet-800">Tap the speaker to hear the word.</span>}
      {status === 'failed' && <span role="alert" className="text-sm font-semibold text-amber-900">Audio unavailable. Tap the speaker to retry.</span>}
    </>
  );
}

export default function LadderBoard({ game, selected, onSelect, onAct, audio, plan, coach }) {
  const host = useLadderSpace(game.boxes.length);
  const { completed: done, finished } = game;
  const solved = game.check?.solved;
  const marks = game.check?.marks;
  const checked = Boolean(marks);
  useLayoutEffect(() => {
    host.current.firstElementChild.scrollTop = 0;
  }, [game.step, checked, host]);
  const full = game.boxes.every((tile) => tile !== null);
  const drag = useTileDrag((from, target) => {
    const box = target === null ? null : Number(target);
    if (from.box === undefined) {
      if (box !== null) onAct({ a: 'put', box, tile: from.tile });
    } else if (box === null) onAct({ a: 'clear', box: from.box });
    else if (box !== from.box) {
      const there = game.boxes[box];
      onAct({ a: 'put', box, tile: from.tile });
      onAct(there ? { a: 'put', box: from.box, tile: there } : { a: 'clear', box: from.box });
    }
    onSelect(null);
  }, { enabled: !solved });
  const tapBox = (box) => {
    if (solved) return;
    if (selected) onAct({ a: 'put', box, tile: selected });
    else if (game.boxes[box] !== null) onAct({ a: 'clear', box });
  };

  let status;
  if (finished) status = <span className='text-emerald-700'>🎉 You climbed the whole ladder!</span>;
  else if (solved) status = <span className='text-emerald-700'>{game.check.shown ? 'Read it aloud.' : 'You built it!'} Listen for the next word.</span>;
  else if (marks) status = <span className='text-slate-800'>Keep ✓, move ↔, and try a new sound for ×.</span>;
  else if (selected) status = <span className='text-slate-700'>Now tap the box for <strong>{selected}</strong>.</span>;
  else if (game.step === 0) status = <span className='text-slate-600'>Listen. Drag a tile to a box, or tap the tile, then the box.</span>;
  else status = <span className='text-slate-600'>Change <strong>one</strong> sound.</span>;

  return (
    <div ref={host} className="ladder-space">
      <div className="ladder-scroll">
        <div data-ladder-board>
          {plan || <ol aria-label='Words climbed' className='flex min-h-9 flex-wrap items-center justify-center gap-2'>
            {done.map((word, i) => (
              <li key={word} className='flex items-center gap-2'>
                {i > 0 && <span aria-hidden='true' className='text-slate-400'>→</span>}
                {solved && i === game.step && game.cue
                  ? <WordCue audio={audio} solved>{word} ✓</WordCue>
                  : <span className='rounded-full bg-emerald-100 px-3 py-1 text-base font-bold text-emerald-800'>{word} <span aria-hidden='true'>✓</span></span>}
              </li>
            ))}
            {!finished && <li className='flex items-center gap-2'>
              {done.length > 0 && <span aria-hidden='true' className='text-slate-400'>→</span>}
              {!solved && game.cue
                ? <WordCue audio={audio}>Word {game.step + 1}</WordCue>
                : <span className='rounded-full bg-violet-600 px-3 py-1 text-base font-bold text-white'>{solved ? 'Next word' : `Word ${game.step + 1}`}</span>}
            </li>}
          </ol>}

          <div role='group' aria-label='Sound boxes' className="ladder-boxes" style={{ '--count': game.boxes.length }}>
            {game.boxes.map((tile, box) => {
              const mark = marks?.[box];
              const Icon = MARK_ICON[mark];
              const label = `Box ${box + 1}: ${tile ?? 'empty'}${mark ? `, ${MARK_LABEL[mark]}` : ''}${selected && !solved ? `. Put ${selected} here` : ''}`;
              return (
                <button
                  key={box}
                  type='button'
                  data-ladder-box={box}
                  data-drop-target={box}
                  data-mark={mark || undefined}
                  onClick={() => tapBox(box)}
                  disabled={solved}
                  aria-label={label}
                  className={`rounded-2xl border-4 transition-colors motion-reduce:transition-none ${mark ? BOX[mark] : selected ? 'border-violet-400 bg-violet-50 hover:bg-violet-100' : 'border-slate-300 bg-white'} ${!tile && !mark ? 'border-dashed' : ''} disabled:cursor-default disabled:opacity-100`}
                >
                  {tile && <span {...drag({ box, tile })} className={`ladder-letter rounded-xl border-2 border-b-[5px] font-head font-semibold ${TILE[tileKind(tile)]}`}>{tile}</span>}
                  {Icon && <Icon aria-hidden="true" className="absolute -right-1 -top-1 h-5 w-5 rounded-full bg-slate-900 p-0.5 text-white" />}
                </button>
              );
            })}
          </div>

          <p role='status' aria-live='polite' className='min-h-[1.75rem] text-center text-lg font-semibold'>{status}</p>
          {coach}

          <div role='group' aria-label='Tiles to choose from' className='ladder-tray rounded-2xl border border-slate-200 bg-slate-50'>
            {game.tray.map((tile) => {
              const picked = selected === tile;
              return (
                <button
                  key={tile}
                  type='button'
                  aria-pressed={picked}
                  disabled={solved}
                  {...drag({ tile })}
                  onClick={() => onSelect(picked ? null : tile)}
                  className={`flex items-center justify-center rounded-xl border-2 border-b-[5px] font-head font-semibold transition motion-reduce:transition-none disabled:opacity-40 ${TILE[tileKind(tile)]} ${picked ? 'scale-110 ring-4 ring-violet-400' : 'hover:-translate-y-0.5'}`}
                >
                  {tile}
                </button>
              );
            })}
          </div>

          {!plan && <button
            type='button'
            onClick={() => onAct({ a: 'check' })}
            disabled={!full || solved || Boolean(marks)}
            className='min-h-12 rounded-full bg-violet-600 px-10 py-3 text-lg font-bold text-white shadow hover:bg-violet-700 disabled:opacity-40'
          >
            Check
          </button>}
        </div>
      </div>
    </div>
  );
}
