import { RefreshCw, Volume2 } from 'lucide-react';
import WordBubble from './WordBubble.jsx';
import TipsCarousel from './TipsCarousel.jsx';
import PhonemeBubbles from './PhonemeBubbles.jsx';
import CelebrationOverlay from './CelebrationOverlay.jsx';
import ProgressBar from './ProgressBar.jsx';
import { useLadderSpace } from '../../ladder/useLadderSpace.js';
import './pop.css';

function RoomArea({ children }) {
  const host = useLadderSpace(5);
  return <div ref={host} className="relative h-full min-h-0"><div className="absolute inset-0 overflow-auto overscroll-contain">{children}</div></div>;
}

export default function PhonemeBoard({ state, total, audio, onIntent, solo, tutor }) {
  const { word, phase, tiles, selected, feedback, level, solved, options } = state;
  const hidden = options?.listen && !tutor && phase !== 'celebrating';
  const split = () => {
    if (tutor) audio.play();
    onIntent({ type: 'split' });
  };
  const select = tile => {
    if (tutor && !selected.some(t => t.id === tile.id)) audio.hearSound(tile.voice);
    onIntent({ type: 'toggleTile', id: tile.id });
  };
  const size = state.size ?? word.phonemes?.length;
  const board = (
    <div data-pop-board className={`flex min-w-0 flex-col ${solo ? 'flex-1' : 'min-h-full'}`}>
      <main className="relative flex flex-1 flex-col items-center justify-center gap-4 px-3 py-4">
        {phase === 'word' ? hidden ? (
          <>
            <button type="button" onClick={audio.play} className="flex min-h-14 items-center gap-3 rounded-full bg-violet-700 px-7 py-4 text-2xl font-bold text-white shadow-lg hover:bg-violet-800">
              <Volume2 aria-hidden="true" /> Hear word
            </button>
            <button type="button" onClick={split} className="min-h-11 rounded-full bg-white px-6 py-2 font-bold text-violet-800 shadow">Show tiles</button>
          </>
        ) : (
          <>
            <WordBubble key={word.word} word={word} onSplit={split} />
            {tutor && options?.listen && <p className="text-violet-800">Only you see the word.</p>}
            {!tutor && !options?.listen && <TipsCarousel />}
          </>
        ) : (
          <PhonemeBubbles tiles={tiles} size={size} selected={selected} feedback={feedback}
            checked={state.checked} mouth={options?.mouth} locked={phase === 'celebrating'}
            onTileClick={select}
            onCheck={!tutor && (() => onIntent({ type: 'check' }))} onHearWord={!tutor && audio.play} onHearSound={audio.hearSound} />
        )}
        {!tutor && audio.status === 'blocked' && <p role="status" className="font-bold text-violet-800">Tap the speaker to turn on sound.</p>}
        {!tutor && audio.status === 'failed' && <p role="alert" className="text-amber-900">Audio unavailable. Tap the speaker to retry.</p>}
        <CelebrationOverlay show={phase === 'celebrating'} word={word.word} />
      </main>
      {!tutor && <footer className="border-t bg-white px-3 py-2">
        <div className="mx-auto flex max-w-7xl items-center gap-2">
          <ProgressBar level={level} focused={Boolean(options?.focus || hidden)} solvedCount={solved.size} total={total} />
          {phase !== 'word' && (
            <button type="button" onClick={() => onIntent({ type: 'next' })}
              className="flex min-h-11 items-center gap-2 whitespace-nowrap rounded-full border-2 border-purple-600 px-3 py-2 text-sm font-bold text-purple-700 hover:bg-purple-50">
              <RefreshCw className="size-4" aria-hidden="true" /> Next word
            </button>
          )}
        </div>
      </footer>}
    </div>
  );
  return solo ? board : <RoomArea>{board}</RoomArea>;
}
