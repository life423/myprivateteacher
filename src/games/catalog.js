import { hasAccess } from '../account/account.js';

// The reading games on the public site, in the order they are shown.
// solo: the page to play on your own, or null while a game only runs in a live lesson.
export const GAMES = [
  {
    id: 'ladder',
    name: 'Word Ladder',
    tag: 'Sound swap',
    tone: 'green',
    line: 'Change one sound at a time to climb from cat to mop.',
    solo: '/word-ladder',
    isNew: true,
  },
  {
    id: 'bingo',
    name: 'Sound Bingo',
    tag: 'Sound to spelling',
    tone: 'sky',
    line: 'Hear a sound, tap the letters that spell it, and fill a line to win.',
    solo: '/sound-bingo',
  },
  {
    id: 'pop',
    name: 'Phoneme Pop',
    tag: 'Segmenting',
    tone: 'violet',
    line: 'Hear a word, split it into its sounds, and build it again.',
    solo: '/phoneme-pop',
  },
  {
    id: 'bridge',
    name: 'Alphabet Bridge',
    tag: 'Letter order',
    tone: 'amber',
    line: 'Fill in the missing letters to finish the bridge.',
    solo: '/bridge',
  },
];

export const gameById = (id) => GAMES.find((game) => game.id === id);

// Colors for each game's skill tag and picture background.
export const TONES = {
  green: { tag: 'bg-emerald-100 text-emerald-800', art: 'bg-emerald-50/60' },
  sky: { tag: 'bg-sky-100 text-sky-800', art: 'bg-sky-50/70' },
  violet: { tag: 'bg-violet-100 text-violet-800', art: 'bg-violet-50/70' },
  amber: { tag: 'bg-amber-100 text-amber-900', art: 'bg-amber-50/70' },
};

// Where "Use in a lesson" goes: straight to teaching for a subscribed tutor, otherwise the trial.
export const lessonPath = (tutor) => (hasAccess(tutor) ? '/whiteboard/teach' : '/trial');
