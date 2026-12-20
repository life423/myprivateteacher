// Builds src/site/free/nonsenseWordBank.js: the made-up words the free nonsense word generator
// (/resources/nonsense-word-generator) picks from. Every word follows the usual spelling of its
// pattern, and is left out if it is a real word, sounds like one (rane, like rain), is a common
// first name, or looks like a rude word. Checking against a big English word list happens here,
// once, so the page never has to download one.
//
// Run: node scripts/make-nonsense-word-bank.mjs --words <words.txt> [--words <more.txt>]
// (one word per line; the MIT-licensed word-list package's words.txt works well)
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const args = process.argv.slice(2);
const lists = args.flatMap((arg, i) => (arg === '--words' ? [args[i + 1]] : []));
if (!lists.length) throw new Error('Give at least one --words <file>');
const real = new Set(lists.flatMap((file) => readFileSync(file, 'utf8').split(/\r?\n/)).map((w) => w.trim().toLowerCase()).filter((w) => /^[a-z]+$/.test(w)));

// Short first names and nicknames a child would know as a name, not a nonsense word.
const NAMES = `abe al alf ann ash bab bart bea bec bel ben bert bess bev bill bob bud cal cam carl cass chad chet chip
dad dan dave deb del dell dex dom don dot dug ed eli fay fern fran fred gab gail gay gene gil greg gus hal hank
herb hugh jack jade jake jan jane jay jean jed jeff jen jess jill jim jo joan joe jon josh joy jud jude jules june
kat kate kay ken kim kip kit kurt lane lee len les lil lin liz lon lou luke lyn mack mae mag maj mar mark matt max
meg mel mick mike mim moe mom nan nat ned neil nell nick nik nim noel norm pam pat paul peg pen pete phil pip rae
ralph ray red reg rex rhod rick rob rod ron rose roy rus russ ruth sal sam sean seth shay sid sol stan sue tad tam
ted tess theo tim tod tom toni tony troy val van vic viv walt wes will zac zack zed zeke zoe dee bree tia mia
shane dane gabe cath nash zane cade kade jace tate wade nate seth beth jose lyle`.split(/\s+/);

// Spellings close to rude or hurtful words: any word containing one is left out.
const RUDE = `fuk fuc fuq phuk shit shyt sht shiz dik dic kok cok cock kum cum jiz jis fap nig neg negr tit twat cunt kunt
fag pis puss poon porn sex seks hor whor slut slag jap gook kike kyke spic spik chink coon dyke dike homo rape wank
bum butt arse ass azz boob bewb nip pube turd crap damn hell cuck jugs muff knob lez nazi kkk hitl poo pee pew vag
bich bitch biat hoe gay pud weed dop dope pot meth crak tard spaz smut thot dild nud nude pron pec sux suk sukk sucker
wtf omg lol gat gun kil kill die ded dead yeet derp herp twerk perv yolo fack fuck capt dept sept boop goob noob`.split(/\s+/);

// A rough sound key, so made-up words that would be read as real ones are caught: rane = rain.
function soundKey(word) {
  return word
    .replace(/^wh/, 'w').replace(/^kn/, 'n').replace(/^gn/, 'n').replace(/^wr/, 'r').replace(/ph/g, 'f').replace(/mb$/, 'm')
    .replace(/g(?=[eiy])/g, 'j').replace(/ear(?=[^aeiou]|$)|ir|ur/g, 'er').replace(/^wor/, 'wer')
    .replace(/igh/g, 'I')
    .replace(/([aeiou])([^aeiou])e$/, (_, v, c) => v.toUpperCase() + c)
    .replace(/ai|ay|ei|ey|ea(?=k$)/g, 'A').replace(/ee|ea|ie(?=.)/g, 'E').replace(/oa|oe$|ow$/g, 'O')
    .replace(/oo|ew|ue$/g, 'U').replace(/oi|oy/g, 'Y').replace(/ou|ow/g, 'W').replace(/au|aw/g, 'X')
    .replace(/ck|c(?=[aou]|$|[^eiy])|q/g, 'k').replace(/ce|ci/g, (m) => 's' + m[1])
    .replace(/(.)\1+/g, '$1');
}
// Spellings children see for real words online and in texts: they read as those words.
const SOUNDS_LIKE = 'wun wut wot wuz wos sed gud luv shud wud cud coz thru frum sum dun tuff stuf luve shuve'.split(' ');
// Words the lists above miss: short forms, brands, names of things and slang a child may know.
const ALSO_REAL = 'hed zen min feb vip gop fam dat lan dem von vom nug vap vape chem shem chen shen bebe sesh fing yoot meep smeg noom moog zerg zork jort'.split(' ');
const realSounds = new Set([...real].filter((w) => w.length <= 7).map(soundKey));

const VOWELS = ['a', 'e', 'i', 'o', 'u'];
// k before e and i, c before a, o and u, as English usually spells them.
const ONSETS = (v) => ['b', v === 'e' || v === 'i' ? 'k' : 'c', 'd', 'f', 'g', 'h', 'j', 'l', 'm', 'n', 'p', 'r', 's', 't', 'v', 'w', 'y', 'z'];
// Single letters that end a short-vowel word in its usual spelling (not f, l, s, z: those double; not c, k: ck).
const CODAS = ['b', 'd', 'g', 'm', 'n', 'p', 't'];
const BLENDS_START = ['bl', 'cl', 'fl', 'gl', 'pl', 'sl', 'br', 'cr', 'dr', 'fr', 'gr', 'pr', 'tr', 'sk', 'sm', 'sn', 'sp', 'st', 'sw', 'tw'];
const BLENDS_END = ['nd', 'nt', 'mp', 'st', 'sk', 'sp', 'lt', 'lp', 'ft', 'pt'];
const VCE_MIDDLE = ['b', 'd', 'k', 'l', 'm', 'n', 'p', 't', 'v', 'z'];

const each = (...parts) => parts.reduce((acc, part) => acc.flatMap((a) => part.map((p) => a + p)), ['']);

// Each pattern: the words it makes, and which vowel letter each word is practising.
const PATTERNS = {
  cvc: () => VOWELS.flatMap((v) => each(ONSETS(v), [v], CODAS).map((w) => [w, v])),
  digraphs: () => VOWELS.flatMap((v) => [
    ...each(['sh', 'ch', 'th', ...(v === 'u' || v === 'o' ? [] : ['wh'])], [v], CODAS),
    ...each(ONSETS(v).filter((o) => o !== 'w' && o !== 'y'), [v], ['sh', 'th', 'ck', 'ng']),
  ].map((w) => [w, v])),
  blends: () => VOWELS.flatMap((v) => [
    ...each(BLENDS_START.filter((b) => !(b[0] === 'c' && (v === 'e' || v === 'i'))), [v], CODAS),
    ...each(ONSETS(v).filter((o) => o !== 'w' && o !== 'y'), [v], BLENDS_END),
  ].map((w) => [w, v])),
  'silent-e': () => VOWELS.flatMap((v) => each([...ONSETS(v).filter((o) => o !== 'w' && o !== 'y' && o !== 'c' && o !== 'k'), 'sh', 'th'], [v], VCE_MIDDLE, ['e']).map((w) => [w, v])),
  'vowel-teams': () => [
    ...each(ONSETS('a'), ['ai'], ['b', 'd', 'g', 'm', 'n', 'p', 't']).map((w) => [w, 'a']),
    ...each([...ONSETS('a'), 'bl', 'cl', 'fl', 'pl', 'sl', 'gr', 'tr', 'st', 'sw'], ['ay']).map((w) => [w, 'a']),
    ...each(ONSETS('e'), ['ee', 'ea'], ['b', 'd', 'g', 'm', 'n', 'p', 't']).map((w) => [w, 'e']),
    ...each(ONSETS('i'), ['igh'], ['t']).map((w) => [w, 'i']),
    ...each(ONSETS('o'), ['oa'], ['b', 'd', 'g', 'm', 'n', 'p', 't']).map((w) => [w, 'o']),
    ...each(ONSETS('o'), ['oo'], ['b', 'd', 'g', 'm', 'n', 'p', 't']).map((w) => [w, 'u']),
  ],
  'r-controlled': () => VOWELS.flatMap((v) => each(ONSETS(v).filter((o) => o !== 'w' && o !== 'y'), [v + 'r'], ['b', 'd', 'g', 'k', 'm', 'n', 'p', 't']).map((w) => [w, v])),
};

// The same words on every run: a seeded shuffle, then at most this many for each vowel.
const KEEP = 60;
let seed = 20261220;
const random = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
const shuffle = (list) => {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
};

const ok = (w) => !real.has(w) && !SOUNDS_LIKE.includes(w) && !ALSO_REAL.includes(w) && !w.endsWith('uve') && !real.has(w + 's') && !NAMES.includes(w) && !RUDE.some((r) => w.includes(r)) && !realSounds.has(soundKey(w));
const bank = {};
for (const [pattern, make] of Object.entries(PATTERNS)) {
  bank[pattern] = {};
  const words = [...new Map(make().map(([w, v]) => [w, v])).entries()].filter(([w]) => ok(w));
  for (const v of VOWELS) {
    const forVowel = words.filter(([, vowel]) => vowel === v).map(([w]) => w);
    if (forVowel.length) bank[pattern][v] = shuffle(forVowel).slice(0, KEEP).sort();
  }
  console.log(pattern, Object.fromEntries(Object.entries(bank[pattern]).map(([v, list]) => [v, list.length])));
}

const file = fileURLToPath(new URL('../src/site/free/nonsenseWordBank.js', import.meta.url));
writeFileSync(file, `// Made by scripts/make-nonsense-word-bank.mjs: do not edit by hand.
// Made-up words for the free nonsense word generator, by pattern and then by the vowel each
// one practises. None is a real English word, sounds like one, or is a common first name.
export const NONSENSE_WORD_BANK = ${JSON.stringify(bank)};
`.replace(/\n/g, '\r\n'));
