import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import http from 'node:http';
import express from 'express';
import { lessonNoteRoutes } from './lessonNoteRoutes.js';
import { createLessonNotes, MAX_NOTE_LENGTH, RECENT_NOTES } from './lessonNotes.js';
import { memoryLessonCollection } from './lessonFixtures.js';

let server, origin, collection;
const note = { note: 'Strong on short a. Start with sh next time.', student: 'Maya', lessonTitle: 'Short a', startedAt: 1000, endedAt: 2_521_000, games: ['Word Ladder'] };
const request = (path = '', { method = 'GET', owner = 'owner-a', body, headers = {} } = {}) => fetch(`${origin}/api/lesson-notes${path}`, { method, headers: { ...(owner ? { 'x-fixture-owner': owner } : {}), ...(body === undefined ? {} : { 'content-type': 'application/json' }), ...headers }, body: body === undefined ? undefined : JSON.stringify(body) });

beforeEach(async () => {
  collection = memoryLessonCollection();
  const notes = createLessonNotes({ collection });
  const app = express();
  app.use('/api/lesson-notes', lessonNoteRoutes({ notes, currentTutor: async (req) => (req.get('x-fixture-owner') ? { id: req.get('x-fixture-owner') } : null), sameSite: (req) => !req.get('origin') || req.get('origin') === origin }));
  server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  origin = `http://127.0.0.1:${server.address().port}`;
});
afterEach(async () => { server.closeIdleConnections(); await new Promise((resolve) => server.close(resolve)); });

describe('private lesson notes', () => {
  it('needs sign-in and this site for changes', async () => {
    expect((await request('', { owner: null })).status).toBe(401);
    expect((await request('/note-a', { method: 'PUT', body: note, headers: { origin: 'https://elsewhere.example' } })).status).toBe(403);
    expect(collection.records.size).toBe(0);
  });

  it('saves, updates, lists newest first, and removes an emptied note', async () => {
    expect((await request('/note-a', { method: 'PUT', body: note })).status).toBe(200);
    await request('/note-b', { method: 'PUT', body: { ...note, note: 'Later lesson', endedAt: 9_000_000 } });
    await request('/note-a', { method: 'PUT', body: { ...note, note: 'Edited' } });
    const { notes } = await request().then((r) => r.json());
    expect(notes.map((n) => [n.id, n.note])).toEqual([['note-b', 'Later lesson'], ['note-a', 'Edited']]);
    expect(notes[1]).toMatchObject({ student: 'Maya', lessonTitle: 'Short a', games: ['Word Ladder'] });
    await request('/note-a', { method: 'PUT', body: { ...note, note: '   ' } });
    expect((await request().then((r) => r.json())).notes.map((n) => n.id)).toEqual(['note-b']);
  });

  it('keeps each tutor’s notes to themselves', async () => {
    await request('/note-a', { method: 'PUT', body: note });
    expect((await request('', { owner: 'owner-b' }).then((r) => r.json())).notes).toEqual([]);
    expect((await request('/note-a', { method: 'PUT', owner: 'owner-b', body: { ...note, note: 'mine now' } })).status).toBe(404);
    await request('/note-a', { method: 'DELETE', owner: 'owner-b' });
    expect((await request().then((r) => r.json())).notes[0].note).toBe(note.note);
  });

  it('rejects notes that are too long or malformed, and lists only the recent ones', async () => {
    expect((await request('/note-a', { method: 'PUT', body: { ...note, note: 'x'.repeat(MAX_NOTE_LENGTH + 1) } })).status).toBe(400);
    expect((await request('/note-a', { method: 'PUT', body: { note: 'no time' } })).status).toBe(400);
    expect((await request('/bad id', { method: 'PUT', body: note })).status).toBe(404);
    for (let i = 0; i < RECENT_NOTES + 2; i++) await request(`/n${i}`, { method: 'PUT', body: { ...note, endedAt: 1_000_000 + i } });
    const { notes } = await request().then((r) => r.json());
    expect(notes).toHaveLength(RECENT_NOTES);
    expect(notes[0].id).toBe(`n${RECENT_NOTES + 1}`);
  });
});
