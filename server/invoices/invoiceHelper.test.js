import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import express from 'express';
import http from 'node:http';
import { createInvoiceRepository } from './invoices.js';
import { createInvoiceHelper, cleanFill, usualRate } from './invoiceHelper.js';
import { invoiceRoutes } from './invoiceRoutes.js';
import { createAiGuard } from '../ai/aiGuard.js';
import { memoryLessonCollection } from '../lessons/lessonFixtures.js';
import { createSchedulingRepository } from '../scheduling/scheduling.js';

const NOW = new Date('2026-11-30T18:00:00Z');
const invoice = (id, fields = {}) => ({ id, senderName: 'Ms Tutor', senderDetails: 'tutor@example.test', recipientName: 'Pat Parent', recipientEmail: 'pat@example.test', recipientAddress: '1 Road', studentName: 'Maya Student', currency: 'USD', issueDate: '2026-11-01', dueDate: '2026-11-08', lines: [{ description: 'Tutoring lesson', quantity: 4, unitCents: 6000 }, { description: 'Workbook', quantity: 1, unitCents: 1500 }], ...fields });

let invoices, scheduling, sent;
const writer = { async write(request) { sent.push(request); return { lines: [{ description: 'Tutoring lesson (60 minutes)', quantity: 4, unitPrice: null }, { description: 'Workbook', quantity: 1, unitPrice: 15 }], dueInDays: 14, note: 'Thank you for learning with me.' }; } };
beforeEach(async () => {
  sent = [];
  scheduling = createSchedulingRepository({ collection: memoryLessonCollection(), now: () => NOW });
  await scheduling.create('owner-a', { id: 'weekly', studentName: 'Maya Student', localDate: '2026-11-03', localTime: '15:00', timeZone: 'America/Chicago', durationMinutes: 60, repeat: 'weekly', lessonId: null });
  invoices = createInvoiceRepository({ collection: memoryLessonCollection(), scheduling, now: () => NOW });
});

describe('invoice helper', () => {
  it('picks the usual lesson rate', () => {
    expect(usualRate(invoice('x').lines)).toBe(6000);
    expect(usualRate([{ description: 'Workbook', quantity: 1, unitCents: 1500 }])).toBe(1500);
    expect(usualRate([])).toBe(null);
  });
  it('fills in a known family from their last invoice and offers unbilled calendar lessons', async () => {
    await invoices.create('owner-a', invoice('old'));
    const helper = createInvoiceHelper({ invoices, scheduling, now: () => NOW });
    const result = await helper.prefill('owner-a', { name: 'maya student', timeZone: 'America/Chicago' });
    expect(result.found).toBe(true);
    expect(result.family).toMatchObject({ recipientName: 'Pat Parent', recipientEmail: 'pat@example.test', studentName: 'Maya Student' });
    expect(result.rateCents).toBe(6000);
    expect(result.dueDays).toBe(7);
    expect(result.lessons.map(lesson => lesson.date)).toEqual(['2026-11-03', '2026-11-10', '2026-11-17', '2026-11-24']);
    // The same family by the parent's name.
    expect((await helper.prefill('owner-a', { name: 'Pat Parent' })).family.studentName).toBe('Maya Student');
  });
  it('works with no calendar and no history', async () => {
    const helper = createInvoiceHelper({ invoices, now: () => NOW });
    const result = await helper.prefill('owner-a', { name: 'New Family' });
    expect(result).toMatchObject({ found: false, family: null, sender: null, rateCents: null, lessons: [] });
    expect(await helper.people('owner-a')).toEqual({ students: [], recipients: [], defaults: null });
  });
  it('lists known names and the tutor defaults for a new invoice', async () => {
    await invoices.create('owner-a', invoice('old'));
    const helper = createInvoiceHelper({ invoices, scheduling, now: () => NOW });
    expect(await helper.people('owner-a')).toEqual({ students: ['Maya Student'], recipients: ['Pat Parent'], defaults: { senderName: 'Ms Tutor', senderDetails: 'tutor@example.test', currency: 'USD', rateCents: 6000, dueDays: 7 } });
  });
  it('keeps names out of what the AI sees and does the money itself', async () => {
    const helper = createInvoiceHelper({ invoices, writer, now: () => NOW });
    const result = await helper.fill('owner-a', { text: 'Maya Student had 4 lessons in November, Maya also bought a $15 workbook, due in 2 weeks', names: ['Maya Student', 'Pat Parent'], currency: 'USD', rateCents: 6000, issueDate: '2026-11-30' });
    expect(sent[0].input).not.toMatch(/Maya|Pat/);
    expect(sent[0].input).toContain('usualLessonPrice');
    expect(result).toEqual({ lines: [{ description: 'Tutoring lesson (60 minutes)', quantity: 4, unitCents: 6000 }, { description: 'Workbook', quantity: 1, unitCents: 1500 }], dueDate: '2026-12-14', note: 'Thank you for learning with me.' });
  });
  it('clamps what comes back to invoice limits', () => {
    const result = cleanFill({ lines: [{ description: ' x '.repeat(200), quantity: 5000, unitPrice: -3 }, { description: '', quantity: 1, unitPrice: 1 }], dueInDays: 900, note: '' }, { issueDate: '2026-11-30' });
    expect(result.lines).toHaveLength(1);
    expect(result.lines[0].quantity).toBe(1000);
    expect(result.lines[0].unitCents).toBe(null);
    expect(result.lines[0].description.length).toBeLessThanOrEqual(240);
    expect(result.dueDate).toBe(null);
    expect(() => cleanFill({ lines: [] }, {})).toThrow(/could not find anything/);
  });
});

describe('invoice helper HTTP boundary', () => {
  let server, base;
  const start = async ({ allowed, enabled = 'true' }) => {
    const helper = createInvoiceHelper({ invoices, scheduling, writer, now: () => NOW });
    const guard = createAiGuard({ env: { AI_ALLOWED_TUTOR_IDS: allowed, AI_ENABLED: enabled }, log: () => {} });
    const app = express();
    app.use('/api/invoices', invoiceRoutes({ invoices, helper, guard, currentTutor: async req => req.get('x-test-owner') ? { id: req.get('x-test-owner') } : null, sameSite: req => !req.get('origin') || req.get('origin') === base }));
    server = http.createServer(app); await new Promise(resolve => server.listen(0, '127.0.0.1', resolve)); base = `http://127.0.0.1:${server.address().port}`;
  };
  const call = async (path, { method = 'GET', body, owner = 'owner-a', origin } = {}) => {
    const response = await fetch(`${base}/api/invoices${path}`, { method, headers: { ...(owner ? { 'x-test-owner': owner } : {}), ...(origin ? { origin } : {}), ...(body ? { 'Content-Type': 'application/json' } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}) });
    return { status: response.status, data: await response.json().catch(() => null) };
  };
  afterEach(async () => { server.closeIdleConnections(); await new Promise(resolve => server.close(resolve)); });

  it('lets every signed-in tutor fill in items, only from this site', async () => {
    await start({ allowed: 'owner-a' });
    expect((await call('/helper/people')).data.writing).toBe(true);
    expect((await call('/helper/people', { owner: 'owner-b' })).data.writing).toBe(true);
    expect((await call('/helper/fill', { method: 'POST', body: { text: '4 lessons' } })).status).toBe(200);
    expect((await call('/helper/fill', { method: 'POST', owner: 'owner-b', body: { text: '4 lessons' } })).status).toBe(200);
    expect((await call('/helper/fill', { method: 'POST', origin: 'https://unrelated.example', body: { text: '4 lessons' } })).status).toBe(403);
    expect((await call('/helper/fill', { method: 'POST', owner: null, body: { text: '4 lessons' } })).status).toBe(401);
    expect(sent).toHaveLength(2);
  });
  it('fails closed when AI is switched off, but plain filling-in still works', async () => {
    await start({ allowed: 'owner-a', enabled: 'false' });
    expect((await call('/helper/fill', { method: 'POST', body: { text: '4 lessons' } })).status).toBe(403);
    expect((await call('/helper/prefill', { method: 'POST', body: { name: 'Anyone' } })).status).toBe(200);
    expect(sent).toHaveLength(0);
  });
  it('keeps one tutor out of another tutor\'s families', async () => {
    await start({ allowed: 'owner-a' });
    await invoices.create('owner-a', invoice('old'));
    const other = await call('/helper/prefill', { method: 'POST', owner: 'owner-b', body: { name: 'Maya Student' } });
    expect(other.data.family).toBe(null);
    expect((await call('/helper/people', { owner: 'owner-b' })).data.students).toEqual([]);
  });
});
