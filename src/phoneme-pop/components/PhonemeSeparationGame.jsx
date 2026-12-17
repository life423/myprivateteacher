import { useEffect, useState } from 'react';
import { usePhonemeGame } from '../game/usePhonemeGame.js';
import { usePopAudio } from '../game/usePopAudio.js';
import { popWords } from '../../../shared/popWords.js';
import GameHeader from './GameHeader.jsx';
import InstructionsPanel from './InstructionsPanel.jsx';
import PhonemeBoard from './PhonemeBoard.jsx';
import { Practice, PracticeReport } from './Practice.jsx';

export default function PhonemeSeparationGame() {
  const game = usePhonemeGame();
  const { state, bank, act, total } = game;
  const audio = usePopAudio(state, popWords[state.word.word]);
  const [showInstructions, setShowInstructions] = useState(false);
  useEffect(() => {
    const url = new URL(window.location.href);
    if (!url.searchParams.has('level')) return;
    url.searchParams.delete('level');
    window.history.replaceState(window.history.state, '', url.pathname + url.search + url.hash);
  }, []);

  return (
    <div className="flex min-h-dvh flex-col bg-gradient-to-b from-blue-50 to-purple-50">
      <GameHeader focused={Boolean(state.options?.focus)} showInstructions={showInstructions} onToggleInstructions={() => setShowInstructions(!showInstructions)}
        level={state.level} levels={bank.levels} onChooseLevel={level => act({ type: 'chooseLevel', level })}
        score={state.score} streak={state.streak} />
      {showInstructions && <InstructionsPanel onClose={() => setShowInstructions(false)} />}
      <div className="mx-auto grid w-full max-w-xl items-start gap-2 px-3 pt-3 sm:grid-cols-2">
        <Practice game={game} />
        <PracticeReport report={state.report} />
      </div>
      <PhonemeBoard solo state={state} audio={audio} total={total} onIntent={act} />
    </div>
  );
}
