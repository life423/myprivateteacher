// Shared by the tile player, practice filters, mouth pictures and local renderer.
const ids = {
  c: 'k', ck: 'k', ph: 'f', 'ă': 'short-a', 'ĕ': 'short-e', 'ĭ': 'short-i', 'ŏ': 'short-o', 'ŭ': 'short-u',
  'ā': 'long-a', ai: 'long-a', 'ī': 'long-i', igh: 'long-i', 'ō': 'long-o', oa: 'long-o',
  'ū': 'long-u', 'ē': 'ee', ea: 'ee', ou: 'ow', er: 'r-vowel', ir: 'r-vowel', ur: 'r-vowel',
};
export function soundId(sound, word) {
  if (sound === 'th') return ['this', 'then', 'that'].includes(word) ? 'th-voiced' : 'th-unvoiced';
  return ids[sound] ?? sound;
}
