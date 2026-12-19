import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import http from 'node:http';
import express from 'express';
import { cleanLessonContext, createLessonChat, lessonBrief, lessonChatRoutes } from './lessonChat.js';
import { createLessonNotes } from './lessonNotes.js';
import { memoryLessonCollection } from './lessonFixtures.js';

const OWNER = '11111111-1111-4111-8111-111111111111';
let server, origin, calls, chat;
const post = (body, { owner = OWNER, headers = {} } = {}) => fetch(`${origin}/api/lesson-chat`, { method: 'POST', headers: { 'content-type': 'application/json', ...(owner ? { 'x-fixture-owner': owner } : {}), ...headers }, body: JSON.stringify(body) });
const context = { lessonTitle: 'sh words for Maya', steps: [{ title: 'Warm up' }, { title: 'Blend sh', targets: 'ship, shop' }], step: 1, letters: 'sh i p', boxes: 3, pictures: ['Ship'], game: 'Word Ladder', score: '3 of 5' };

beforeEach(async () => {
  calls = [];
  const notes = createLessonNotes({ collection: memoryLessonCollection() });
  await notes.save(OWNER, '33333333-3333-4333-8333-333333333331', { note: 'Maya Lopez mixed up ch and sh.', student: 'Maya Lopez', endedAt: Date.parse('2026-12-10T16:00:00Z'), sounds: [{ sound: 'sh', status: 'working' }] });
  chat = createLessonChat({ notes, writer: { write: async (request) => { calls.push(request); return 'Try shop, fish and wish with [Student].'; } } });
  const app = express();
  app.use('/api/lesson-chat', lessonChatRoutes({ chat, currentTutor: async (req) => (req.get('x-fixture-owner') ? { id: req.get('x-fixture-owner') } : null), sameSite: (req) => !req.get('origin') || req.get('origin') === origin }));
  server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  origin = `http://127.0.0.1:${server.address().port}`;
});
afterEach(async () => { server.closeIdleConnections(); await new Promise((resolve) => server.close(resolve)); });

describe('lesson helper', () => {
  it('needs sign-in and this site', async () => {
    expect((await post({ messages: [{ role: 'user', text: 'hi' }] }, { owner: null })).status).toBe(401);
    expect((await post({ messages: [{ role: 'user', text: 'hi' }] }, { headers: { origin: 'https://elsewhere.example' } })).status).toBe(403);
    expect(calls).toHaveLength(0);
  });
  it('answers with the lesson and recent notes, never sending the name', async () => {
    const res = await post({ student: 'Maya Lopez', context, messages: [{ role: 'user', text: 'More words for Maya?' }, { role: 'assistant', text: 'ship' }, { role: 'user', text: 'Five more please' }] });
    expect(res.status).toBe(200);
    expect((await res.json()).reply).toBe('Try shop, fish and wish with Maya.');
    const sent = JSON.stringify(calls[0]);
    expect(sent).not.toMatch(/maya|lopez/i);
    expect(calls[0].instructions).toContain('> Step 2: Blend sh. Targets: ship, shop');
    expect(calls[0].instructions).toContain('Letter tiles on the board: sh i p, with 3 sound boxes.');
    expect(calls[0].instructions).toContain('sh working on');
    expect(calls[0].instructions).toContain('mixed up ch and sh');
    expect(calls[0].input.map((m) => m.role)).toEqual(['user', 'assistant', 'user']);
  });
  it('needs a question last', async () => {
    expect((await post({ messages: [{ role: 'assistant', text: 'hello' }] })).status).toBe(400);
    expect((await post({ messages: 'nope' })).status).toBe(400);
  });
  it('keeps the context small and tidy', () => {
    const clean = cleanLessonContext({ steps: [{ title: 'A' }], step: 4, boxes: 99, pictures: ['x', 3, ''] });
    expect(clean).toMatchObject({ step: null, boxes: 0, pictures: ['x'] });
    expect(lessonBrief({ student: '', context: cleanLessonContext({}) })).toContain('No lesson plan is open.');
  });
  it('slows down a runaway', async () => {
    let time = 0;
    const busy = createLessonChat({ writer: { write: async () => 'ok' }, now: () => time });
    for (let i = 0; i < 40; i += 1) await busy.ask(OWNER, { messages: [{ role: 'user', text: 'q' }] });
    await expect(busy.ask(OWNER, { messages: [{ role: 'user', text: 'q' }] })).rejects.toMatchObject({ status: 429 });
    time = 11 * 60_000;
    await expect(busy.ask(OWNER, { messages: [{ role: 'user', text: 'q' }] })).resolves.toBe('ok');
  });
  it('says when it is not set up', async () => {
    await expect(createLessonChat({}).ask(OWNER, { messages: [{ role: 'user', text: 'q' }] })).rejects.toMatchObject({ status: 503 });
  });
});
