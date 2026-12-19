// The sound pictures every tutor finds in the picture library: one clean line picture per word,
// grouped the way a structured literacy (Orton-Gillingham style) lesson moves, from letter
// keywords to vowel teams and r-controlled vowels. scripts/make-starter-pictures.mjs draws each
// into ./pictures/<id>.png from ./icons.js.
//
// parts: the word split into sound spellings, one letter tile each, joined with '|'. A part's
// tile colour follows the app's sound colours: a single vowel is amber, a spelling with a vowel
// in it (ee, ar, igh) is a blue vowel team, anything else is a white consonant. Add :v, :t or :c
// to a part to choose its colour (the a and e of cake are one split vowel team, so both blue).
// sound: the spelling the card practises, for search. icon: a name in ./icons.js.
export const SOUND_PICTURE_SETS = [
  {
    id: 'letters', name: 'Sound pictures: letter keywords', note: 'One keyword picture for each letter sound',
    cards: [
      { word: 'apple', parts: 'a|pp|le:c', sound: 'a', icon: 'apple', color: 'red' },
      { word: 'bell', parts: 'b|e|ll', sound: 'b', icon: 'bell', color: 'amber' },
      { word: 'cat', parts: 'c|a|t', sound: 'c', icon: 'cat', color: 'slate' },
      { word: 'dog', parts: 'd|o|g', sound: 'd', icon: 'dog', color: 'brown' },
      { word: 'egg', parts: 'e|gg', sound: 'e', icon: 'egg', color: 'amber' },
      { word: 'fish', parts: 'f|i|sh', sound: 'f', icon: 'fish', color: 'orange' },
      { word: 'gift', parts: 'g|i|f|t', sound: 'g', icon: 'gift', color: 'violet' },
      { word: 'hammer', parts: 'h|a|mm|er', sound: 'h', icon: 'hammer', color: 'slate' },
      { word: 'igloo', parts: 'i|g|l|oo', sound: 'i', icon: 'igloo', color: 'sky' },
      { word: 'jam', parts: 'j|a|m', sound: 'j', icon: 'jam', color: 'rose' },
      { word: 'key', parts: 'k|ey', sound: 'k', icon: 'key', color: 'amber' },
      { word: 'lollipop', parts: 'l|o|ll|i|p|o|p', sound: 'l', icon: 'lollipop', color: 'pink' },
      { word: 'milk', parts: 'm|i|l|k', sound: 'm', icon: 'milk', color: 'sky' },
      { word: 'nut', parts: 'n|u|t', sound: 'n', icon: 'nut', color: 'brown' },
      { word: 'octopus', parts: 'o|c|t|o|p|u|s', sound: 'o', icon: 'octopus', color: 'violet' },
      { word: 'pizza', parts: 'p|i|zz|a', sound: 'p', icon: 'pizza', color: 'orange' },
      { word: 'queen', parts: 'qu|ee|n', sound: 'qu', icon: 'queen', color: 'violet' },
      { word: 'rabbit', parts: 'r|a|bb|i|t', sound: 'r', icon: 'rabbit', color: 'slate' },
      { word: 'sun', parts: 's|u|n', sound: 's', icon: 'sun', color: 'amber' },
      { word: 'tent', parts: 't|e|n|t', sound: 't', icon: 'tent', color: 'green' },
      { word: 'umbrella', parts: 'u|m|b|r|e|ll|a', sound: 'u', icon: 'umbrella', color: 'sky' },
      { word: 'van', parts: 'v|a|n', sound: 'v', icon: 'van', color: 'sky' },
      { word: 'watch', parts: 'w|a|tch', sound: 'w', icon: 'watch', color: 'slate' },
      { word: 'box', parts: 'b|o|x', sound: 'x', icon: 'box', color: 'brown', note: 'x at the end, as in box' },
      { word: 'yarn', parts: 'y|ar|n', sound: 'y', icon: 'yarn', color: 'rose' },
      { word: 'zero', parts: 'z|e:v|r|o:v', sound: 'z', icon: 'zero', color: 'sky' },
    ],
  },
  {
    id: 'short-vowels', name: 'Sound pictures: short vowel words', note: 'Three-sound words for sound boxes',
    cards: [
      { word: 'hat', parts: 'h|a|t', sound: 'a', icon: 'hat', color: 'violet' },
      { word: 'map', parts: 'm|a|p', sound: 'a', icon: 'map', color: 'green' },
      { word: 'bag', parts: 'b|a|g', sound: 'a', icon: 'bag', color: 'rose' },
      { word: 'ham', parts: 'h|a|m', sound: 'a', icon: 'ham', color: 'pink' },
      { word: 'bed', parts: 'b|e|d', sound: 'e', icon: 'bed', color: 'sky' },
      { word: 'pen', parts: 'p|e|n', sound: 'e', icon: 'pen', color: 'violet' },
      { word: 'web', parts: 'w|e|b', sound: 'e', icon: 'web', color: 'slate' },
      { word: 'net', parts: 'n|e|t', sound: 'e', icon: 'net', color: 'green' },
      { word: 'ten', parts: 't|e|n', sound: 'e', icon: 'ten', color: 'sky' },
      { word: 'pig', parts: 'p|i|g', sound: 'i', icon: 'pig', color: 'pink' },
      { word: 'pin', parts: 'p|i|n', sound: 'i', icon: 'pin', color: 'red' },
      { word: 'six', parts: 's|i|x', sound: 'i', icon: 'six', color: 'orange' },
      { word: 'pot', parts: 'p|o|t', sound: 'o', icon: 'pot', color: 'slate' },
      { word: 'mop', parts: 'm|o|p', sound: 'o', icon: 'mop', color: 'sky' },
      { word: 'log', parts: 'l|o|g', sound: 'o', icon: 'log', color: 'brown' },
      { word: 'bus', parts: 'b|u|s', sound: 'u', icon: 'bus', color: 'amber' },
      { word: 'cup', parts: 'c|u|p', sound: 'u', icon: 'cup', color: 'red' },
      { word: 'bug', parts: 'b|u|g', sound: 'u', icon: 'bug', color: 'green' },
    ],
  },
  {
    id: 'digraphs', name: 'Sound pictures: digraphs', note: 'Two letters, one sound: sh, ch, th, wh, ck, ng',
    cards: [
      { word: 'ship', parts: 'sh|i|p', sound: 'sh', icon: 'ship', color: 'sky' },
      { word: 'shell', parts: 'sh|e|ll', sound: 'sh', icon: 'shell', color: 'orange' },
      { word: 'chair', parts: 'ch|air', sound: 'ch', icon: 'chair', color: 'brown' },
      { word: 'cherry', parts: 'ch|e|rr|y:v', sound: 'ch', icon: 'cherry', color: 'red' },
      { word: 'cheese', parts: 'ch|ee|se:c', sound: 'ch', icon: 'cheese', color: 'amber' },
      { word: 'thumb', parts: 'th|u|mb', sound: 'th', icon: 'thumb', color: 'orange' },
      { word: 'bath', parts: 'b|a|th', sound: 'th', icon: 'bath', color: 'sky' },
      { word: 'whale', parts: 'wh|a:t|l|e:t', sound: 'wh', icon: 'whale', color: 'sky' },
      { word: 'duck', parts: 'd|u|ck', sound: 'ck', icon: 'duck', color: 'amber' },
      { word: 'lock', parts: 'l|o|ck', sound: 'ck', icon: 'lock', color: 'slate' },
      { word: 'sock', parts: 's|o|ck', sound: 'ck', icon: 'sock', color: 'violet' },
      { word: 'ring', parts: 'r|i|ng', sound: 'ng', icon: 'ring', color: 'amber' },
    ],
  },
  {
    id: 'blends', name: 'Sound pictures: blends', note: 'Two consonant sounds said together',
    cards: [
      { word: 'blocks', parts: 'b|l|o|ck|s', sound: 'bl', icon: 'blocks', color: 'violet' },
      { word: 'clock', parts: 'c|l|o|ck', sound: 'cl', icon: 'clock', color: 'slate' },
      { word: 'flag', parts: 'f|l|a|g', sound: 'fl', icon: 'flag', color: 'red' },
      { word: 'glasses', parts: 'g|l|a|ss|e|s', sound: 'gl', icon: 'glasses', color: 'slate' },
      { word: 'plane', parts: 'p|l|a:t|n|e:t', sound: 'pl', icon: 'plane', color: 'sky' },
      { word: 'brush', parts: 'b|r|u|sh', sound: 'br', icon: 'brush', color: 'violet' },
      { word: 'crown', parts: 'c|r|ow|n', sound: 'cr', icon: 'crown', color: 'amber' },
      { word: 'drum', parts: 'd|r|u|m', sound: 'dr', icon: 'drum', color: 'red' },
      { word: 'frog', parts: 'f|r|o|g', sound: 'fr', icon: 'frog', color: 'green' },
      { word: 'grapes', parts: 'g|r|a:t|p|e:t|s', sound: 'gr', icon: 'grapes', color: 'violet' },
      { word: 'tree', parts: 't|r|ee', sound: 'tr', icon: 'tree', color: 'green' },
      { word: 'truck', parts: 't|r|u|ck', sound: 'tr', icon: 'truck', color: 'orange' },
      { word: 'spoon', parts: 's|p|oo|n', sound: 'sp', icon: 'spoon', color: 'slate' },
      { word: 'snail', parts: 's|n|ai|l', sound: 'sn', icon: 'snail', color: 'brown' },
      { word: 'skate', parts: 's|k|a:t|t|e:t', sound: 'sk', icon: 'skate', color: 'sky' },
      { word: 'smile', parts: 's|m|i:t|l|e:t', sound: 'sm', icon: 'smile', color: 'amber' },
      { word: 'hand', parts: 'h|a|n|d', sound: 'nd', icon: 'hand', color: 'orange', note: 'ending blend' },
      { word: 'lamp', parts: 'l|a|m|p', sound: 'mp', icon: 'lamp', color: 'amber', note: 'ending blend' },
      { word: 'nest', parts: 'n|e|s|t', sound: 'st', icon: 'nest', color: 'brown', note: 'ending blend' },
    ],
  },
  {
    id: 'magic-e', name: 'Sound pictures: magic e', note: 'Vowel, consonant, e: the e makes the vowel say its name',
    cards: [
      { word: 'cake', parts: 'c|a:t|k|e:t', sound: 'a_e', icon: 'cake', color: 'pink' },
      { word: 'kite', parts: 'k|i:t|t|e:t', sound: 'i_e', icon: 'kite', color: 'red' },
      { word: 'five', parts: 'f|i:t|v|e:t', sound: 'i_e', icon: 'five', color: 'violet' },
      { word: 'bone', parts: 'b|o:t|n|e:t', sound: 'o_e', icon: 'bone', color: 'slate' },
      { word: 'rose', parts: 'r|o:t|s|e:t', sound: 'o_e', icon: 'rose', color: 'rose' },
      { word: 'cube', parts: 'c|u:t|b|e:t', sound: 'u_e', icon: 'cube', color: 'sky' },
    ],
  },
  {
    id: 'vowel-teams', name: 'Sound pictures: vowel teams', note: 'Two or more letters making one vowel sound',
    cards: [
      { word: 'rain', parts: 'r|ai|n', sound: 'ai', icon: 'rain', color: 'sky' },
      { word: 'bee', parts: 'b|ee', sound: 'ee', icon: 'bee', color: 'amber' },
      { word: 'feet', parts: 'f|ee|t', sound: 'ee', icon: 'feet', color: 'brown' },
      { word: 'leaf', parts: 'l|ea|f', sound: 'ea', icon: 'leaf', color: 'green' },
      { word: 'bean', parts: 'b|ea|n', sound: 'ea', icon: 'bean', color: 'green' },
      { word: 'boat', parts: 'b|oa|t', sound: 'oa', icon: 'boat', color: 'sky' },
      { word: 'snow', parts: 's|n|ow', sound: 'ow', icon: 'snow', color: 'sky', note: 'ow as in snow' },
      { word: 'owl', parts: 'ow|l', sound: 'ow', icon: 'owl', color: 'brown', note: 'ow as in owl' },
      { word: 'pie', parts: 'p|ie', sound: 'ie', icon: 'pie', color: 'orange' },
      { word: 'light', parts: 'l|igh|t', sound: 'igh', icon: 'light', color: 'amber' },
      { word: 'night', parts: 'n|igh|t', sound: 'igh', icon: 'night', color: 'violet' },
      { word: 'moon', parts: 'm|oo|n', sound: 'oo', icon: 'moon', color: 'violet', note: 'oo as in moon' },
      { word: 'book', parts: 'b|oo|k', sound: 'oo', icon: 'book', color: 'red', note: 'oo as in book' },
      { word: 'house', parts: 'h|ou|se:c', sound: 'ou', icon: 'house', color: 'orange' },
      { word: 'cloud', parts: 'c|l|ou|d', sound: 'ou', icon: 'cloud', color: 'sky' },
      { word: 'coin', parts: 'c|oi|n', sound: 'oi', icon: 'coin', color: 'amber' },
      { word: 'paw', parts: 'p|aw', sound: 'aw', icon: 'paw', color: 'brown' },
      { word: 'saw', parts: 's|aw', sound: 'aw', icon: 'saw', color: 'slate' },
    ],
  },
  {
    id: 'r-controlled', name: 'Sound pictures: r-controlled vowels', note: 'Bossy r: ar, or, er, ir, ur',
    cards: [
      { word: 'car', parts: 'c|ar', sound: 'ar', icon: 'car', color: 'red' },
      { word: 'star', parts: 's|t|ar', sound: 'ar', icon: 'star', color: 'amber' },
      { word: 'fork', parts: 'f|or|k', sound: 'or', icon: 'fork', color: 'slate' },
      { word: 'corn', parts: 'c|or|n', sound: 'or', icon: 'corn', color: 'amber' },
      { word: 'letter', parts: 'l|e|tt|er', sound: 'er', icon: 'letter', color: 'sky' },
      { word: 'ladder', parts: 'l|a|dd|er', sound: 'er', icon: 'ladder', color: 'brown' },
      { word: 'bird', parts: 'b|ir|d', sound: 'ir', icon: 'bird', color: 'sky' },
      { word: 'shirt', parts: 'sh|ir|t', sound: 'ir', icon: 'shirt', color: 'green' },
      { word: 'turtle', parts: 't|ur|t|le:c', sound: 'ur', icon: 'turtle', color: 'green' },
      { word: 'burger', parts: 'b|ur|g|er', sound: 'ur', icon: 'burger', color: 'orange' },
    ],
  },
];

// Picture line colours: friendly, and dark enough to read on white.
export const PICTURE_COLORS = {
  red: '#dc2626', orange: '#ea580c', amber: '#d97706', brown: '#92400e', green: '#15803d',
  sky: '#0369a1', violet: '#7c3aed', pink: '#db2777', rose: '#e11d48', slate: '#475569',
};

const VOWELS = /[aeiou]/;
// The tile colour of one part of a word: 'vowel' (amber), 'team' (blue) or 'consonant' (white).
export function partTone(part) {
  const [text, mark] = part.split(':');
  if (mark) return { v: 'vowel', t: 'team', c: 'consonant' }[mark];
  if (text === 'qu') return 'consonant';
  if (text.length === 1) return VOWELS.test(text) ? 'vowel' : 'consonant';
  return VOWELS.test(text) ? 'team' : 'consonant';
}
export const wordParts = (parts) => parts.split('|').map((part) => ({ text: part.split(':')[0], tone: partTone(part) }));
