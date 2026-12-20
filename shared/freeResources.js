// The free printables and online tools on /resources. kind 'pdf' is a printable to download;
// kind 'tool' is a small calculator or generator with its own page (path). Each is our own writing: lesson plans, word lists and
// charts built from common phonics knowledge, in our own words and order. None copies a
// published program's forms, sequence or wording, none copies the app's own tools, and none
// claims to be official. scripts/make-free-resources.mjs draws each PDF and its preview picture.

import { FOUNDER } from './founder.js';

// Who checks every printable before it goes up, as the PDFs and cards name her.
export const REVIEWER = `${FOUNDER.name}, ${[FOUNDER.degree, ...FOUNDER.credentials.filter((c) => c.short === 'LDT' || c.short === 'CALT').map((c) => c.short)].join(', ')}`;

// The tabs on /resources: each is its own page (/resources/<id>) with its own search title.
// intro: the short line over the tab's cards on the All tab.
export const RESOURCE_CATEGORIES = [
  {
    id: 'lesson-planning',
    name: 'Lesson planning',
    heading: 'Free lesson planning printables',
    title: 'Free Orton-Gillingham lesson plan template (PDF)',
    description: 'A free Orton-Gillingham lesson plan template you can type in or print, and a free phonics scope and sequence with a mastery checklist. PDFs, no sign-up.',
    intro: 'Plan each lesson in the same order, and know what to teach next.',
  },
  {
    id: 'word-lists',
    name: 'Word lists',
    heading: 'Free word lists and sentence practice',
    title: 'Free nonsense word lists and decodable sentence ladders',
    description: 'Free printable nonsense word lists by phonics pattern, with scoring, and decodable sentence ladders from short vowels to bossy r. PDFs for tutors, no sign-up.',
    intro: 'Words and sentences for reading practice and quick decoding checks, sorted by pattern.',
  },
  {
    id: 'charts',
    name: 'Charts and posters',
    heading: 'Free phonics charts and posters',
    title: 'Free syllable types chart and spelling rules chart',
    description: 'Free printable phonics charts: the six syllable types and the spelling rules tutors teach most, FLOSS, doubling, drop e and more, each with a practice page.',
    intro: 'Rules to keep in sight during a lesson, each with a practice page.',
  },
  {
    id: 'calculators',
    name: 'Calculators and generators',
    heading: 'Free calculators and word generators for tutors',
    title: 'Free reading fluency calculator and nonsense word generator',
    description: 'Free online tools for reading tutors: a reading fluency (WCPM) calculator with a timer, a nonsense word generator by phonics pattern, and a tutoring rate calculator. No sign-up.',
    intro: 'Quick online helpers: score a fluency check, make a fresh word list, or work out what to charge.',
  },
  {
    id: 'for-parents',
    name: 'For parents',
    heading: 'Free dyslexia resources for parents',
    title: 'Free signs of dyslexia checklist for parents (PDF)',
    description: 'A free printable checklist of the signs of dyslexia at each age, for parents, with space for examples and the next steps to take. Not a diagnosis. PDF, no sign-up.',
    intro: 'For families: what to look for at each age, and what to do next.',
  },
];

export const FREE_RESOURCES = [
  {
    id: 'orton-gillingham-lesson-plan-template',
    kind: 'pdf',
    title: 'Orton-Gillingham lesson plan template',
    line: 'A plan for a multisensory reading lesson, from sound cards to reading in context, and a second page for notes and the next lesson.',
    forWho: 'Dyslexia therapists and structured literacy tutors',
    format: 'PDF · 2 pages · type in it or print it',
    pages: 2,
    category: 'lesson-planning',
    reviewed: true, // Donna has checked it (2026-12-20)
    // The app does this too: say so on the card, as a pointer, not a copy.
    inApp: { text: 'Plan a lesson in My Private Teacher and teach it live from one shared board.', to: '/how-it-works' },
  },
  {
    id: 'phonics-scope-and-sequence',
    kind: 'pdf',
    title: 'Phonics scope and sequence',
    line: 'A teaching order from first sounds to prefixes and suffixes, with example words and a column to mark each skill mastered.',
    forWho: 'Tutors planning what to teach next',
    format: 'PDF · 2 pages · printable checklist',
    pages: 2,
    category: 'lesson-planning',
    reviewed: true, // Donna has checked it (2026-12-20)
    inApp: { text: 'Every step marked Ready lesson has a ready-made lesson in My Private Teacher.', to: '/how-it-works' },
  },
  {
    id: 'nonsense-word-lists',
    kind: 'pdf',
    title: 'Nonsense word lists by phonics pattern',
    line: 'Six graded lists of made-up words, from short vowels to bossy r, so you can check decoding without memorized words getting in the way.',
    format: 'PDF · 2 pages · score box on every list',
    pages: 2,
    category: 'word-lists',
    reviewed: true,
    inApp: { text: 'Build any word on letter tiles and read it together in a live lesson.', to: '/letter-tiles' },
  },
  {
    id: 'decodable-sentence-ladders',
    kind: 'pdf',
    title: 'Decodable sentence ladders',
    line: 'Ten sentence ladders that grow one step at a time, each using one phonics pattern, from short a to bossy r.',
    format: 'PDF · 2 pages · tick each rung',
    pages: 2,
    category: 'word-lists',
    reviewed: true,
    inApp: { text: 'Write sentences on handwriting lines with your student in a live lesson.', to: '/phonics-whiteboard' },
  },
  {
    id: 'syllable-types-chart',
    kind: 'pdf',
    title: 'Six syllable types chart',
    line: 'Closed, open, silent e, vowel team, r-controlled and consonant-le on one chart, with a rule in plain words and example words for each, plus a sorting page.',
    format: 'PDF · 2 pages · chart and practice',
    pages: 2,
    category: 'charts',
    reviewed: true,
    inApp: { text: 'Split words into sounds with sound boxes in a live lesson.', to: '/sound-boxes' },
  },
  {
    id: 'spelling-rules-chart',
    kind: 'pdf',
    title: 'Spelling rules chart',
    line: 'Eight spelling rules tutors teach most, FLOSS, -ck, -tch, -dge, doubling, drop e, y to i and c or k, each with examples, plus a practice page.',
    format: 'PDF · 2 pages · chart and practice',
    pages: 2,
    category: 'charts',
    reviewed: true,
    inApp: { text: 'Practice spelling with letter tiles in sound colors.', to: '/letter-tiles' },
  },
  // New: waiting for Donna to check them, so no reviewed line yet.
  {
    id: 'reading-fluency-calculator',
    kind: 'tool',
    path: '/resources/reading-fluency-calculator',
    action: 'Open the calculator',
    title: 'Reading fluency calculator',
    line: 'Time a reading, enter the words read and the errors, and get words correct per minute (WCPM) and accuracy. Keep a record from week to week.',
    format: 'Online tool · built-in timer · no sign-up',
    category: 'calculators',
    reviewed: false,
    inApp: { text: 'Teach the reading itself live online, on one shared board with video.', to: '/how-it-works' },
  },
  {
    id: 'nonsense-word-generator',
    kind: 'tool',
    path: '/resources/nonsense-word-generator',
    action: 'Make a word list',
    title: 'Nonsense word generator',
    line: 'Pick phonics patterns and vowels and get a fresh list of made-up words for a decoding check. Print it with a score box, or copy it.',
    format: 'Online tool · six patterns · print or copy',
    category: 'calculators',
    reviewed: false,
    inApp: { text: 'Build any word on letter tiles and read it together in a live lesson.', to: '/letter-tiles' },
  },
  {
    id: 'tutoring-rate-calculator',
    kind: 'tool',
    path: '/resources/tutoring-rate-calculator',
    action: 'Work out my rate',
    title: 'Tutoring rate calculator',
    line: 'Work out what to charge per session from the income you want, your costs, cancellations and the unpaid time spent planning.',
    format: 'Online tool · no sign-up',
    category: 'calculators',
    reviewed: false,
    inApp: { text: 'Teach your sessions online from one shared board, free during early access.', to: '/how-it-works' },
  },
  {
    id: 'signs-of-dyslexia-checklist',
    kind: 'pdf',
    title: 'Signs of dyslexia checklist for parents',
    line: 'Signs to look for at each age, from preschool to the teen years, with room for examples and the next steps to take. Not a diagnosis.',
    format: 'PDF · 2 pages · tick boxes and notes',
    pages: 2,
    category: 'for-parents',
    reviewed: false,
    inApp: { text: 'Looking for a tutor who teaches online? See how a lesson works.', to: '/how-it-works' },
  },
];

export const resourceHref = (resource) => (resource.kind === 'tool' ? resource.path : `/resources/${resource.id}.pdf`);

// The parent checklist, in our own words: signs that are worth noticing when several of them
// last. [age group, signs]
export const DYSLEXIA_SIGNS = [
  { age: 'Before school (ages 3 to 5)', signs: [
    'Started talking later than other children',
    'Mixes up sounds in longer words, like "aminal" or "pasghetti", long after friends stop',
    'Finds rhymes hard to hear or to make up',
    'Has trouble learning letter names, even the letters in their own name',
    'Struggles to learn sequences such as the alphabet or the days of the week',
  ] },
  { age: 'Kindergarten to 2nd grade', signs: [
    'Has trouble linking letters to their sounds',
    'Cannot sound out short new words such as "map" or "fin"',
    'Guesses words from the first letter or the picture',
    'Reads a word on one page but not on the next',
    'Reading is slow and choppy, even with short, simple words',
    'Spelling is hard to read, even for words practiced many times',
    'Says reading is hard, or avoids reading aloud',
  ] },
  { age: '3rd grade and up', signs: [
    'Reads well below grade level, or much more slowly than classmates',
    'Skips or misreads small words such as "of", "was" and "from"',
    'Understands a story read aloud much better than one read alone',
    'Spelling stays weak, even for common words',
    'Written work is far weaker than what they can say out loud',
    'Homework with reading takes much longer than it should',
    'Avoids reading for fun, or feels "not smart" because of reading',
  ] },
  { age: 'At any age', signs: [
    'A parent, brother, sister or other close relative had trouble learning to read or spell',
    'Has had speech or language delays',
    'Is bright and curious in conversation, but reading does not match',
  ] },
];
export const DYSLEXIA_NEXT_STEPS = [
  ['Write down what you notice', 'Examples, how often, and since when. Keep a sample of writing and spelling.'],
  ["Talk with your child's teacher", 'Ask how your child reads and spells compared with the class, and what help the school can give.'],
  ['Ask for an evaluation', "In the US you can ask your child's public school, in writing, to evaluate your child at no cost. A licensed psychologist or educational diagnostician can also evaluate."],
  ['Start help early', 'Structured literacy teaching, such as Orton-Gillingham based tutoring, teaches reading step by step and helps at any age.'],
];

// Made-up words for decoding checks, chosen by hand: none is a real English word, a common
// name or slang, and each follows the usual spelling of its pattern.
export const NONSENSE_WORDS = [
  { pattern: 'Short vowels (CVC)', words: ['vop', 'mib', 'tep', 'lun', 'faz', 'hig', 'dov', 'rup', 'wem', 'zat', 'nid', 'gop', 'kev', 'yat', 'jum', 'pib', 'lom', 'vut', 'tav', 'mef'] },
  { pattern: 'Digraphs: sh, ch, th, wh, ck, ng', words: ['shom', 'chab', 'thip', 'vack', 'whem', 'lish', 'chot', 'thab', 'jeck', 'whid', 'shap', 'chun', 'thog', 'rish', 'zeck', 'chim', 'whov', 'thel', 'shib', 'vung'] },
  { pattern: 'Beginning and ending blends', words: ['blom', 'frip', 'stug', 'clat', 'grob', 'drem', 'plov', 'trab', 'snup', 'glep', 'crot', 'swib', 'flet', 'brun', 'smod', 'prub', 'nast', 'telp', 'fusk', 'lond'] },
  { pattern: 'Silent e (vowel-consonant-e)', words: ['bape', 'kime', 'sote', 'fube', 'vabe', 'pede', 'dite', 'zope', 'jate', 'tibe', 'hune', 'gade', 'rabe', 'fipe', 'vone', 'dume', 'shabe', 'thake', 'pime', 'sude'] },
  { pattern: 'Vowel teams', words: ['bain', 'feep', 'loat', 'deat', 'moob', 'zoit', 'vaw', 'roud', 'taim', 'keeb', 'goam', 'seap', 'zay', 'chool', 'thoin', 'jaut', 'sneet', 'groak', 'pight', 'blay'] },
  { pattern: 'R-controlled vowels', words: ['barp', 'fird', 'morg', 'turb', 'sern', 'vorn', 'lurp', 'kirt', 'gerb', 'zart', 'nirb', 'forp', 'hurb', 'darp', 'cherp', 'thorm', 'blirt', 'smarg', 'wern', 'torb'] },
];

// Each ladder adds words on every rung and keeps to one pattern (plus a few tricky words).
export const SENTENCE_LADDERS = [
  { pattern: 'Short a', rungs: ['The cat sat.', 'The fat cat sat.', 'The fat cat sat on a mat.', 'The fat cat sat on a mat and had a nap.'] },
  { pattern: 'Short i', rungs: ['Liz hid.', 'Liz hid the pin.', 'Liz hid the pin in a tin.', 'Liz hid the pin in a tin in the pit.'] },
  { pattern: 'Short o', rungs: ['Mom has a pot.', 'Mom has a hot pot.', 'Mom has a hot pot on top.', 'Mom has a hot pot on top of the log.'] },
  { pattern: 'Short u', rungs: ['Gus can run.', 'Gus can run up.', 'Gus can run up the hill.', 'Gus can run up the hill in the sun.'] },
  { pattern: 'Short e', rungs: ['Ben has a pen.', 'Ben has a red pen.', 'Ben has a red pen and a net.', 'Ben has a red pen and a net in his den.'] },
  { pattern: 'Digraphs', rungs: ['Chad sat.', 'Chad sat on a ship.', 'Chad sat on a ship with Beth.', 'Chad sat on a ship with Beth and a fish.'] },
  { pattern: 'Blends', rungs: ['Fran can swim.', 'Fran can swim fast.', 'Fran can swim fast in the pond.', 'Fran can swim fast in the pond and splash.'] },
  { pattern: 'Silent e', rungs: ['Jane made a cake.', 'Jane made a cute cake.', 'Jane made a cute cake at home.', 'Jane made a cute cake at home with Mike.'] },
  { pattern: 'Vowel teams', rungs: ['The goat can eat.', 'The goat can eat oats.', 'The goat can eat oats in the rain.', 'The goat can eat oats in the rain by the road.'] },
  { pattern: 'Bossy r', rungs: ['Bart has a car.', 'Bart has a dark car.', 'Bart has a dark car with a horn.', 'Bart has a dark car with a horn on the farm.'] },
];

// The six syllable types, in our own words. [name, rule, examples, sort words]
export const SYLLABLE_TYPES = [
  { name: 'Closed', rule: 'One vowel, closed in by a consonant. The vowel is short.', examples: ['cat', 'nap', 'rab · bit'] },
  { name: 'Open', rule: 'The syllable ends with one vowel. The vowel says its name.', examples: ['go', 'me', 'ro · bot'] },
  { name: 'Silent e', rule: 'Vowel, consonant, then e. The e is silent and the vowel says its name.', examples: ['cake', 'kite', 'in · side'] },
  { name: 'Vowel team', rule: 'Two letters work together to spell one vowel sound.', examples: ['rain', 'boat', 'mon · key'] },
  { name: 'R-controlled', rule: 'A vowel followed by r. The r changes the vowel sound.', examples: ['car', 'fork', 'tur · tle'] },
  { name: 'Consonant-le', rule: 'A final syllable of a consonant plus le. The e is silent.', examples: ['ta · ble', 'lit · tle', 'puz · zle'] },
];
export const SYLLABLE_SORT = ['hat', 'she', 'bike', 'seed', 'farm', 'nim', 'hi', 'tone', 'coat', 'bird', 'dle', 'plum', 'fro', 'shine', 'pain', 'corn', 'ple', 'stop'];

// The spelling rules on the chart, in our own words. [name, rule, examples]
export const SPELLING_RULES = [
  { name: 'FLOSS: double f, l, s, z', rule: 'After one short vowel at the end of a one-syllable word, double f, l, s or z.', examples: ['puff', 'bell', 'kiss', 'buzz'] },
  { name: '-ck or -k', rule: 'Right after one short vowel, spell /k/ with ck. After anything else, use k.', examples: ['duck', 'back', 'milk', 'cook'] },
  { name: '-tch or -ch', rule: 'Right after one short vowel, spell /ch/ with tch. After anything else, use ch. A few words break this: much, such, rich, which.', examples: ['catch', 'itch', 'lunch', 'beach'] },
  { name: '-dge or -ge', rule: 'Right after one short vowel, spell /j/ with dge. After anything else, use ge.', examples: ['badge', 'fudge', 'cage', 'large'] },
  { name: 'Doubling (1-1-1)', rule: 'One syllable, one short vowel, one final consonant: double it before a vowel suffix.', examples: ['hop · hopping', 'sit · sitting', 'big · bigger'] },
  { name: 'Drop silent e', rule: 'Drop the silent e before a suffix that starts with a vowel. Keep it before a consonant suffix.', examples: ['make · making', 'hope · hoping', 'hope · hopeful'] },
  { name: 'Change y to i', rule: 'After a consonant, change y to i before a suffix, unless the suffix starts with i.', examples: ['cry · cried', 'happy · happiness', 'cry · crying'] },
  { name: 'c or k at the start', rule: 'Use k before e, i or y. Use c before a, o, u or a consonant.', examples: ['kit', 'keg', 'cat', 'cup', 'clap'] },
];
// Practice: [the word with a gap, the choices]. Answers are in SPELLING_ANSWERS.
export const SPELLING_PRACTICE = [
  ['du__', ['ck', 'k']], ['mil__', ['ck', 'k']], ['ma__', ['tch', 'ch']], ['pin__', ['tch', 'ch']],
  ['bri__', ['dge', 'ge']], ['pa__', ['dge', 'ge']], ['cli__', ['ff', 'f']], ['ma__', ['ss', 's']],
  ['__it', ['k', 'c']], ['__up', ['k', 'c']], ['run + ing', []], ['bake + ing', []],
  ['hope + ful', []], ['try + ed', []], ['play + ed', []], ['big + est', []],
  ['ri__', ['dge', 'ge']], ['spi__', ['ll', 'l']], ['stop + ed', []], ['happy + er', []],
];
export const SPELLING_ANSWERS = ['duck', 'milk', 'match', 'pinch', 'bridge', 'page', 'cliff', 'mass', 'kit', 'cup', 'running', 'baking', 'hopeful', 'tried', 'played', 'biggest', 'ridge', 'spill', 'stopped', 'happier'];

// The parts of a lesson on the plan, in teaching order. [name, what to do, minutes]
export const LESSON_PARTS = [
  ['Sound card review', 'Show each letter or pattern card. The student says its sound, or every sound it can make.', '3'],
  ['Hear it, write it', 'Say a sound. The student repeats it, names the letter or letters, and writes them.', '3'],
  ['Blending', 'Build or show words with known patterns. The student reads each one, sound by sound, then whole.', '4'],
  ['New concept', 'Let the student find the new pattern in words they hear and see. Name it, add a key word and a card.', '8'],
  ['Word reading', 'Words with the new and earlier patterns. Mark the vowels or syllables first if it helps.', '5'],
  ['Tricky words', 'Teach or review words that break the patterns: read, spell aloud, write, check.', '3'],
  ['Spelling and dictation', 'Sounds, then words, then a sentence. The student repeats before writing and checks after.', '8'],
  ['Reading in context', 'Decodable sentences or a short passage that uses only what has been taught.', '8'],
  ['Wrap-up', 'Review the new concept, praise effort, note what to practice at home.', '3'],
];

// The teaching order, our own. readyLesson: a built-in lesson in the app covers this step.
export const SCOPE_AND_SEQUENCE = [
  { stage: 'Sounds and short vowels', skills: [
    ['Consonant sounds', 'm, s, t, p, n, b, f', 'map, sit'],
    ['Short a, i, o', 'closed syllable, one vowel', 'cat, pig, dog', true],
    ['Short u, e', 'closed syllable, one vowel', 'sun, bed', true],
    ['Short vowel review', 'all five, mixed', 'pen, cup, lid', true],
  ] },
  { stage: 'Digraphs and spelling patterns', skills: [
    ['sh, ch, th', 'two letters, one sound', 'ship, chop, bath', true],
    ['ck, ng, wh', 'ck after a short vowel', 'duck, ring, when', true],
    ['ff, ll, ss, zz', 'double after a short vowel in one-syllable words', 'puff, bell, kiss'],
    ['nk, ng families', 'ank, ink, ong, ung', 'bank, sing, song'],
  ] },
  { stage: 'Blends', skills: [
    ['Beginning blends', 'two consonants, two sounds', 'flag, drum, step', true],
    ['Ending blends', 'two consonants at the end', 'hand, lamp, nest', true],
    ['Three-letter blends', 'scr, spl, str', 'scrap, strap'],
  ] },
  { stage: 'Silent e and open syllables', skills: [
    ['Silent e (vowel-consonant-e)', 'the e makes the vowel say its name', 'cake, kite, bone, cube', true],
    ['Open syllables', 'a vowel at the end says its name', 'go, me, hi'],
    ['Two-syllable words', 'closed + closed, open + closed', 'napkin, robot'],
  ] },
  { stage: 'Vowel teams and r-controlled vowels', skills: [
    ['ai, ay, ee, ea, oa, ow', 'long vowel teams', 'rain, play, bee, boat', true],
    ['oo, ou, ow, oi, oy, aw, au, igh', 'more vowel teams', 'moon, out, coin, night', true],
    ['ar, or, er, ir, ur', 'r changes the vowel sound', 'car, fork, her, bird, turn', true],
  ] },
  { stage: 'Endings and spelling rules', skills: [
    ['Suffixes -s, -es, -ed, -ing', 'three sounds of -ed', 'jumps, wishes, hopped'],
    ['Doubling, drop e, y to i', 'when to change a base word', 'running, making, cried'],
    ['Soft c and g; -tch, -dge', 'c and g before e, i, y', 'city, gem, catch, badge'],
    ['Consonant-le', 'the last syllable', 'table, little, puzzle'],
  ] },
  { stage: 'Longer words', skills: [
    ['Prefixes', 'un-, re-, pre-, mis-, dis-', 'unhappy, redo'],
    ['-tion, -sion', 'common endings', 'action, mission'],
    ['Syllable division', 'VC/CV, V/CV, VC/V', 'rabbit, tiger, camel'],
  ] },
];
