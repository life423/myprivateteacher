import assert from 'node:assert/strict';
import http from 'node:http';
import express from 'express';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join, resolve } from 'node:path';
import { createServer as createViteServer } from 'vite';
import { chromium } from '@playwright/test';
import { createInvoiceRepository } from '../server/invoices/invoices.js';
import { invoiceRoutes } from '../server/invoices/invoiceRoutes.js';
import { createInvoiceHelper } from '../server/invoices/invoiceHelper.js';
import { createAiGuard } from '../server/ai/aiGuard.js';
import { createSchedulingRepository } from '../server/scheduling/scheduling.js';
import { memoryLessonCollection } from '../server/lessons/lessonFixtures.js';

// Invoices fill themselves in, and download as PDF and Word. Synthetic accounts, in-memory
// records and a stand-in for the AI: no OpenAI, Stripe or real families. Runs headless.
const root = fileURLToPath(new URL('../', import.meta.url));
const output = resolve(process.argv[2] || join(root, '.invoice-helper-check'));
mkdirSync(output, { recursive: true });
const NOW = new Date('2026-11-24T18:00:00Z');
const owner = 'helper-owner', plain = 'helper-plain';
const sent = [];
const writer = { async write(request) { sent.push(request); return { lines: [{ description: 'Workbook', quantity: 1, unitPrice: 15 }], dueInDays: 14, note: 'Thank you for learning with me.' }; } };
const scheduling = createSchedulingRepository({ collection: memoryLessonCollection(), now: () => NOW });
const invoices = createInvoiceRepository({ collection: memoryLessonCollection(), scheduling, now: () => NOW });
const helper = createInvoiceHelper({ invoices, scheduling, writer, now: () => NOW });
const guard = createAiGuard({ env: { AI_ALLOWED_TUTOR_IDS: owner }, log: () => {} });
const tutorFor = id => ({ id, name: 'Fixture Teacher', email: 'teacher@example.test', roles: ['owner'], access: { ok: true, kind: 'owner' } });
const currentTutor = async req => [owner, plain].includes(req.get('x-fixture-owner')) ? tutorFor(req.get('x-fixture-owner')) : null;
const results = [];
let server, vite, browser, origin;

try {
  for (const id of [owner, plain]) {
    await invoices.create(id, { id: `old-${id}`, senderName: 'Ms Tutor', senderDetails: 'tutor@example.test', recipientName: 'Pat Parent', recipientEmail: 'pat@example.test', recipientAddress: '1 Road', studentName: 'Maya Student', currency: 'USD', issueDate: '2026-10-27', dueDate: '2026-11-03', lines: [{ description: 'Tutoring lesson', quantity: 4, unitCents: 6000 }] });
  }
  await scheduling.create(owner, { id: 'weekly', studentName: 'Maya Student', localDate: '2026-10-28', localTime: '15:00', timeZone: 'America/Chicago', durationMinutes: 60, repeat: 'weekly', lessonId: null });

  const app = express();
  app.get('/api/me', async (req, res) => res.json({ tutor: await currentTutor(req), signIn: { google: null }, lesson: { ok: true } }));
  app.use('/api/invoices', invoiceRoutes({ invoices, helper, guard, currentTutor, sameSite: req => !req.get('origin') || req.get('origin') === origin }));
  vite = await createViteServer({ root, server: { middlewareMode: true, hmr: false }, appType: 'custom' });
  app.get(/^\/invoices(?:\/[^/]+)?$/, async (req, res) => res.type('html').send(await vite.transformIndexHtml(req.originalUrl, `<!DOCTYPE html><html><head><meta name="viewport" content="width=device-width, initial-scale=1.0"></head><body><div id="root"></div><script type="module">import React from 'react';import{createRoot}from'react-dom/client';import App from '/src/App.jsx';import '/src/index.css';createRoot(document.getElementById('root')).render(React.createElement(App));</script></body></html>`)));
  app.use(vite.middlewares);
  server = http.createServer(app); await new Promise(done => server.listen(0, '127.0.0.1', done)); origin = `http://127.0.0.1:${server.address().port}`;
  browser = await chromium.launch({ channel: 'chrome', headless: true });

  for (const viewport of [{ name: 'desktop', width: 1280, height: 900 }, { name: 'phone', width: 393, height: 852 }]) {
    // Each run starts from the same history: the old invoice only.
    for (const item of await invoices.list(owner)) if (item.id !== `old-${owner}`) await invoices.remove(owner, item.id, item.revision);
    const context = await browser.newContext({ viewport, isMobile: viewport.name === 'phone', hasTouch: viewport.name === 'phone', timezoneId: 'America/Chicago', acceptDownloads: true, extraHTTPHeaders: { 'x-fixture-owner': owner } });
    const page = await context.newPage(); page.setDefaultTimeout(15000);
    const errors = []; page.on('pageerror', error => errors.push(error.message));
    await page.clock.install({ time: NOW });
    await page.goto(`${origin}/invoices/new`);
    const billTo = page.getByLabel('Bill to', { exact: true });
    await billTo.waitFor();
    // A new invoice starts from the tutor's last one.
    await page.waitForFunction(() => document.querySelector('input[autocomplete="organization"]')?.value === 'Ms Tutor');
    assert.equal(await page.getByLabel('Price (USD)', { exact: true }).inputValue(), '60.00');
    assert.equal(await page.getByLabel('Due date', { exact: true }).inputValue(), '2026-12-01');
    assert.equal(await page.getByText('Unsaved changes').count(), 0, 'filling in a new invoice is not an unsaved change');
    // A known student fills in the family, and the calendar offers its lessons.
    await page.getByLabel('Student (optional)', { exact: true }).fill('Maya Student');
    await billTo.focus();
    await page.getByText(/Filled in from the last invoice for Maya Student/).waitFor();
    assert.equal(await billTo.inputValue(), 'Pat Parent');
    await page.getByText(/4 lessons with Maya Student on your calendar/).waitFor();
    await page.getByRole('button', { name: 'Add them' }).click();
    assert.equal(await page.getByLabel(/^Item \d+$/).count(), 4);
    await page.waitForTimeout(300);
    assert.equal(await page.getByRole('button', { name: 'Add them' }).count(), 0, 'added lessons are not offered again');
    assert.equal(await page.getByLabel('Item 1', { exact: true }).inputValue(), 'Tutoring lesson · Oct 28 · 60 minutes');
    // The AI reads a sentence into items; the app keeps the money math.
    const box = page.getByLabel(/What are you billing for/);
    await box.fill('Maya also bought a $15 workbook, due in 2 weeks'); await box.press('Enter');
    await page.getByText(/Filled in 1 item below/).waitFor();
    assert.equal(await page.getByLabel(/^Item \d+$/).count(), 5);
    assert.equal(await page.getByLabel('Item 5', { exact: true }).inputValue(), 'Workbook');
    assert.equal(await page.getByLabel('Due date', { exact: true }).inputValue(), '2026-12-08');
    assert.match(await page.getByText(/^Total /).textContent(), /\$255\.00/);
    assert.doesNotMatch(sent.at(-1).input, /Maya|Pat/, 'names never reach the AI');
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await page.screenshot({ path: join(output, `filled-${viewport.name}.png`), fullPage: true });
    await page.getByRole('button', { name: 'Save draft', exact: true }).click(); await page.waitForURL(/\/invoices\/(?!new)[^/?]+$/);
    // Downloads.
    for (const [kind, label, magic] of [['pdf', 'Download PDF', '%PDF'], ['docx', 'Download Word', 'PK']]) {
      const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: label }).click()]);
      const file = join(output, `${viewport.name}-${download.suggestedFilename()}`); await download.saveAs(file);
      const bytes = readFileSync(file);
      assert.equal(bytes.subarray(0, magic.length).toString('latin1'), magic);
      assert.match(download.suggestedFilename(), new RegExp(`^Draft invoice - Pat Parent\\.${kind}$`));
      results.push({ viewport: viewport.name, kind, bytes: bytes.length });
    }
    assert.deepEqual(errors, []);
    await context.close();
  }

  // A tutor who is not on the allow-list gets the items box too (reports and invoice items are open
  // to every tutor). A brand-new invoice downloads straight away (saved as a draft first), and any
  // invoice downloads from the list.
  const context = await browser.newContext({ timezoneId: 'America/Chicago', acceptDownloads: true, extraHTTPHeaders: { 'x-fixture-owner': plain } });
  const page = await context.newPage(); await page.clock.install({ time: NOW });
  await page.goto(`${origin}/invoices/new`);
  await page.waitForFunction(() => document.querySelector('input[autocomplete="organization"]')?.value === 'Ms Tutor');
  assert.equal(await page.getByLabel(/What are you billing for/).count(), 1);
  await page.getByLabel('Bill to', { exact: true }).fill('Brand New Family');
  const [fresh] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Download PDF' }).click()]);
  assert.equal(fresh.suggestedFilename(), 'Draft invoice - Brand New Family.pdf');
  await page.waitForURL(/\/invoices\/(?!new)[^/?]+$/);
  assert.equal((await invoices.list(plain)).filter(item => item.recipientName === 'Brand New Family').length, 1);
  await page.goto(`${origin}/invoices`);
  const [fromList] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Download Word file of the invoice for Pat Parent' }).click()]);
  assert.equal(fromList.suggestedFilename(), 'Draft invoice - Pat Parent.docx');
  await page.screenshot({ path: join(output, 'list.png'), fullPage: true });
  // Delete asks first (Cancel has the focus), then offers Undo.
  const rows = () => page.getByRole('listitem').filter({ hasText: 'Brand New Family' });
  await page.getByRole('button', { name: /^More for .* Brand New Family$/ }).click();
  await page.getByRole('menuitem', { name: 'Delete invoice…' }).click();
  const dialog = page.getByRole('alertdialog');
  await dialog.waitFor();
  assert.equal(await page.evaluate(() => document.activeElement?.textContent), 'Cancel');
  await page.screenshot({ path: join(output, 'delete-confirm.png') });
  await page.keyboard.press('Enter');
  assert.equal(await dialog.count(), 0); assert.equal(await rows().count(), 1, 'Enter on Cancel keeps the invoice');
  await page.getByRole('button', { name: /^More for .* Brand New Family$/ }).click();
  await page.getByRole('menuitem', { name: 'Delete invoice…' }).click();
  await dialog.getByRole('button', { name: 'Delete invoice' }).click();
  await page.getByText(/^Deleted .*Brand New Family\.$/).waitFor();
  assert.equal(await rows().count(), 0);
  await page.getByRole('button', { name: 'Undo' }).click();
  await rows().first().waitFor();
  assert.equal((await invoices.list(plain)).filter(item => item.recipientName === 'Brand New Family').length, 1);
  // From the invoice page too.
  await rows().first().getByRole('link').click();
  await page.getByRole('button', { name: 'Delete draft' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Delete invoice' }).click();
  await page.waitForURL(/\/invoices$/);
  await page.getByText(/^Deleted .*Brand New Family\.$/).waitFor();
  assert.equal((await invoices.list(plain)).filter(item => item.recipientName === 'Brand New Family').length, 0);
  await page.setViewportSize({ width: 393, height: 852 });
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await page.screenshot({ path: join(output, 'list-phone.png'), fullPage: true });
  await context.close();
  results.push({ notAllowListed: 'items box shown; new invoice and list downloads work' });
  console.log(JSON.stringify({ passed: true, results, aiRequests: sent.length }, null, 2));
} finally {
  await browser?.close(); await vite?.close();
  if (server) { server.closeIdleConnections(); await new Promise(done => server.close(done)); }
  writeFileSync(join(output, 'report.json'), JSON.stringify(results, null, 2));
}
