import { useReducer } from 'react';
import { wordLists } from '../data/wordLists.js';
import { LEVELS, POINTS_PER_WORD, randomItem } from './logic.js';
import { defaults, emptyReport, recordCheck } from './practice.js';

// phase: 'word' (whole word showing) -> 'tiles' (split into sounds) -> 'celebrating'
export function init({ level, lists }) {
  return {
    level,
    options: defaults, report: emptyReport(), round: 1,
    solved: new Set(),
    word: randomItem(lists[level]),
    phase: 'word',
    tiles: [],
    selected: [],
    feedback: null, // 'wrong-order' | 'incomplete' | null
    score: 0,
    streak: 0,
  };
}

export function reducer(state, action) {
  switch (action.type) {
    // Adopts a game state from elsewhere (the tutor's copy, when a student or a reconnect needs it)
    case 'restore':
      return action.state;

    case 'split':
      if (state.phase !== 'word') return state;
      return { ...state, phase: 'tiles', tiles: action.tiles, selected: [], feedback: null };

    case 'toggleTile': {
      if (state.phase !== 'tiles') return state;
      const at = state.selected.findIndex((t) => t.id === action.tile.id);
      // Tapping a chosen sound un-chooses it and everything after it.
      if (at < 0 && state.word && state.selected.length >= state.word.phonemes.length) return state;
      const selected = at >= 0 ? state.selected.slice(0, at) : [...state.selected, action.tile];
      return { ...state, selected, feedback: null, checked: false, assisted: state.assisted || Boolean(action.tutor) };
    }

    case 'demonstrate':
      return { ...state, selected: action.selected, assisted: true, checked: false, feedback: null };

    case 'correct':
      if (state.phase !== 'tiles') return state;
      return {
        ...state,
        phase: 'celebrating',
        report: recordCheck(state, true),
        solved: new Set(state.solved).add(state.word.word),
        score: state.score + POINTS_PER_WORD * state.level,
        streak: state.streak + 1,
        feedback: null,
      };

    case 'miss':
      if (state.phase !== 'tiles') return state;
      if (action.reason === 'incomplete') return { ...state, feedback: action.reason };
      if (state.checked) return state;
      return { ...state, feedback: action.reason, streak: 0, checked: true, retried: true, report: recordCheck(state, false) };

    // The message fades, but the student's sounds stay put: they can see what to change, and tap to undo
    case 'clearFeedback':
      return { ...state, feedback: null };

    case 'options':
      return { ...state, options: action.options };

    case 'next': {
      const { level, solved, word } = action.next;
      // Changing a setting mid-word re-deals that word; a wrong try or help already given still counts.
      const same = action.keep && word?.word === state.word?.word;
      return { ...state, level, solved, word, options: action.options ?? state.options, round: (state.round ?? 0) + 1,
        checked: false, assisted: same ? state.assisted : false, retried: same ? state.retried : false,
        phase: 'word', tiles: [], selected: [], feedback: null };
    }

    default:
      return state;
  }
}

// Publication context travels with the state that produced it. A delayed effect must
// never publish an old activity as though it belonged to the newly selected page.
export function publicationReducer(entry, action) {
  const state = reducer(entry.state, action);
  return state === entry.state ? entry : { state, context: action.publicationContext };
}

export function useGameState(start = { level: LEVELS[0], lists: wordLists }, context) {
  const [entry, dispatch] = useReducer(publicationReducer, { start, context }, ({ start, context }) => ({ state: init(start), context }));
  const act = (action) => dispatch({ ...action, publicationContext: Object.hasOwn(action, 'publicationContext') ? action.publicationContext : context });
  return [entry.state, act, entry.context];
}
