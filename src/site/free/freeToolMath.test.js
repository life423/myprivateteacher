import { describe, expect, it } from 'vitest';
import { NONSENSE_WORD_BANK } from './nonsenseWordBank.js';
import { accuracyBand, fluency, incomeAt, nonsenseWordsAvailable, pickNonsenseWords, tutoringRate, WORD_PATTERNS, WORD_VOWELS } from './freeToolMath.js';

describe('reading fluency', () => {
  it('counts words correct per minute and accuracy', () => {
    expect(fluency({ words: 104, errors: 4, seconds: 60 })).toEqual({ correct: 100, wcpm: 100, accuracy: 96.2 });
    // Half a minute doubles up; 90 seconds scales down.
    expect(fluency({ words: 50, errors: 0, seconds: 30 }).wcpm).toBe(100);
    expect(fluency({ words: 150, errors: 6, seconds: 90 }).wcpm).toBe(96);
  });
  it('waits for numbers that make sense', () => {
    expect(fluency({ words: 0, errors: 0, seconds: 60 })).toBeNull();
    expect(fluency({ words: 10, errors: 11, seconds: 60 })).toBeNull();
    expect(fluency({ words: 10, errors: 0, seconds: 0 })).toBeNull();
    expect(fluency({ words: NaN, errors: 0, seconds: 60 })).toBeNull();
  });
  it('names a band for every accuracy', () => {
    expect(accuracyBand(100).name).toBe('Easy');
    expect(accuracyBand(96.2).name).toBe('Right for teaching');
    expect(accuracyBand(80).name).toBe('Too hard for now');
  });
});

describe('tutoring rate', () => {
  const plan = { income: 40000, costs: 2000, sessionsPerWeek: 20, weeksPerYear: 42, sessionMinutes: 60, unpaidMinutes: 15, cancelledPercent: 0 };
  it('splits the income and costs over the paid sessions, rounding up', () => {
    expect(tutoringRate(plan)).toEqual({ paidSessions: 840, perSession: 50, perTeachingHour: 50, perWorkingHour: 40, hoursPerWeek: 25 });
    expect(tutoringRate({ ...plan, cancelledPercent: 10 }).perSession).toBe(56);
    expect(tutoringRate({ ...plan, sessionMinutes: 45 }).perTeachingHour).toBe(67);
  });
  it('works the other way round', () => {
    expect(incomeAt(50, plan)).toBe(40000);
  });
  it('waits for numbers that make sense', () => {
    expect(tutoringRate({ ...plan, sessionsPerWeek: 0 })).toBeNull();
    expect(tutoringRate({ ...plan, cancelledPercent: 100 })).toBeNull();
    expect(tutoringRate({ ...plan, weeksPerYear: 60 })).toBeNull();
  });
});

describe('nonsense words', () => {
  const all = Object.values(NONSENSE_WORD_BANK).flatMap((byVowel) => Object.values(byVowel).flat());
  it('has words for every pattern, none repeated across patterns', () => {
    for (const { id } of WORD_PATTERNS) expect(Object.keys(NONSENSE_WORD_BANK[id]).length, id).toBeGreaterThan(0);
    expect(new Set(all).size).toBe(all.length);
  });
  it('leaves out real words, sound-alikes and names', () => {
    for (const word of ['cat', 'ship', 'rain', 'rane', 'lern', 'dum', 'jem', 'tom', 'shane', 'yeet']) expect(all, word).not.toContain(word);
  });
  it('picks the number asked for, from the chosen patterns and vowels, with no repeats', () => {
    let n = 0;
    const random = () => ((n = (n * 9301 + 49297) % 233280) / 233280);
    const words = pickNonsenseWords({ patterns: ['cvc', 'silent-e'], vowels: ['a', 'i'], count: 20, random });
    expect(words).toHaveLength(20);
    expect(new Set(words).size).toBe(20);
    const allowed = new Set([...NONSENSE_WORD_BANK.cvc.a, ...NONSENSE_WORD_BANK.cvc.i, ...NONSENSE_WORD_BANK['silent-e'].a, ...NONSENSE_WORD_BANK['silent-e'].i]);
    for (const word of words) expect(allowed.has(word), word).toBe(true);
  });
  it('gives what there is when the choices make fewer words', () => {
    const available = nonsenseWordsAvailable(['cvc'], ['a']);
    expect(pickNonsenseWords({ patterns: ['cvc'], vowels: ['a'], count: 500 })).toHaveLength(available);
    expect(pickNonsenseWords({ patterns: ['vowel-teams'], vowels: ['i'], count: 10 })).toEqual([]);
    expect(nonsenseWordsAvailable(WORD_PATTERNS.map((p) => p.id), WORD_VOWELS)).toBe(all.length);
  });
});
