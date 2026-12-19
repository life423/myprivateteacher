import { describe, expect, it } from 'vitest';
import { askHelper, lessonStarters, usingLine } from './LessonHelper.jsx';

describe('lesson helper client', () => {
  it('gives up on a wait that never ends', async () => {
    const never = (_url, { signal }) => new Promise((_resolve, reject) => signal.addEventListener('abort', () => reject(new Error('aborted'))));
    await expect(askHelper({}, { fetchImpl: never, waitMs: 20 })).rejects.toThrow('taking too long');
  });
  it('returns the answer and its words', async () => {
    const ok = async () => ({ ok: true, json: async () => ({ reply: 'Try these.', words: [{ word: 'bed', tiles: ['b', 'e', 'd'] }] }) });
    await expect(askHelper({}, { fetchImpl: ok })).resolves.toEqual({ reply: 'Try these.', words: [{ word: 'bed', tiles: ['b', 'e', 'd'] }] });
  });
  it('offers chips that follow the lesson', () => {
    const blank = { lessonTitle: '', steps: [], step: null, letters: '', game: '', pictures: [] };
    const labels = (known, profile, student) => lessonStarters({ ...blank, ...known }, profile, student).map((chip) => chip.label);
    expect(labels({}, {}, '')).toEqual(["Pick today's sound", 'Game idea']);
    expect(labels({ letters: 'b e d' }, { mixups: [['e', 'i']] }, 'Drew')).toEqual(['More short e words', 'Sentence with these', 'Sound box set', 'e vs i practice', 'Last time?', 'Game idea']);
    expect(labels({ letters: 'sh i p', game: 'Word Ladder' })).toEqual(['Easier round', 'Harder round', 'More sh words', 'Sentence with these', 'Sound box set']);
    expect(labels({ pictures: ['Short a page'], lessonTitle: 'Short a' }, { sounds: [{ sound: 'ck', status: 'new' }] })).toEqual(['Ideas for this page', 'More ck practice', 'Next step', 'Game idea', 'Words for this']);
  });
  it('says what it is using', () => {
    const known = { lessonTitle: 'Short e', steps: [{ title: 'Warm up' }, { title: 'Blend short e' }, { title: 'Read' }], step: 1, letters: 'b e d', game: '', pictures: [] };
    expect(usingLine(known, 'Drew')).toBe("step 2 of 3, Blend short e · tiles b e d · Drew's recent notes");
    expect(usingLine({ lessonTitle: '', steps: [], step: null, letters: '', game: '', pictures: [] }, '')).toBe('');
  });
});
