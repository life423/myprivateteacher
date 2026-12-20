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
    id: 'short-o', name: 'Short o words', skill: 'Short vowels', pages: [
      { heading: 'Short o: build the word', layout: 'build', task: 'Read the word. Write <b>one sound in each box</b>, then write the whole word on the line.', words: ['pot', 'mop', 'log', 'dog', 'fox', 'hop', 'cot', 'rob'] },
      { heading: 'Short o: find the word', layout: 'circle', task: 'Read each word in the row. <b>Circle the word with short o</b>, as in <b>octopus</b>.', rows: [['hat', 'hot', 'hut'], ['bag', 'bog', 'bug'], ['pit', 'pat', 'pot'], ['map', 'mop', 'mud'], ['cub', 'cob', 'cab'], ['dig', 'dug', 'dog'], ['tip', 'top', 'tap'], ['lid', 'log', 'leg']] },
    ],
  },
  {
    id: 'short-u', name: 'Short u words', skill: 'Short vowels', pages: [
      { heading: 'Short u: build the word', layout: 'build', task: 'Read the word. Write <b>one sound in each box</b>, then write the whole word on the line.', words: ['bus', 'cup', 'bug', 'sun', 'nut', 'rug', 'hum', 'tub'] },
      { heading: 'Short u: find the word', layout: 'circle', task: 'Read each word in the row. <b>Circle the word with short u</b>, as in <b>umbrella</b>.', rows: [['cap', 'cup', 'cop'], ['bat', 'bit', 'but'], ['sun', 'sin', 'sat'], ['hat', 'hut', 'hit'], ['mad', 'mud', 'mid'], ['rag', 'rig', 'rug'], ['pan', 'pin', 'pun'], ['tab', 'tub', 'tip']] },
    ],
  },
  {
    id: 'short-e', name: 'Short e words', skill: 'Short vowels', pages: [
      { heading: 'Short e: build the word', layout: 'build', task: 'Read the word. Write <b>one sound in each box</b>, then write the whole word on the line.', words: ['bed', 'pen', 'web', 'net', 'ten', 'leg', 'hen', 'jet'] },
      { heading: 'Short e: find the word', layout: 'circle', task: 'Read each word in the row. <b>Circle the word with short e</b>, as in <b>egg</b>.', rows: [['bad', 'bed', 'bud'], ['pan', 'pin', 'pen'], ['nut', 'net', 'not'], ['lag', 'leg', 'log'], ['tin', 'ten', 'tan'], ['hat', 'hen', 'hut'], ['wag', 'wet', 'wig'], ['jog', 'jet', 'jam']] },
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
    id: 'ck-ng-wh', name: 'Digraphs ck, ng, wh', skill: 'Digraphs', pages: [
      { heading: 'ck, ng, wh: finish the word', layout: 'fill', task: 'Two letters, one sound. <b>Write ck, ng or wh</b> to finish each word, then read it. Some have two answers!', bank: ['ck', 'ng', 'wh'], items: ['du__', 'ri__', '__en', 'so__', 'ki__', '__ip', 'lo__', 'si__', 'ba__', '__ich'] },
      { heading: 'Sort by the digraph', layout: 'sort', task: 'Read each word. <b>Write it under the digraph it has.</b>', heads: ['ck', 'ng', 'wh'], bank: ['duck', 'ring', 'when', 'lock', 'king', 'whip', 'sock', 'song', 'whiz', 'back', 'long', 'which'] },
    ],
  },
  {
    id: 'blends', name: 'Beginning and ending blends', skill: 'Blends', pages: [
      { heading: 'Beginning blends', layout: 'fill', task: 'Two sounds, said together. <b>Choose a blend from the box</b> to make a real word.', bank: ['bl', 'cl', 'fl', 'gr', 'cr', 'st', 'sp', 'tr', 'sl'], items: ['__ag', '__ock', '__ab', '__op', '__ip', '__ed', '__in', '__ap', '__ass', '__ack'] },
      { heading: 'Ending blends', layout: 'fill', task: '<b>Choose an ending blend from the box</b> to finish each word, then read it.', bank: ['st', 'nd', 'mp', 'nk', 'lt', 'nt'], items: ['ne__', 'ha__', 'ju__', 'si__', 'be__', 'la__', 'we__', 'po__', 'ta__', 'mi__'] },
    ],
  },
  {
    id: 'magic-e', name: 'Magic e', skill: 'Magic e', pages: [
      { heading: 'Magic e: find the word', layout: 'circle', task: 'Read each word in the row. <b>Circle the word with magic e</b>, where the e makes the vowel say its name.', rows: [['cap', 'cape', 'cup'], ['kit', 'cut', 'kite'], ['hop', 'hope', 'hip'], ['cub', 'cab', 'cube'], ['pin', 'pine', 'pan'], ['tap', 'top', 'tape'], ['not', 'note', 'net'], ['tub', 'tube', 'tab']] },
      { heading: 'Sort by the vowel sound', layout: 'sort', task: 'Read each word. <b>Write it under its magic e vowel.</b>', heads: ['a_e', 'i_e', 'o_e', 'u_e'], bank: ['cake', 'kite', 'bone', 'cube', 'lake', 'five', 'rose', 'mule', 'gate', 'ride', 'hope', 'tune'] },
    ],
  },
  {
    id: 'vowel-teams', name: 'Vowel teams', skill: 'Vowel teams', pages: [
      { heading: 'Sort the vowel teams', layout: 'sort', task: 'Two vowels, one sound. Read each word. <b>Write it under its vowel team.</b>', heads: ['ai', 'ee', 'ea', 'oa'], bank: ['rain', 'bee', 'leaf', 'boat', 'tail', 'feet', 'bean', 'coat', 'paint', 'tree', 'seat', 'road'] },
      { heading: 'Sort more vowel teams', layout: 'sort', task: 'Read each word. <b>Write it under its vowel team.</b>', heads: ['oo', 'ou', 'oi', 'aw', 'igh'], bank: ['moon', 'cloud', 'coin', 'paw', 'night', 'book', 'house', 'boil', 'saw', 'light', 'food', 'out', 'soil', 'draw', 'high'] },
    ],
  },
  {
    id: 'r-controlled', name: 'Bossy r: ar, or, er, ir, ur', skill: 'R-controlled vowels', pages: [
      { heading: 'Sort by the bossy r', layout: 'sort', task: 'The r changes the vowel sound. Read each word. <b>Write it under its spelling.</b>', heads: ['ar', 'or', 'er', 'ir', 'ur'], bank: ['car', 'fork', 'her', 'bird', 'turn', 'star', 'corn', 'fern', 'girl', 'hurt', 'park', 'sport', 'term', 'shirt', 'burn'] },
      { heading: 'Bossy r: finish the word', layout: 'fill', task: '<b>Write ar, or, er, ir or ur</b> to finish each word, then read it. Some have more than one answer!', bank: ['ar', 'or', 'er', 'ir', 'ur'], items: ['c__', 'f__k', 'b__d', 't__n', 'st__', 'c__n', 'h__', 'sh__t', 'p__k', 'n__se'] },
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
