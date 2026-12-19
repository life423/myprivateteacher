import { describe, expect, it } from 'vitest';
import { clearLessonSummary, forgetLessonStudent, lessonLength, lessonStartedAt, lessonStudent, loadLessonSummary, rememberLessonStudent, saveLessonSummary } from './lessonSummary.js';

const memory = () => {
  const data = new Map();
  return { getItem: (k) => (data.has(k) ? data.get(k) : null), setItem: (k, v) => data.set(k, String(v)), removeItem: (k) => data.delete(k) };
};

describe('lesson summary', () => {
  it('keeps the first start time for the same room, and restarts for a new one', () => {
    const s = memory();
    expect(lessonStartedAt(s, '1234', 1000)).toBe(1000);
    expect(lessonStartedAt(s, '1234', 5000)).toBe(1000);
    expect(lessonStartedAt(s, '9876', 7000)).toBe(7000);
  });

  it('saves and cleans the wrap-up', () => {
    const s = memory();
    saveLessonSummary(s, { id: 'lesson-1', note: 'Good', code: '4821', key: 'a'.repeat(32), startedAt: 0, endedAt: 42 * 60_000, student: ' Maya ', lesson: { title: 'Short a', reached: 4, total: 5 }, games: ['Word Ladder', 7, ''], pictures: 6 });
    expect(loadLessonSummary(s)).toEqual({ id: 'lesson-1', note: 'Good', sounds: [], code: '4821', key: 'a'.repeat(32), startedAt: 0, endedAt: 42 * 60_000, student: 'Maya', lesson: { title: 'Short a', reached: 4, total: 5 }, games: ['Word Ladder'], pictures: 6 });
    clearLessonSummary(s);
    expect(loadLessonSummary(s)).toBeNull();
  });

  it('leaves out what is malformed', () => {
    const s = memory();
    s.setItem('mpt.lessonSummary', JSON.stringify({ code: '12', key: 'nope', startedAt: 10, endedAt: 5, lesson: { title: '' } }));
    expect(loadLessonSummary(s)).toMatchObject({ id: null, note: '', code: null, key: null, startedAt: null, lesson: null, games: [], pictures: 0 });
    s.setItem('mpt.lessonSummary', '{broken');
    expect(loadLessonSummary(s)).toBeNull();
  });

  it('remembers and forgets the student', () => {
    const s = memory();
    rememberLessonStudent(s, 'Maya');
    expect(lessonStudent(s)).toBe('Maya');
    rememberLessonStudent(s, '  ');
    expect(lessonStudent(s)).toBeNull();
    rememberLessonStudent(s, 'Leo');
    forgetLessonStudent(s);
    expect(lessonStudent(s)).toBeNull();
  });

  it('says how long the lesson ran', () => {
    expect(lessonLength(0, 42 * 60_000)).toBe('42 minutes');
    expect(lessonLength(0, 20_000)).toBe('1 minute');
    expect(lessonLength(0, 65 * 60_000)).toBe('1 hour 5 minutes');
    expect(lessonLength(0, 120 * 60_000)).toBe('2 hours');
    expect(lessonLength(null, 1000)).toBeNull();
  });
});
