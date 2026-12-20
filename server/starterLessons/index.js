import { createHash } from 'node:crypto';
import { cleanLessonInput, parseLessonGame } from '../../shared/lessons.js';
import { STARTER_LESSONS } from './catalog.js';
import { STARTER_WORKSHEETS } from '../starterWorksheets/catalog.js';

// The ready-made lessons ship with the app, like the starter worksheets: they are not in the
// database, every tutor has them on any server, and they survive every deploy. "Use this lesson"
// makes the tutor's own private copy, which opens straight in the classroom.
export const starterLessonId = (id) => `ready-${id}`;
const GAME_NAMES = { phoneme: 'Phoneme Pop', ladder: 'Word Ladder', bingo: 'Sound Bingo', bridge: 'Alphabet Bridge' };
const tilesOf = (word) => word.split(' ');
const spelled = (word) => tilesOf(word).join('');

// Every tile a word list needs, as few as possible: a tile used twice in one word appears twice.
export function tileBank(words) {
  const need = new Map();
  for (const word of words) {
    const counts = new Map();
    for (const tile of tilesOf(word)) counts.set(tile, (counts.get(tile) || 0) + 1);
    for (const [tile, count] of counts) need.set(tile, Math.max(need.get(tile) || 0, count));
  }
  return [...need].flatMap(([tile, count]) => Array(count).fill(tile)).join(' ');
}

function activities(lesson) {
  const { sound, warmUp, build, dictation, worksheet, game } = lesson;
  const words = build.words || [];
  const boxes = words.length ? Math.max(...words.map((word) => tilesOf(word).length)) : 0;
  const { id: gameId } = parseLessonGame(game);
  return [
    {
      id: 'warm-up', type: 'review', title: 'Warm up: the new sound',
      letters: warmUp.tiles, sounds: warmUp.sounds, cardIds: warmUp.pictures,
      directions: [
        `Model: Show the mouth card in This lesson and say the sound: ${sound}. Point to the keyword picture and say its first sound.`,
        'Practice: Tap a tile, your student says its sound. Mix in the review tiles so the new sound has to be heard, not guessed.',
        'Check: Say a sound; your student finds and moves the tile that spells it.',
      ].join('\n'),
    },
    build.changes ? {
      id: 'build', type: 'build', title: 'Build words: add magic e',
      letters: build.letters, boxes: 0, cardIds: build.pictures, targets: build.changes.join('\n'),
      directions: [
        'Model: Build cap with the tiles and read it. Add e to the end and read cape. The e is silent and makes the a say its name.',
        'Practice: Say each pair below. Your student builds the short word, reads it, adds e and reads the new word.',
        'Check: Put a word picture on the board and ask your student to build its word.',
      ].join('\n'),
    } : {
      id: 'build', type: 'build', title: `Build words in ${boxes} sound boxes`,
      letters: tileBank(words), boxes, cardIds: build.pictures, targets: words.map(spelled).join('\n'),
      directions: [
        `Model: Say ${spelled(words[0])}, tap a box for each sound, then move one tile into each box and blend the word.`,
        'Practice: Say each word below, or show its picture from This lesson. Your student taps the boxes, builds the word and reads it back.',
        'Check: Change one tile and ask what the new word is.',
      ].join('\n'),
    },
    {
      id: 'dictation', type: 'dictation', title: 'Dictation: hear it, write it',
      boxes: build.changes ? 3 : boxes, // the dictation words follow the build words' pattern targets: [...dictation.words, dictation.sentence].join('\n'),
      directions: [
        'Practice: Say each word. Your student says it back, taps a box for each sound, then writes it on the board.',
        'Check: Say the sentence. Your student repeats it, writes it, then reads it back to you.',
      ].join('\n'),
    },
    {
      id: 'worksheet', type: 'read', title: 'Worksheet: read and write',
      worksheet,
      directions: [
        'Practice: Tap the worksheet in This lesson to open it, then share it Side by side and read it together. Give it to your student to write on.',
        'Check: Listen for the new sound in every word your student reads.',
      ].join('\n'),
    },
    {
      id: 'game', type: 'review', title: `Game: ${GAME_NAMES[gameId]}`,
      game,
      directions: `Practice: Tap ${GAME_NAMES[gameId]} in This lesson to start it. Finish on a win.`,
    },
  ];
}

// One line on what the lesson teaches and how it ends, for the Included lessons card.
function describe(lesson) {
  const words = lesson.build.words ? lesson.build.words.slice(0, 4).map(spelled) : lesson.build.changes.slice(0, 3);
  const sheet = STARTER_WORKSHEETS.find((item) => item.id === lesson.worksheet)?.name;
  const game = GAME_NAMES[parseLessonGame(lesson.game).id];
  return `Teaches ${lesson.sound}. Build ${words.join(', ')} ${lesson.build.words ? 'in sound boxes' : 'with tiles'}, then dictation, the ${sheet} worksheet and ${game}.`;
}
const hash = (value) => createHash('sha256').update(value).digest('hex');
const TEMPLATES = STARTER_LESSONS.map((lesson, index) => {
  const clean = cleanLessonInput({ title: lesson.title, activities: activities(lesson) });
  const content = {
    id: starterLessonId(lesson.id), schemaVersion: 1, title: clean.title,
    description: describe(lesson),
    knownLetters: [...lesson.known], wordChain: [], readingLines: [], activities: clean.activities, assets: [],
  };
  return { ...content, sourceHash: hash(JSON.stringify(content)), skill: lesson.skill, order: index + 1 };
});
const byId = new Map(TEMPLATES.map((template) => [template.id, template]));

export const starterLessonTemplates = () => TEMPLATES;
const summary = ({ id, title, description, knownLetters, activities: steps, skill, order }) => ({ id, title, description, knownLetters: [...knownLetters], activityCount: steps.length, skill, order, builtIn: true });

// The cloud's published templates first (the original short a practice), then these in teaching order.
export function withStarterLessons(templates) {
  return {
    async list() {
      const cloud = templates ? await templates.list().catch((error) => { console.warn(`Lesson templates list failed: ${error.message}`); return []; }) : [];
      return [...cloud, ...TEMPLATES.map(summary)];
    },
    async get(id) {
      const starter = byId.get(id);
      if (starter) { const { skill: _skill, order: _order, ...template } = starter; return structuredClone(template); }
      return templates ? templates.get(id) : null;
    },
    async image(id, assetId) { return byId.has(id) || !templates ? null : templates.image(id, assetId); },
    publish: templates?.publish ? (...args) => templates.publish(...args) : undefined,
  };
}
