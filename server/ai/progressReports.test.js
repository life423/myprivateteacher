import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import http from 'node:http';
import express from 'express';
import { progressReportRoutes } from './progressReportRoutes.js';
import { createAiGuard } from './aiGuard.js';
import { createProgressReports, hideName, reportPrompt, showName, skillsFromNotes } from './progressReports.js';
import { cleanChoices } from '../../shared/progressReports.js';
import { createLessonNotes, cleanSounds } from '../lessons/lessonNotes.js';
import { createOpenAI, outputText } from './openai.js';
import { memoryLessonCollection } from '../lessons/lessonFixtures.js';

const OWNER = '11111111-1111-4111-8111-111111111111';
const OTHER = '22222222-2222-4222-8222-222222222222';
const day = (date, time = '15:00') => Date.parse(`${date}T${time}:00Z`);
let server, origin, prompts, notes, writer;
const request = (path = '', { method = 'GET', owner = OWNER, body } = {}) => fetch(`${origin}/api/progress-reports${path}`, { method, headers: { ...(owner ? { 'x-fixture-owner': owner } : {}), ...(body === undefined ? {} : { 'content-type': 'application/json' }) }, body: body === undefined ? undefined : JSON.stringify(body) });

const choices = { progress: 'good', skills: [{ name: 'Silent e', level: 'practising' }], strengths: ['Works hard', 'Not a choice'], focus: ['Reading speed'], extra: 'Maya reads with her dad' };
const reply = { summary: '[Student] had a good term.', strengths: ['[Student] works hard.'], workingOn: ['Reading speed.'], home: ['Read together.'] };

beforeEach(async () => {
  prompts = [];
  notes = createLessonNotes({ collection: memoryLessonCollection() });
  writer = { write: async (prompt) => { prompts.push(prompt); return reply; } };
  const reports = createProgressReports({ collection: memoryLessonCollection(), notes, writer, now: () => new Date('2026-12-19T12:00:00Z') });
  const app = express();
  app.use('/api/progress-reports', progressReportRoutes({ reports, currentTutor: async (req) => (req.get('x-fixture-owner') ? { id: req.get('x-fixture-owner'), name: 'Pat Tutor' } : null), sameSite: (req) => !req.get('origin') || req.get('origin') === origin, guard: createAiGuard({ env: { AI_ALLOWED_TUTOR_IDS: [OWNER, OTHER].join(',') }, log: () => {} }) }));
  server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  origin = `http://127.0.0.1:${server.address().port}`;
  await notes.save(OWNER, '33333333-3333-4333-8333-333333333331', { note: 'Maya Lopez blended sh well. Maya\'s confidence is up.', student: 'Maya Lopez', lessonTitle: 'sh words', endedAt: day('2026-11-04'), games: ['Word Ladder'], sounds: [{ sound: 'sh', status: 'working' }] });
  await notes.save(OWNER, '33333333-3333-4333-8333-333333333332', { note: '', student: 'maya lopez', endedAt: day('2026-12-02'), sounds: [{ sound: 'SH', status: 'secure' }, { sound: 'ck', status: 'new' }] });
  await notes.save(OWNER, '33333333-3333-4333-8333-333333333333', { note: 'Different child', student: 'Sam', endedAt: day('2026-12-03') });
});
afterEach(async () => { server.closeIdleConnections(); await new Promise((resolve) => server.close(resolve)); });

describe('names stay on our server', () => {
  it('hides every form of the name and puts the first name back', () => {
    expect(hideName('Maya Lopez read. maya\'s turn. Mayan art. Lopez said hi.', 'Maya Lopez')).toBe('[Student] read. [Student]\'s turn. Mayan art. [Student] said hi.');
    expect(showName('[Student] and [ student ]', 'Maya Lopez')).toBe('Maya and Maya');
  });
  it('builds a prompt with no name in it', () => {
    const prompt = reportPrompt({ student: 'Maya Lopez', from: '2026-11-01', to: '2026-12-19', notes: [{ note: 'Maya did well', endedAt: day('2026-11-04'), games: ['Bingo'] }], attendance: { taught: 1, scheduled: 2 }, choices: cleanChoices(choices) });
    expect(prompt.instructions + prompt.input).not.toMatch(/maya|lopez/i);
    expect(prompt.input).toContain('Overall progress, chosen by the tutor: Good progress.');
    expect(prompt.input).toContain('- Silent e: Practising');
    expect(prompt.input).not.toContain('Not a choice');
    expect(prompt.schema.name).toBe('progress_report');
    expect(reportPrompt({ student: 'Maya', from: 'a', to: 'b', notes: [{ note: 'private', endedAt: 1 }], choices: cleanChoices({ ...choices, useNotes: false }) }).input).not.toContain('private');
  });
  it('turns sound marks into skill levels, latest first', () => {
    expect(skillsFromNotes([{ sounds: [{ sound: 'sh', status: 'working' }] }, { sounds: [{ sound: 'sh', status: 'secure' }, { sound: 'ck', status: 'new' }] }])).toEqual([{ name: '“sh” sound', level: 'secure' }, { name: '“ck” sound', level: 'introduced' }]);
  });
});

describe('progress reports', () => {
  it('needs sign-in', async () => {
    expect((await request('', { owner: null })).status).toBe(401);
  });
  it('gathers what the records know for a student and period', async () => {
    const data = await request('/gather', { method: 'POST', body: { student: 'Maya Lopez', from: '2026-11-01', to: '2026-12-19' } }).then((r) => r.json());
    expect(data).toMatchObject({ notes: 2, attendance: { taught: 2, scheduled: null } });
    expect(data.skills.map((s) => s.level)).toEqual(['secure', 'introduced']);
  });
  it('makes a fixed-form report from the choices, without the name, kept per tutor', async () => {
    const res = await request('', { method: 'POST', body: { ...choices, student: 'Maya Lopez', from: '2026-11-01', to: '2026-12-19', timeZone: 'America/Chicago' } });
    expect(res.status).toBe(200);
    const { report } = await res.json();
    expect(report).toMatchObject({ student: 'Maya Lopez', tutorName: 'Pat Tutor', progress: 'good', attendance: { taught: 2 }, skills: [{ name: 'Silent e', level: 'practising' }] });
    expect(report.sections).toEqual({ summary: 'Maya had a good term.', strengths: ['Maya works hard.'], workingOn: ['Reading speed.'], home: ['Read together.'] });
    expect(JSON.stringify(prompts[0])).not.toMatch(/maya|lopez|Different child/i);
    const list = await request().then((r) => r.json());
    expect(list.reports.map((r) => r.id)).toEqual([report.id]);
    expect(list.students).toEqual(['Maya Lopez', 'Sam']);
    expect(list.writing).toBe(true);
    expect((await request(`/${report.id}`, { owner: OTHER })).status).toBe(404);
    expect((await request('', { owner: OTHER }).then((r) => r.json())).reports).toEqual([]);
  });
  it('drafts for every signed-in tutor, not for signed-out visitors', async () => {
    const stranger = '33333333-3333-4333-8333-333333333333';
    expect((await (await request('', { owner: stranger })).json()).writing).toBe(true);
    expect((await (await request('')).json()).writing).toBe(true);
    expect((await request('', { method: 'POST', owner: null, body: { student: 'Sam', from: '2026-12-01', to: '2026-12-19', choices } })).status).toBe(401);
    expect(prompts).toHaveLength(0);
  });
  it('needs an overall progress choice', async () => {
    expect((await request('', { method: 'POST', body: { student: 'Sam', from: '2026-12-01', to: '2026-12-19' } })).status).toBe(400);
    expect(prompts).toHaveLength(0);
  });
  it('saves edits to any part, and deletes', async () => {
    const { report } = await request('', { method: 'POST', body: { ...choices, student: 'Sam', from: '2026-12-01', to: '2026-12-19' } }).then((r) => r.json());
    const saved = await request(`/${report.id}`, { method: 'PUT', body: { sections: { summary: 'Edited', strengths: ['A', ' '], workingOn: [], home: [] }, progress: 'excellent', skills: [{ name: 'Spelling', level: 'secure' }], tutorName: 'Ms P' } }).then((r) => r.json());
    expect(saved.report).toMatchObject({ progress: 'excellent', tutorName: 'Ms P', skills: [{ name: 'Spelling', level: 'secure' }], sections: { summary: 'Edited', strengths: ['A'] } });
    await request(`/${report.id}`, { method: 'DELETE' });
    expect((await request(`/${report.id}`)).status).toBe(404);
  });
});
describe('lesson note sounds', () => {
  it('keeps one mark per sound, lower case, known statuses only', () => {
    expect(cleanSounds([{ sound: ' SH ', status: 'secure' }, { sound: 'sh', status: 'new' }, { sound: 'th', status: 'great' }, { sound: 'ck', status: 'new' }])).toEqual([{ sound: 'sh', status: 'secure' }, { sound: 'ck', status: 'new' }]);
  });
  it('keeps a note that has only sounds', async () => {
    expect((await notes.list(OWNER)).find((n) => n.id === '33333333-3333-4333-8333-333333333332').sounds).toHaveLength(2);
  });
});

describe('OpenAI client', () => {
  it('is off without a key, sends store false, and reads the reply text', async () => {
    expect(createOpenAI({ apiKey: '' })).toBeNull();
    let sent;
    const ai = createOpenAI({ apiKey: 'test-key', model: 'm', fetchImpl: async (url, init) => { sent = { url, init }; return new Response(JSON.stringify({ output: [{ type: 'message', content: [{ type: 'output_text', text: ' Hello ' }] }] }), { status: 200 }); } });
    expect(await ai.write({ instructions: 'i', input: 'x' })).toBe('Hello');
    expect(JSON.parse(sent.init.body)).toMatchObject({ model: 'm', store: false, instructions: 'i', input: 'x' });
    expect(outputText({ output_text: 'direct' })).toBe('direct');
  });
  it('turns a failure into a plain message without the key', async () => {
    const ai = createOpenAI({ apiKey: 'test-key', fetchImpl: async () => new Response('{}', { status: 401 }) });
    await expect(ai.write({ instructions: 'i', input: 'x' })).rejects.toMatchObject({ status: 503 });
  });
});
