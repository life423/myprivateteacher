// The ready-made lessons every tutor finds under Included lessons, in structured literacy
// (Orton-Gillingham style) order: short vowels one at a time, digraphs, blends, magic e,
// vowel teams and bossy r. Each one is five steps that open their own board page:
//   1. Warm up: the new sound's tiles, its mouth card and its keyword picture.
//   2. Build words: a tile bank and sound boxes, with the word pictures to say them from.
//   3. Dictation: sound boxes and a writing area; the words stay private to the tutor.
//   4. Worksheet: the matching starter worksheet, one tap to open and read together.
//   5. Game: one tap starts the game, set to the lesson's sounds where the game allows it.
//
// Words are written as their sounds, one sound spelling per tile: 'sh i p' is three tiles and
// three sound boxes. A magic e word build uses letters, not sounds (cap + e = cape).
// pictures are word-picture ids from server/starterPictures (sound-<word>); sounds are mouth
// card sound ids from src/data/phonemeArticulation.js; worksheet is a starter worksheet id;
// game is a game id, with a Word Ladder chain or a Sound Bingo deck after the colon.

export const STARTER_LESSONS = [
  {
    id: 'short-a', skill: 'Short vowels', title: 'Short a: cat, map, bag',
    sound: 'short a, as in apple', known: ['m', 's', 't', 'p', 'c', 'h', 'b', 'g'],
    warmUp: { tiles: 'a m s t p c h b g', sounds: ['short-a'], pictures: ['sound-apple'] },
    build: { words: ['c a t', 'm a p', 'b a g', 'h a t', 'h a m', 'j a m', 'v a n'], pictures: ['sound-cat', 'sound-map', 'sound-bag', 'sound-hat', 'sound-ham', 'sound-jam', 'sound-van'] },
    dictation: { words: ['sat', 'pan', 'cab', 'tag'], sentence: 'Sam has a fat cat.' },
    worksheet: 'short-a', game: 'phoneme',
  },
  {
    id: 'short-i', skill: 'Short vowels', title: 'Short i: pig, pin, lid',
    sound: 'short i, as in igloo', known: ['short a'],
    warmUp: { tiles: 'i a p g n s t l d', sounds: ['short-i'], pictures: ['sound-igloo'] },
    build: { words: ['p i g', 'p i n', 's i t', 'l i d', 'z i p', 'h i t', 'd i g'], pictures: ['sound-pig', 'sound-pin'] },
    dictation: { words: ['big', 'tin', 'rip', 'mix'], sentence: 'The pig is in a pit.' },
    worksheet: 'short-i', game: 'phoneme',
  },
  {
    id: 'short-o', skill: 'Short vowels', title: 'Short o: pot, mop, dog',
    sound: 'short o, as in octopus', known: ['short a', 'short i'],
    warmUp: { tiles: 'o a i p t m l g d', sounds: ['short-o'], pictures: ['sound-octopus'] },
    build: { words: ['p o t', 'm o p', 'l o g', 'd o g', 'h o p', 'c o t'], pictures: ['sound-pot', 'sound-mop', 'sound-log', 'sound-dog'] },
    dictation: { words: ['hot', 'top', 'fog', 'rod'], sentence: 'The dog got on a log.' },
    worksheet: 'short-o', game: 'ladder:cat',
  },
  {
    id: 'short-u', skill: 'Short vowels', title: 'Short u: bus, cup, sun',
    sound: 'short u, as in umbrella', known: ['short a', 'short i', 'short o'],
    warmUp: { tiles: 'u a i o b s c p n t', sounds: ['short-u'], pictures: ['sound-umbrella'] },
    build: { words: ['b u s', 'c u p', 'b u g', 's u n', 'n u t', 'r u g', 't u b'], pictures: ['sound-bus', 'sound-cup', 'sound-bug', 'sound-sun', 'sound-nut'] },
    dictation: { words: ['hum', 'fun', 'mud', 'cut'], sentence: 'A bug is in the cup.' },
    worksheet: 'short-u', game: 'ladder:sun',
  },
  {
    id: 'short-e', skill: 'Short vowels', title: 'Short e: bed, pen, web',
    sound: 'short e, as in egg', known: ['short a', 'short i', 'short o', 'short u'],
    warmUp: { tiles: 'e a i o u b d p n t', sounds: ['short-e'], pictures: ['sound-egg'] },
    build: { words: ['b e d', 'p e n', 'w e b', 'n e t', 't e n', 'l e g', 'h e n'], pictures: ['sound-bed', 'sound-pen', 'sound-web', 'sound-net', 'sound-ten'] },
    dictation: { words: ['red', 'jet', 'pet', 'men'], sentence: 'The hen is in the pen.' },
    worksheet: 'short-e', game: 'ladder:hen',
  },
  {
    id: 'short-vowels', skill: 'Short vowels', title: 'Short vowels review: a, e, i, o, u',
    sound: 'all five short vowels', known: ['short a', 'short e', 'short i', 'short o', 'short u'],
    warmUp: { tiles: 'a e i o u', sounds: ['short-a', 'short-e', 'short-i', 'short-o', 'short-u'], pictures: ['sound-apple', 'sound-egg', 'sound-igloo', 'sound-octopus', 'sound-umbrella'] },
    build: { words: ['c a t', 'p i g', 'd o g', 'b u s', 'b e d', 'm o p', 't e n', 'c u p'], pictures: ['sound-cat', 'sound-pig', 'sound-dog', 'sound-bus', 'sound-bed', 'sound-mop'] },
    dictation: { words: ['bat', 'bet', 'bit', 'but'], sentence: 'Ten red bugs sat on a big log.' },
    worksheet: 'short-vowels', game: 'bingo:first',
  },
  {
    id: 'digraphs-sh-ch-th', skill: 'Digraphs', title: 'Digraphs sh, ch, th: ship, chip, bath',
    sound: 'sh, ch and th: two letters, one sound', known: ['short vowels'],
    warmUp: { tiles: 'sh ch th a e i o u', sounds: ['sh', 'ch', 'th-unvoiced'], pictures: ['sound-ship', 'sound-chair', 'sound-thumb'] },
    build: { words: ['sh i p', 'sh o p', 'sh e ll', 'ch i p', 'ch o p', 'th i n', 'b a th', 'f i sh'], pictures: ['sound-ship', 'sound-shell', 'sound-bath'] },
    dictation: { words: ['shut', 'chin', 'path', 'dish'], sentence: 'The ship is in the bath.' },
    worksheet: 'digraphs', game: 'ladder:ship',
  },
  {
    id: 'digraphs-ck-ng-wh', skill: 'Digraphs', title: 'Digraphs ck, ng, wh: duck, ring, whip',
    sound: 'ck, ng and wh', known: ['short vowels', 'sh', 'ch', 'th'],
    warmUp: { tiles: 'ck ng wh a e i o u', sounds: ['k', 'ng', 'wh'], pictures: ['sound-duck', 'sound-ring', 'sound-whale'] },
    build: { words: ['d u ck', 'l o ck', 's o ck', 'r i ng', 'k i ng', 's i ng', 'wh e n', 'wh i p'], pictures: ['sound-duck', 'sound-lock', 'sound-sock', 'sound-ring'] },
    dictation: { words: ['back', 'long', 'kick', 'when'], sentence: 'The duck can sing a song.' },
    worksheet: 'ck-ng-wh', game: 'ladder:thin',
  },
  {
    id: 'beginning-blends', skill: 'Blends', title: 'Beginning blends: flag, frog, drum',
    sound: 'two consonant sounds said together at the start', known: ['short vowels', 'digraphs'],
    warmUp: { tiles: 'f l r d s n p t c', sounds: ['l', 'r', 's'], pictures: ['sound-flag', 'sound-frog', 'sound-snail'] },
    build: { words: ['f l a g', 'f r o g', 'd r u m', 't r u ck', 'c l o ck', 's p i n', 's l i p', 's n a p'], pictures: ['sound-flag', 'sound-frog', 'sound-drum', 'sound-truck', 'sound-clock'] },
    dictation: { words: ['crab', 'stop', 'plum', 'grin'], sentence: 'The frog can flip and swim.' },
    worksheet: 'blends', game: 'ladder:slip',
  },
  {
    id: 'ending-blends', skill: 'Blends', title: 'Ending blends: hand, lamp, nest',
    sound: 'two consonant sounds said together at the end', known: ['short vowels', 'digraphs', 'beginning blends'],
    warmUp: { tiles: 'n d m p s t l k', sounds: ['n', 'm', 's'], pictures: ['sound-hand', 'sound-lamp', 'sound-nest'] },
    build: { words: ['h a n d', 'l a m p', 'n e s t', 't e n t', 'm i l k', 'j u m p', 'f a s t', 'b e n d'], pictures: ['sound-hand', 'sound-lamp', 'sound-nest', 'sound-tent', 'sound-milk'] },
    dictation: { words: ['pond', 'camp', 'lost', 'belt'], sentence: 'The tent is next to the pond.' },
    worksheet: 'blends', game: 'phoneme',
  },
  {
    id: 'magic-e', skill: 'Magic e', title: 'Magic e: cake, kite, bone, cube',
    sound: 'a_e, i_e, o_e and u_e: the e makes the vowel say its name', known: ['short vowels', 'digraphs', 'blends'],
    warmUp: { tiles: 'a_e i_e o_e u_e a i o u', sounds: ['long-a', 'long-i', 'long-o', 'long-u'], pictures: ['sound-cake', 'sound-kite', 'sound-bone', 'sound-cube'] },
    build: { letters: 'c a p k i t h o u b n e', changes: ['cap → cape', 'kit → kite', 'hop → hope', 'cub → cube', 'pin → pine', 'not → note'], pictures: ['sound-cake', 'sound-kite', 'sound-five', 'sound-bone', 'sound-rose', 'sound-cube'] },
    dictation: { words: ['cake', 'bike', 'home', 'cute'], sentence: 'I like to ride my bike home.' },
    worksheet: 'magic-e', game: 'bingo:vowels',
  },
  {
    id: 'vowel-teams', skill: 'Vowel teams', title: 'Vowel teams ai, ee, ea, oa: rain, bee, boat',
    sound: 'ai, ee, ea and oa: two vowels, one sound', known: ['short vowels', 'digraphs', 'blends', 'magic e'],
    warmUp: { tiles: 'ai ee ea oa', sounds: ['long-a', 'ee', 'long-o'], pictures: ['sound-rain', 'sound-bee', 'sound-leaf', 'sound-boat'] },
    build: { words: ['r ai n', 't ai l', 'f ee t', 'b ee', 'l ea f', 'b ea n', 'b oa t', 'c oa t'], pictures: ['sound-rain', 'sound-bee', 'sound-feet', 'sound-leaf', 'sound-bean', 'sound-boat'] },
    dictation: { words: ['wait', 'seed', 'read', 'road'], sentence: 'The goat sat in the rain.' },
    worksheet: 'vowel-teams', game: 'ladder:rain',
  },
  {
    id: 'more-vowel-teams', skill: 'Vowel teams', title: 'Vowel teams oo, ou, oi, aw, igh: moon, coin, night',
    sound: 'oo, ou, oi, aw and igh', known: ['short vowels', 'digraphs', 'blends', 'magic e', 'ai ee ea oa'],
    warmUp: { tiles: 'oo ou oi aw igh', sounds: ['moon-oo', 'book-oo', 'ow', 'oy', 'aw', 'long-i'], pictures: ['sound-moon', 'sound-book', 'sound-cloud', 'sound-coin', 'sound-paw', 'sound-light'] },
    build: { words: ['m oo n', 'b oo k', 'c oi n', 's oi l', 'l igh t', 'n igh t', 'p aw', 'l ou d'], pictures: ['sound-moon', 'sound-book', 'sound-coin', 'sound-light', 'sound-night', 'sound-paw', 'sound-saw'] },
    dictation: { words: ['food', 'look', 'boil', 'high'], sentence: 'I saw the moon at night.' },
    worksheet: 'vowel-teams', game: 'bingo:teams',
  },
  {
    id: 'r-controlled', skill: 'R-controlled vowels', title: 'Bossy r: car, fork, bird, turtle',
    sound: 'ar, or, er, ir and ur: the r changes the vowel', known: ['short vowels', 'digraphs', 'blends', 'magic e', 'vowel teams'],
    warmUp: { tiles: 'ar or er ir ur', sounds: ['ar', 'or', 'r-vowel'], pictures: ['sound-car', 'sound-fork', 'sound-bird', 'sound-turtle'] },
    build: { words: ['c ar', 'p ar k', 'f or k', 'c or n', 'h er', 'b ir d', 'sh ir t', 't ur n'], pictures: ['sound-car', 'sound-star', 'sound-fork', 'sound-corn', 'sound-bird', 'sound-shirt'] },
    dictation: { words: ['farm', 'sort', 'fern', 'hurt'], sentence: 'The bird sat on the park bench.' },
    worksheet: 'r-controlled', game: 'ladder:card',
  },
];
