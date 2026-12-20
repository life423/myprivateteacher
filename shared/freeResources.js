// The free printables on /resources. Each is our own writing: a lesson plan built around the
// usual parts of a multisensory reading lesson, and a phonics order of our own. Neither copies
// a published program's forms, sequence or wording, and neither claims to be official.
// scripts/make-free-resources.mjs draws each PDF and its preview picture from this list.
export const FREE_RESOURCES = [
  {
    id: 'orton-gillingham-lesson-plan-template',
    title: 'Orton-Gillingham lesson plan template',
    line: 'A plan for a multisensory reading lesson, from sound cards to reading in context, and a second page for notes and the next lesson.',
    forWho: 'Dyslexia therapists and structured literacy tutors',
    format: 'PDF · 2 pages · type in it or print it',
    pages: 2,
    // The app does this too: say so on the card, as a pointer, not a copy.
    inApp: { text: 'Plan a lesson in My Private Teacher and teach it live from one shared board.', to: '/how-it-works' },
  },
  {
    id: 'phonics-scope-and-sequence',
    title: 'Phonics scope and sequence',
    line: 'A teaching order from first sounds to prefixes and suffixes, with example words and a column to mark each skill mastered.',
    forWho: 'Tutors planning what to teach next',
    format: 'PDF · 2 pages · printable checklist',
    pages: 2,
    inApp: { text: 'Every step marked Ready lesson has a ready-made lesson in My Private Teacher.', to: '/how-it-works' },
  },
];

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
