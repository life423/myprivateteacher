import { useEffect, useRef } from 'react';
import { useWordAudio } from '../../useWordAudio.js';
import { popSounds } from '../../../shared/popSounds.js';
import { soundId } from '../../../shared/soundIds.js';
import { speak } from '../speechUtils.js';

// Compare actual game transitions, not object identity. Classroom updates
// recreate the whole state, and tablet rotation can remount the visible board.
export function usePopAudio(state, cue, tutor = false) {
  const audio = useWordAudio(cue, null, state?.round);
  const last = useRef(null);
  const word = state?.word?.word;
  useEffect(() => {
    const previous = last.current;
    last.current = state;
    if (!state || tutor) return;
    const changed = !previous || previous.round !== state.round || previous.cue !== state.cue;
    const { phase, selected, feedback } = state;
    if (changed || phase !== previous.phase) {
      if (phase === 'tiles' || (phase === 'word' && state.options?.listen)) {
        if (cue) audio.announce(cue);
        else if (word) speak(word);
      } else if (phase === 'celebrating') {
        if (cue) audio.feedback(cue, popSounds.correct);
        else if (word) speak(word + '. Great job!');
      }
    } else if (feedback && feedback !== previous.feedback) {
      audio.feedback(feedback === 'incomplete' ? popSounds.incomplete : popSounds.wrong);
    } else if (selected.length && selected.at(-1)?.id !== previous.selected.at(-1)?.id &&
      selected.length >= previous.selected.length) {
      const tile = selected.at(-1);
      audio.announce(popSounds[tile.voice || soundId(tile.sound, word)]);
    }
  }, [state, cue, word, tutor, audio.announce, audio.feedback]);
  return {
    ...audio,
    hearSound: id => audio.hearClip(popSounds[id]),
    play: cue ? audio.play : () => { if (word) speak(word); },
  };
}
