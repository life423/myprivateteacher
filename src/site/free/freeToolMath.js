// The sums behind the free calculators and the word picker on /resources, kept apart from the
// pages so they can be tested on their own.
import { NONSENSE_WORD_BANK } from './nonsenseWordBank.js';

// ── Reading fluency ─────────────────────────────────────────────────────────
// words: words the student read (attempted) in the time; errors: of those, read wrong.
// Returns null until the numbers make sense together.
export function fluency({ words, errors = 0, seconds }) {
  if (![words, errors, seconds].every(Number.isFinite) || words <= 0 || seconds <= 0 || errors < 0 || errors > words) return null;
  const correct = words - errors;
  return {
    correct,
    wcpm: Math.round((correct * 60) / seconds),
    accuracy: Math.round((correct / words) * 1000) / 10,
  };
}

// A common rule of thumb for how hard a passage is, from the share of words read correctly.
export const ACCURACY_BANDS = [
  { min: 98, name: 'Easy', text: 'Easy enough to read alone.' },
  { min: 95, name: 'Right for teaching', text: 'A good level to teach from, with support.' },
  { min: 0, name: 'Too hard for now', text: 'Too hard to read well yet. Try an easier passage.' },
];
export const accuracyBand = (accuracy) => ACCURACY_BANDS.find((band) => accuracy >= band.min);

// ── Tutoring rate ───────────────────────────────────────────────────────────
// What to charge per session to reach a yearly income (before tax) after costs, allowing for
// sessions that get cancelled and for the unpaid time around each one (planning, notes, emails).
export function tutoringRate({ income, costs = 0, sessionsPerWeek, weeksPerYear, sessionMinutes, unpaidMinutes = 0, cancelledPercent = 0 }) {
  const numbers = [income, costs, sessionsPerWeek, weeksPerYear, sessionMinutes, unpaidMinutes, cancelledPercent];
  if (!numbers.every(Number.isFinite) || income <= 0 || costs < 0 || sessionsPerWeek <= 0 || weeksPerYear <= 0 || weeksPerYear > 52
    || sessionMinutes <= 0 || unpaidMinutes < 0 || cancelledPercent < 0 || cancelledPercent >= 100) return null;
  const paidSessions = sessionsPerWeek * weeksPerYear * (1 - cancelledPercent / 100);
  const perSession = Math.ceil((income + costs) / paidSessions);
  return {
    paidSessions: Math.round(paidSessions),
    perSession,
    perTeachingHour: Math.round((perSession * 60) / sessionMinutes),
    perWorkingHour: Math.round((perSession * 60) / (sessionMinutes + unpaidMinutes)),
    hoursPerWeek: Math.round((sessionsPerWeek * (sessionMinutes + unpaidMinutes)) / 6) / 10,
  };
}

// The other way round: the yearly income (before tax, after costs) a given rate brings in.
export function incomeAt(rate, { costs = 0, sessionsPerWeek, weeksPerYear, cancelledPercent = 0 }) {
  if (!Number.isFinite(rate) || rate < 0) return null;
  return Math.round(rate * sessionsPerWeek * weeksPerYear * (1 - cancelledPercent / 100) - costs);
}

// ── Nonsense words ──────────────────────────────────────────────────────────
export const WORD_PATTERNS = [
  { id: 'cvc', name: 'Short vowels', example: 'zat, mib' },
  { id: 'digraphs', name: 'Digraphs', example: 'shom, zeck' },
  { id: 'blends', name: 'Blends', example: 'clab, mest' },
  { id: 'silent-e', name: 'Silent e', example: 'bape, kime' },
  { id: 'vowel-teams', name: 'Vowel teams', example: 'baim, zoat' },
  { id: 'r-controlled', name: 'R-controlled', example: 'farb, zorn' },
];
export const WORD_VOWELS = ['a', 'e', 'i', 'o', 'u'];

// count words from the chosen patterns and vowels, taking turns between them, no repeats.
// random: a function like Math.random, so tests can pass a fixed one.
export function pickNonsenseWords({ patterns, vowels, count, random = Math.random }) {
  const pools = [];
  for (const pattern of patterns) {
    for (const vowel of vowels) {
      const words = NONSENSE_WORD_BANK[pattern]?.[vowel];
      if (words?.length) pools.push(shuffle(words, random));
    }
  }
  const picked = [];
  const order = shuffle(pools.map((_, i) => i), random);
  while (picked.length < count && pools.some((pool) => pool.length)) {
    for (const i of order) {
      if (picked.length >= count) break;
      const word = pools[i].pop();
      if (word && !picked.includes(word)) picked.push(word);
    }
  }
  return picked;
}

// How many different words the choices can make, to say when there are fewer than asked for.
export const nonsenseWordsAvailable = (patterns, vowels) => new Set(patterns.flatMap((p) => vowels.flatMap((v) => NONSENSE_WORD_BANK[p]?.[v] ?? []))).size;

function shuffle(list, random) {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}
