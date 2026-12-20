import { PHONEME_ARTICULATION_CARDS } from '../../data/phonemeArticulation.js';

// The Sounds tab is sound-first: the tutor picks a sound, then the mouth card for it.
// Older grouped mouth cards name their sounds with simple spellings; these map them on.
const LEGACY = {
  'th-unvoiced': ['th'], 'th-voiced': ['dh', 'th'], 'short-i': ['i'], 'short-e': ['e'], 'short-a': ['a'],
  'short-o': ['o', 'ah'], 'long-o': ['oh'], 'book-oo': ['oo'], 'moon-oo': ['oo'], ee: ['ee'],
};
const CARD_SPELLING_EXCLUDES = { 'book-oo': ['oo'] };
const clean = (value) => String(value ?? '').normalize('NFKC').toLowerCase().replaceAll('/', '').trim();

const sound = (card) => ({
  id: card.id, label: card.displaySound || card.id, title: card.title, keyword: card.keyword || '',
  ipa: card.ipa, tone: card.category === 'vowel' ? 'vowel' : card.category === 'sequence' ? 'team' : 'consonant',
  // Spellings a card's own sound list may use for this sound. IPA is matched only against a card's IPA,
  // so the long E (/i/) never picks up a short-i card.
  spellings: [...new Set([card.displaySound, card.id, ...(LEGACY[card.id] || [])].map(clean).filter(Boolean))],
  aliases: [...new Set((card.soundAliases || []).map(clean).filter(Boolean))],
  // A letter tile names letters, not phonetic symbols: /i/ is ee, /u/ is oo and /j/ is y in IPA.
  letters: [...new Set((card.soundAliases || []).map(clean).filter((value) => value && value !== clean(card.ipa)))],
  // Spellings a grouped card's sound list may use for this sound. "oo" on a grouped card means
  // moon, so book oo is found by its own card, never by that spelling.
  cardSpellings: [...new Set([card.displaySound, card.id, ...(LEGACY[card.id] || [])].map(clean).filter(Boolean))].filter((value) => !(CARD_SPELLING_EXCLUDES[card.id] || []).includes(value)),
  graphemes: [...new Set((card.graphemes || []).map(clean).filter(Boolean))],
  card,
});

const ALL = PHONEME_ARTICULATION_CARDS.map(sound);
export const SOUND_GROUPS = [
  { id: 'consonants', label: 'Consonants', sounds: ALL.filter((item) => item.tone === 'consonant') },
  { id: 'vowels', label: 'Vowels', sounds: ALL.filter((item) => item.tone === 'vowel') },
  { id: 'teams', label: 'R-controlled and glides', sounds: ALL.filter((item) => item.tone === 'team') },
];
export const soundById = (id) => ALL.find((item) => item.id === id) || null;

// Sounds that share a spelling (th, oo) show their keyword so the two stay apart.
const shared = new Set(ALL.filter((item, _, all) => all.some((other) => other !== item && other.label === item.label)).map((item) => item.id));
export const needsKeyword = (item) => shared.has(item.id);

// A card in the mouth-card collections, which live in Sounds rather than Pictures.
const SOUND_COLLECTIONS = new Set(['Mouth Pictures', 'Phoneme Articulation', 'Phoneme Articulation Reference']);
export const isSoundCard = (card) => SOUND_COLLECTIONS.has(card?.collection) || ['phoneme', 'sequence', 'dialect'].includes(card?.kind);

export function cardMatchesSound(card, item) {
  if (!card || !item) return false;
  if (card.kind === 'sound-picture') return false; // word pictures live in Pictures, not with the mouth cards
  if (card.id === `phoneme-${item.id}`) return true;
  if (card.ipa && clean(card.ipa) === clean(item.ipa)) return true;
  if (clean(card.title) === clean(item.title)) return true;
  // A one-sound card (it has its own IPA) belongs to that sound only: Book OO is not Moon OO.
  if (card.ipa || String(card.id || '').startsWith('phoneme-')) return false;
  const sounds = (Array.isArray(card.sounds) ? card.sounds : []).map(clean);
  return sounds.some((value) => item.cardSpellings.includes(value));
}

export function soundsMatching(query) {
  const wanted = clean(query);
  if (!wanted) return ALL;
  const exact = ALL.filter((item) => item.aliases.includes(wanted) || item.spellings.includes(wanted));
  if (exact.length) return exact;
  return ALL.filter((item) => [item.title, item.keyword, ...item.aliases].some((value) => clean(value).includes(wanted)));
}

// The sounds a letter tile can stand for: its own spelling first (sh, a), then the sounds that
// list it as another spelling (c is also /s/, ti is /sh/). Split digraphs (a_e) read as their vowel.
export function soundsForTile(text) {
  const wanted = clean(text);
  if (!wanted) return [];
  const own = ALL.filter((item) => item.spellings.includes(wanted) || item.letters.includes(wanted));
  const also = ALL.filter((item) => !own.includes(item) && item.graphemes.includes(wanted));
  // Dialect sounds (wh as in which) and rare spellings (ge as in garage) come after the usual one.
  const later = (item) => item.card.kind === 'dialect' || (item.card.rareGraphemes || []).includes(wanted);
  const ordered = [...own, ...also];
  return [...ordered.filter((item) => !later(item)), ...ordered.filter(later)];
}

// The mouth card a lesson step names by its sound: the card made for that sound first, then any
// mouth card that matches it, so a lesson keeps working when the library's cards change.
export function mouthCardFor(library = [], id) {
  const item = soundById(id);
  if (!item) return null;
  const usable = (card) => card && card.kind !== 'worksheet' && card.kind !== 'sound-picture';
  return library.find((card) => usable(card) && card.id === `phoneme-${id}`)
    || library.find((card) => usable(card) && isSoundCard(card) && cardMatchesSound(card, item))
    || library.find((card) => usable(card) && cardMatchesSound(card, item)) || null;
}
