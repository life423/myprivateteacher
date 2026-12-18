import { MAX_DISTRACTORS, MAX_GAPS, MAX_LENGTH, MIN_LENGTH } from '../../shared/bridge.js';
import { Eye, RefreshCw } from 'lucide-react';
import TurnControls from '../whiteboard/controls/TurnControls.jsx';
import BridgeBoard from './BridgeBoard.jsx';

const options = (from, to) => Array.from({ length: to - from + 1 }, (_, i) => from + i);

function BridgeSettings({ bridge, close }) {
  const { settings, changeSettings } = bridge;
  return (
    <div className='flex flex-col gap-4'>
      <p>Choose the letters for your next bridge.</p>
      <div className='grid gap-4'>
        <label className='flex flex-col gap-1 text-sm font-semibold text-slate-700'>
          Letters in the row
          <select
            value={settings.length}
            onChange={(e) => changeSettings({ length: Number(e.target.value) })}
            className='rounded-xl border-2 border-slate-200 px-3 py-2 text-base font-normal'
          >
            {options(MIN_LENGTH, MAX_LENGTH).map((n) => (
              <option key={n} value={n}>{n}</option>
            ))}
          </select>
        </label>
        <label className='flex flex-col gap-1 text-sm font-semibold text-slate-700'>
          Missing letters
          <select
            value={settings.gaps}
            onChange={(e) => changeSettings({ gaps: Number(e.target.value) })}
            className='rounded-xl border-2 border-slate-200 px-3 py-2 text-base font-normal'
          >
            {options(1, Math.min(MAX_GAPS, settings.length - 1)).map((n) => (
              <option key={n} value={n}>{n}</option>
            ))}
          </select>
        </label>
        <label className='flex flex-col gap-1 text-sm font-semibold text-slate-700'>
          Extra letters to avoid
          <select
            value={settings.distractors}
            onChange={(e) => changeSettings({ distractors: Number(e.target.value) })}
            className='rounded-xl border-2 border-slate-200 px-3 py-2 text-base font-normal'
          >
            {options(0, MAX_DISTRACTORS).map((n) => (
              <option key={n} value={n}>{n}</option>
            ))}
          </select>
        </label>
      </div>
      <button type="button" className="bingo-primary" onClick={() => { bridge.start(); close(); }}>New bridge</button>
    </div>
  );
}

export function bridgeActivity(bridge) {
  const { game, selected, setSelected, place, showNext, start, stop } = bridge;
  const remaining = game.slots.filter(slot => game.placed[slot] === undefined);
  const done = !remaining.length;
  const filled = game.slots.length - remaining.length;
  return {
    id: 'bridge', stop, score: `${filled} of ${game.slots.length} filled`,
    field: <BridgeBoard game={game} selected={selected} onSelect={setSelected} onPlace={place} />,
    settings: close => <BridgeSettings bridge={bridge} close={close} />,
    controls: () => <TurnControls cue={done ? '✓' : game.letters[remaining[0]]}
      step={done ? 'Complete' : 'Next gap'} title={done ? 'Bridge built!' : `After ${game.letters[remaining[0] - 1]}`}
      success={done} feedback={done ? 'All gaps filled.' : game.miss ? `Tried ${game.miss.letter}. Try again.` : 'Waiting for student'}
      help={{ text: 'Show gap', name: 'Show me the next gap', Icon: Eye, run: showNext, disabled: done }}
      action={{ text: 'New bridge', Icon: RefreshCw, run: start, reveal: !done }} />,
  };
}
