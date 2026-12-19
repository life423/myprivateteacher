// The starter worksheets every tutor finds in the worksheet library, in teaching order.
// The words and layouts are our own; scripts/make-starter-worksheets.mjs draws each page
// into ./pages/<id>-<page>.png (8.5 x 11 in at 150 dpi).
export const STARTER_WORKSHEETS = [
  {
    id: 'short-a', name: 'Short a words', skill: 'Short vowels', pages: [
      { heading: 'Short a: build the word', layout: 'build', task: 'Read the word. Write <b>one sound in each box</b>, then write the whole word on the line.', words: ['cat', 'map', 'bag', 'jam', 'van', 'sad', 'hat', 'nap'] },
      { heading: 'Short a: find the word', layout: 'circle', task: 'Read each word in the row. <b>Circle the word with short a</b>, as in <b>apple</b>.', rows: [['cup', 'cap', 'cop'], ['bed', 'bud', 'bad'], ['pin', 'pan', 'pen'], ['mat', 'mop', 'mud'], ['him', 'hum', 'ham'], ['fan', 'fin', 'fun'], ['tug', 'tag', 'tip'], ['rig', 'rug', 'rag']] },
    ],
  },
  {
    id: 'short-i', name: 'Short i words', skill: 'Short vowels', pages: [
      { heading: 'Short i: build the word', layout: 'build', task: 'Read the word. Write <b>one sound in each box</b>, then write the whole word on the line.', words: ['pig', 'sit', 'fin', 'lid', 'zip', 'mix', 'hit', 'rib'] },
      { heading: 'Short i: find the word', layout: 'circle', task: 'Read each word in the row. <b>Circle the word with short i</b>, as in <b>itch</b>.', rows: [['bag', 'big', 'bug'], ['pit', 'pot', 'pat'], ['tan', 'ten', 'tin'], ['dog', 'dig', 'dug'], ['lip', 'lap', 'lop'], ['hum', 'him', 'hem'], ['sat', 'set', 'sit'], ['wag', 'wig', 'wet']] },
    ],
  },
  {
    id: 'short-vowels', name: 'Short vowels mixed', skill: 'Short vowels', pages: [
      { heading: 'Sort by the vowel sound', layout: 'sort', task: 'Read each word in the box. <b>Write it under its vowel sound.</b>', heads: ['a', 'e', 'i', 'o', 'u'], bank: ['hen', 'dog', 'cup', 'bat', 'fig', 'pot', 'sun', 'web', 'kit', 'jam', 'log', 'bus', 'red', 'lip', 'fan'] },
      { heading: 'Add a vowel', layout: 'fill', task: 'Write <b>a, e, i, o or u</b> in each gap to make a real word. Read your word aloud. Some have more than one answer!', items: ['b_g', 'p_n', 'h_t', 'c_t', 'm_p', 'l_g', 's_n', 't_p', 'r_d', 'w_t', 'f_n', 'd_g'] },
    ],
  },
  {
    id: 'digraphs', name: 'Digraphs sh, ch, th', skill: 'Digraphs', pages: [
      { heading: 'sh, ch, th: finish the word', layout: 'fill', task: 'Two letters, one sound. <b>Write sh, ch or th</b> to finish each word, then read it.', bank: ['sh', 'ch', 'th'], items: ['__ip', '__op', 'ba__', 'fi__', 'lun__', '__in', 'ma__', 'mu__', 'wi__', '__ell'] },
      { heading: 'Sort by the digraph', layout: 'sort', task: 'Read each word. <b>Write it under the digraph it has.</b>', heads: ['sh', 'ch', 'th'], bank: ['shed', 'chat', 'thud', 'dish', 'rich', 'moth', 'shut', 'chip', 'path', 'cash', 'chop', 'thick'] },
    ],
  },
  {
    id: 'blends', name: 'Beginning and ending blends', skill: 'Blends', pages: [
      { heading: 'Beginning blends', layout: 'fill', task: 'Two sounds, said together. <b>Choose a blend from the box</b> to make a real word.', bank: ['bl', 'cl', 'fl', 'gr', 'cr', 'st', 'sp', 'tr', 'sl'], items: ['__ag', '__ock', '__ab', '__op', '__ip', '__ed', '__in', '__ap', '__ass', '__ack'] },
      { heading: 'Ending blends', layout: 'fill', task: '<b>Choose an ending blend from the box</b> to finish each word, then read it.', bank: ['st', 'nd', 'mp', 'nk', 'lt', 'nt'], items: ['ne__', 'ha__', 'ju__', 'si__', 'be__', 'la__', 'we__', 'po__', 'ta__', 'mi__'] },
    ],
  },
  {
    id: 'sound-boxes', name: 'Sound boxes for dictation', skill: 'Phonemic awareness', pages: [
      { heading: 'Three sound boxes', layout: 'soundBoxes', task: 'Listen to the word your tutor says. Tap a box for each sound, then <b>write one sound in each box</b>.', count: 3, rows: 7 },
      { heading: 'Four sound boxes', layout: 'soundBoxes', task: 'Longer words with a blend. <b>Write one sound in each box</b>, then read the word back.', count: 4, rows: 7 },
    ],
  },
  {
    id: 'sight-words', name: 'Sight words: read, trace, write', skill: 'Heart words', pages: [
      { heading: 'Read it, trace it, write it', layout: 'trace', task: 'Read the word. <b>Trace it</b>, saying each letter. Then <b>write it</b> on the line without looking.', words: ['the', 'was', 'said', 'of', 'to', 'you', 'they', 'are', 'what', 'have'] },
    ],
  },
  {
    id: 'word-ladder', name: 'Word ladder: change one sound', skill: 'Phoneme manipulation', pages: [
      { heading: 'Climb the word ladder', layout: 'ladder', task: 'Start at the top. Follow each clue and <b>change one sound</b> to make a new word.', start: 'cat', end: 'sit', steps: ['Change the last sound to /p/', 'Change the first sound to /m/', 'Change the vowel to /o/', 'Change the first sound to /t/', 'Change the vowel to /i/', 'Change the first sound to /s/', 'Change the last sound to /t/'] },
    ],
  },
];
