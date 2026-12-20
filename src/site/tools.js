// The words on each tool page: what the tool is, how to use it, what changes in a live lesson,
// and short answers to the questions tutors ask. Titles and descriptions for search engines live
// in shared/seo.js (TOOL_PAGES), so the server can use them too.

export const TOOLS = [
  {
    id: 'sound-boxes',
    path: '/sound-boxes',
    name: 'Sound boxes',
    also: 'For phonemic awareness and spelling',
    line: 'Count the sounds in a word, one box for each sound.',
    heading: 'Free online sound boxes (Elkonin boxes)',
    intro: 'Hear a word, then push one counter into a box for each sound you say. When every box is full, see which letters spell each sound.',
    steps: [
      { title: 'Say the word slowly', text: 'Listen to the word, then say it out loud, stretching it so each sound can be heard.' },
      { title: 'One counter per sound', text: 'Push a counter into the next box as you say each sound. Ship has three sounds, so it fills three boxes.' },
      { title: 'Swap counters for letters', text: 'Show the spelling. A sound spelled with two letters, like sh, still takes one box.' },
    ],
    lesson: {
      title: 'Sound boxes in a live lesson',
      text: 'Put sound boxes on the shared board for any word. Your student fills them on their own screen while you watch, and you both see every move straight away.',
      points: ['Set the number of boxes for each word', 'Your student taps the boxes from a laptop, iPad or phone', 'Move letter tiles into the boxes once the sounds are right'],
    },
    faq: [
      { q: 'What are Elkonin boxes?', a: 'They are a row of boxes with one box for each sound in a word, named after the psychologist D. B. Elkonin. Students push a counter into a box for each sound they hear, which makes the sounds in a word easy to see and count.' },
      { q: 'Is it one box per letter or per sound?', a: 'One box per sound. Ship has four letters but three sounds, sh, i and p, so it has three boxes.' },
      { q: 'Do I need an account to try them?', a: 'No. The sound boxes on this page are free and work without signing up. Tutors sign in with Google to use them in a live lesson.' },
    ],
  },
  {
    id: 'letter-tiles',
    path: '/letter-tiles',
    name: 'Letter tiles',
    also: 'Colored by sound type',
    line: 'Build a word, then change one tile to make the next.',
    heading: 'Free online letter tiles',
    intro: 'Vowels are amber and consonants are white, the same as on the lesson board. Build the word you hear, then change one tile to make a new word.',
    steps: [
      { title: 'Hear the word', text: 'Tap Hear the word and say it back, sound by sound.' },
      { title: 'Build it with tiles', text: 'Tap tiles in order to spell each sound. Tap a tile in the word to pick it.' },
      { title: 'Change one sound', text: 'With a tile picked, tap a new tile to swap it. Cat becomes sat with one change.' },
    ],
    lesson: {
      title: 'Letter tiles in a live lesson',
      text: 'You and your student move the same tiles on one shared board. Tiles keep their sound colors on both screens, so a vowel always looks like a vowel.',
      points: ['Add any letters or spellings as tiles, like sh, ck or igh', 'Drag tiles into sound boxes', 'Your student moves tiles from their own device'],
    },
    faq: [
      { q: 'Why are the tiles different colors?', a: 'Color shows the type of sound. Vowels are amber and consonants are white, so students can see the vowel in every word. Spellings like sh stay together on one tile.' },
      { q: 'What is a word chain?', a: 'A list of words where each one changes a single sound from the one before, like cat, sat, sit. It trains students to listen for each sound and to notice how spelling follows sound.' },
      { q: 'Can students use the tiles on a tablet?', a: 'Yes. The tiles work with a finger on a phone or tablet, and with a mouse on a computer.' },
    ],
  },
  {
    id: 'mouth-pictures',
    path: '/mouth-pictures',
    name: 'Mouth pictures',
    also: 'Front and side views',
    line: 'See how the lips and tongue make each sound.',
    heading: 'Phonics mouth pictures for every sound',
    intro: 'Pick a sound to see the mouth from the front and from the side, read what the lips and tongue do, and hear it.',
    steps: [
      { title: 'Pick a sound', text: 'Choose a sound your student mixes up, like f and th, or b and p.' },
      { title: 'Look and copy', text: 'Compare the photo and the side view, then copy the mouth shape in a mirror or on camera.' },
      { title: 'Feel the difference', text: 'Some pairs share one mouth shape. Put a hand on your throat: the voice is on for b and off for p.' },
    ],
    lesson: {
      title: 'Mouth pictures in a live lesson',
      text: 'Mouth pictures appear as hints in Sound Bingo and Phoneme Pop, so your student can check how a sound is made right when they need it, in a lesson or on their own.',
      points: ['Hints in Sound Bingo and Phoneme Pop', 'Turn the hints on or off', 'Video beside the board, so your student can see your mouth too'],
    },
    faq: [
      { q: 'Why show the mouth for phonics?', a: 'Many students learn sounds faster when they can see and feel how each one is made. It helps most with sounds that are easy to mix up, like f and th or short e and short i.' },
      { q: 'What does the side view show?', a: 'A cut-away of the mouth: where the tongue sits, whether the lips close, and which way the air flows.' },
      { q: 'Which sounds are included?', a: 'The common sounds of English, consonants and vowels. This page shows a selection; more appear in the games.' },
    ],
  },
  {
    id: 'phonics-whiteboard',
    path: '/phonics-whiteboard',
    name: 'Phonics whiteboard',
    also: 'Pens, lines, pages and worksheets',
    line: 'Write on handwriting lines, together, on any device.',
    heading: 'An online whiteboard for phonics tutoring',
    intro: 'Handwriting lines, pens and letter tiles on one board you share with your student. Try the writing paper below.',
    steps: [
      { title: 'Pick a pen', text: 'Choose a color and write on the handwriting lines with a finger, stylus or mouse.' },
      { title: 'Use the lines', text: 'Letters sit on the baseline. Tall letters reach the top line, and short ones stop at the dashed midline.' },
      { title: 'Undo or clear', text: 'Take back the last stroke, or clear the page and start again.' },
    ],
    lesson: {
      title: 'The whiteboard in a live lesson',
      text: 'Everything you need for a reading lesson sits on one shared board, with video beside it. Your student joins from any browser with a four-digit code.',
      points: ['Handwriting lines in four sizes, pens and pointing hands', 'Letter tiles, sound boxes and reading games', 'Several pages per lesson, and your own PDF worksheets beside the board'],
    },
    faq: [
      { q: 'Does my student need an account?', a: 'No. Your student types your four-digit lesson code at myprivateteacher.com, or opens the link you send. There is nothing to download.' },
      { q: 'Does it work on an iPad?', a: 'Yes. It works in the browser on laptops, iPads, tablets and phones, and an Apple Pencil or other stylus works for writing.' },
      { q: 'Can I use my own worksheets?', a: 'Yes. Open a PDF worksheet beside the board during a lesson, or lift parts of one onto the board when you plan.' },
    ],
  },
];

export const toolById = (id) => TOOLS.find((tool) => tool.id === id);
