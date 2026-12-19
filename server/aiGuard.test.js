import { describe, expect, it } from 'vitest';
import { createAiGuard } from './aiGuard.js';

const andrew = { id: 'a1', email: 'Teacher@Example.com' };
const stranger = { id: 'z9', email: 'someone@example.com' };
const quiet = { log: () => {} };

describe('AI guard', () => {
  it('lets in only listed accounts, by email or id', () => {
    const guard = createAiGuard({ env: { AI_ALLOWED_EMAILS: 'teacher@example.com, other@example.com', AI_ALLOWED_TUTOR_IDS: 'b2' }, ...quiet });
    expect(guard.allowed(andrew)).toBe(true);
    expect(guard.allowed({ id: 'b2', email: 'x@y.z' })).toBe(true);
    expect(guard.allowed(stranger)).toBe(false);
    expect(guard.allowed(null)).toBe(false);
    expect(() => guard.take(stranger, 'test')).toThrow(expect.objectContaining({ status: 403 }));
  });
  it('lets nobody in without a list, or when switched off', () => {
    expect(createAiGuard({ env: {}, ...quiet }).allowed(andrew)).toBe(false);
    expect(createAiGuard({ env: { AI_ENABLED: 'false', AI_ALLOWED_EMAILS: 'teacher@example.com' }, ...quiet }).allowed(andrew)).toBe(false);
  });
  it('caps each minute, each day and the whole site', () => {
    let time = Date.parse('2026-12-19T10:00:00Z');
    const lines = [];
    const guard = createAiGuard({ env: { AI_ALLOWED_TUTOR_IDS: 'a1,b2' }, now: () => time, limits: { perMinute: 2, perDay: 3, siteDay: 4 }, log: (line) => lines.push(line) });
    guard.take(andrew, 'helper'); guard.take(andrew, 'helper');
    expect(() => guard.take(andrew, 'helper')).toThrow(/minute/);
    time += 61_000;
    guard.take(andrew, 'helper');
    expect(() => guard.take(andrew, 'helper')).toThrow(/today/);
    guard.take({ id: 'b2' }, 'report');
    expect(() => guard.take({ id: 'b2' }, 'report')).toThrow(/back tomorrow/);
    time += 24 * 3600_000;
    expect(() => guard.take(andrew, 'helper')).not.toThrow();
    expect(lines.at(-1)).toBe('AI use: helper by tutor a1, 1 today, 1 on the site today.');
  });
});
