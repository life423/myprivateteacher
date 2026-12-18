import { Check, Eye, Split, SkipForward, Undo2 } from 'lucide-react';
import TurnControls from '../../whiteboard/controls/TurnControls.jsx';
import { Practice, PracticeReport } from './Practice.jsx';
import PhonemeBoard from './PhonemeBoard.jsx';

function PopSettings({ phoneme, close }) {
  const { bank, state, act } = phoneme;
  return (
    <div className="flex flex-col gap-3">
      <div role="group" aria-label="Level" className="grid grid-cols-2 gap-2">
        {bank.levels.map(({ level }) => {
          const active = !state.options?.focus && state.level === level;
          return <button key={level} type="button" aria-pressed={active} onClick={() => act({ type: 'chooseLevel', level })}
            className={`min-h-11 rounded-lg px-3 py-2 text-sm font-bold ${active ? 'bg-violet-600 text-white' : 'bg-slate-100 text-slate-700 hover:bg-violet-50'}`}>
            Level {level}
          </button>;
        })}
      </div>
      <Practice game={phoneme} />
      <PracticeReport report={state.report} />
      <button type="button" className="bingo-primary" onClick={close}>Done</button>
    </div>
  );
}

export function popActivity(phoneme, audio) {
  const { state, act, total, stop } = phoneme;
  const { phase, word, selected, checked, feedback, options, level, solved } = state;
  const count = word.phonemes.length;
  const whole = phase === 'word';
  const won = phase === 'celebrating';
  const progress = options?.focus ? 'Practice' : `Level ${level}`;
  const response = won ? 'Well done!' : checked || feedback === 'wrong-order' ? 'Check the order.'
    : feedback ? 'Use all sounds.' : whole ? 'Ready to split' : `${selected.length} of ${count} chosen`;
  return {
    id: 'phoneme', stop, score: `${progress} · ${solved.size} of ${total} solved`,
    field: <PhonemeBoard tutor audio={audio} state={state} onIntent={act} />,
    settings: close => <PopSettings phoneme={phoneme} close={close} />,
    controls: () => <TurnControls cue={word.word} audio={audio} replay="Hear the word again"
      step={progress} title={won ? 'Correct!' : `${count} sounds`} feedback={response} success={won}
      help={{ text: 'Show sound', name: 'Show me the next sound', Icon: Eye, disabled: phase !== 'tiles', run: () => act({ type: 'showNext' }) }}
      action={whole ? { text: 'Split word', Icon: Split, run: () => { audio.play(); act({ type: 'split' }); } }
        : { text: 'Check word', Icon: Check, disabled: won || checked || !selected.length, run: () => act({ type: 'check' }) }}
      tools={[
        { text: 'Undo', Icon: Undo2, disabled: won || !selected.length, run: () => act({ type: 'toggleTile', id: selected.at(-1).id }) },
        { text: 'Next word', Icon: SkipForward, run: () => act({ type: 'next' }) },
      ]} />,
  };
}
