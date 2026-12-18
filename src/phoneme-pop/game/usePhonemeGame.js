import { useEffect, useRef, useState } from 'react';
import { init, useGameState } from './useGameState.js';
import { checkAnswer, randomItem } from './logic.js';
import { BUILT_IN, rememberLevel, useWordBank, wantedLevel } from './wordBank.js';
import { defaults, demonstrate, nextPractice, practiceLists, roundTiles } from './practice.js';
import { popWords } from '../../../shared/popWords.js';

const CELEBRATION_MS = 2500; // Let the last sound, word and praise finish.
const FEEDBACK_MS = 1600;

// Phoneme Pop's game, run in one place: the solo page, or the tutor's whiteboard. Every change
// goes through act() as an intent (see shared/phoneme.js). `onChange` gets the state after each
// change, so the whiteboard can send it to the student. The learner's device owns playback.
export function usePhonemeGame({ onChange, context, isCurrentContext, enabled = true } = {}) {
  const bank = useWordBank();
  const bankRef = useRef(bank);
  bankRef.current = bank;
  const [want] = useState(wantedLevel); // the level asked for (a link, or last time); may be only in the server's bank
  const [state, dispatch, stateContext] = useGameState({ level: BUILT_IN.words[want] ? want : 1, lists: BUILT_IN.words }, context);
  const current = (origin) => !isCurrentContext || isCurrentContext(origin);
  const change = (action, origin = context) => { if (current(origin)) dispatch({ ...action, publicationContext: origin }); };
  const stateRef = useRef(state);
  const lastShuffle = useRef([]);
  stateRef.current = state;
  const settled = useRef(false); // the starting level is decided (or the player picked one)

  const chooseLevel = (next, origin = context, options = { ...defaults, ...stateRef.current.options, focus: '' }) => {
    const list = practiceLists(bankRef.current.words, next, options)[next];
    if (list?.length) change({ type: 'next', options, next: { level: next, solved: new Set(), word: randomItem(list) } }, origin);
  };

  const configure = patch => {
    const s = stateRef.current;
    const options = { ...defaults, ...s.options, ...patch };
    if ('focus' in patch || ('listen' in patch && !popWords[s.word.word])) {
      chooseLevel(s.level, context, options);
    } else if (('listen' in patch || 'extras' in patch) && s.phase !== 'celebrating') {
      // The same word, re-dealt with new tiles: keep what the child already tried on it.
      change({ type: 'next', options, keep: true, next: { level: s.level, word: s.word, solved: s.solved } });
    } else change({ type: 'options', options });
  };

  // A level only the server's bank has (a link to level 4, say) starts as soon as the bank arrives.
  useEffect(() => {
    if (settled.current || !bank.words[want]?.length) return;
    settled.current = true;
    if (want !== stateRef.current.level) chooseLevel(want);
  }, [bank]);

  useEffect(() => rememberLevel(state.level), [state.level]);

  const goToNextWord = (origin = context) => {
    if (!current(origin)) return;
    const next = nextPractice(stateRef.current, bankRef.current.words);
    if (next) change({ type: 'next', next }, origin);
    else chooseLevel(Number(Object.keys(bankRef.current.words)[0]), origin, defaults);
  };

  // Timers live in effects, so moving to another word cancels them automatically.
  useEffect(() => {
    if (!enabled || !current(stateContext) || state.phase !== 'celebrating') return undefined;
    const timer = setTimeout(() => goToNextWord(stateContext), CELEBRATION_MS);
    return () => clearTimeout(timer);
  }, [state.phase, state.word, stateContext, enabled]);

  useEffect(() => {
    if (!enabled || !current(stateContext) || !state.feedback) return undefined;
    const timer = setTimeout(() => change({ type: 'clearFeedback' }, stateContext), FEEDBACK_MS);
    return () => clearTimeout(timer);
  }, [state.feedback, stateContext, enabled]);

  useEffect(() => {
    if (onChange && current(stateContext)) onChange(state, stateContext);
  }, [state, stateContext]);

  // Applies one intent: from this screen's own taps, or from a student's (already checked).
  const act = (intent, origin = context, tutor = false) => {
    if (!current(origin)) return;
    const s = stateRef.current;
    switch (intent.type) {
      case 'toggleTile': {
        const tile = s.tiles.find((t) => t.id === intent.id);
        if (tile) change({ type: 'toggleTile', tile, tutor }, origin);
        return;
      }
      case 'split': {
        if (s.phase !== 'word') return;
        const tray = roundTiles(s.word, lastShuffle.current, s.options?.extras);
        if (!tray) return goToNextWord(origin);
        lastShuffle.current = tray.previous;
        change({ type: 'split', tiles: tray.tiles }, origin);
        return;
      }
      case 'check': {
        if (s.phase !== 'tiles') return;
        const result = checkAnswer(s.selected, s.word);
        change(result === 'correct' ? { type: 'correct' } : { type: 'miss', reason: result }, origin);
        return;
      }
      case 'next':
        goToNextWord(origin);
        return;
      case 'chooseLevel':
        settled.current = true;
        chooseLevel(intent.level, origin);
        return;
      // The tutor's demonstration: picks the next sound in the word, as the student should
      case 'showNext': {
        if (s.phase !== 'tiles') return;
        change({ type: 'demonstrate', selected: demonstrate(s) }, origin);
        return;
      }
      default:
    }
  };

  const restart = (origin = context) => {
    if (!current(origin)) return null;
    const lists = bankRef.current.words;
    const level = lists[stateRef.current.level]?.length ? stateRef.current.level : 1;
    const next = init({ level, lists });
    change({ type: 'restore', state: next }, origin);
    return next;
  };

  const total = practiceLists(bank.words, state.level, state.options)[state.level]?.length || 0;
  return { state, bank, total, configure, act, restart, restore: (next, origin = context) => change({ type: 'restore', state: next }, origin) };
}
