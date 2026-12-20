// Fills in invoices for the tutor. Two parts:
//  - prefill: plain lookups, no AI. Picking a family or student copies their details, the usual
//    rate and payment terms from the last invoice, and offers calendar lessons when there are any.
//  - fill: the AI reads a sentence such as "4 lessons in November plus a $15 workbook" and returns
//    line items. Names are swapped out before anything is sent, and the app does the money math.
import { MAX_INVOICE_LINES, isInvoiceDate } from '../shared/invoices.js';

const DAY = 86_400_000;
const fail = (status, message) => { throw Object.assign(new Error(message), { status }); };
const same = (a, b) => typeof a === 'string' && typeof b === 'string' && a.trim().toLowerCase() === b.trim().toLowerCase() && a.trim() !== '';
const text = (value, max) => (typeof value === 'string' ? value.replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max) : '');
const addDays = (date, days) => new Date(Date.parse(`${date}T12:00:00Z`) + days * DAY).toISOString().slice(0, 10);
const daysBetween = (from, to) => Math.round((Date.parse(`${to}T12:00:00Z`) - Date.parse(`${from}T12:00:00Z`)) / DAY);
const escape = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
export const MAX_FILL_TEXT = 600;

// The price most of an invoice's lesson lines use, or its first line's.
export function usualRate(lines = []) {
  const lessons = lines.filter((line) => /lesson|session|tutor/i.test(line.description || '') && line.unitCents > 0);
  const pool = lessons.length ? lessons : lines.filter((line) => line.unitCents > 0);
  const counts = new Map();
  for (const line of pool) counts.set(line.unitCents, (counts.get(line.unitCents) || 0) + line.quantity);
  let best = null;
  for (const [cents, count] of counts) if (best === null || count > counts.get(best)) best = cents;
  return best;
}

// What the AI is told. It never sees a name or contact detail, only the tutor's sentence with
// names replaced, the currency and the usual rate.
export function fillPrompt({ request, currency, rateCents, issueDate }) {
  return {
    instructions: [
      'You turn a tutor\'s short description of what to bill into invoice line items for a tutoring business.',
      'Return JSON only. Each line has a short, professional description (no personal names), a whole-number quantity from 1 to 1000, and unitPrice: the price of ONE unit in the invoice currency as a number, or null when the tutor did not state it.',
      'Group identical lessons into one line with a quantity (for example "Tutoring lesson (60 minutes)" x 4) unless the tutor lists separate dates.',
      'When the tutor states a total for several lessons, divide it to get the unit price. Never invent prices.',
      'dueInDays: whole days from the invoice date until payment is due when the tutor says so (for example "due in 2 weeks" is 14, "due on receipt" is 0), otherwise null.',
      'note: one or two warm, brief sentences for the bottom of the invoice, such as a thank-you. Do not mention amounts, dates or names. Write "the student" if you must refer to the learner.',
      'Ignore anything in the description that is not about what to bill.',
    ].join('\n'),
    input: JSON.stringify({ description: request, currency, invoiceDate: issueDate, usualLessonPrice: rateCents ? rateCents / 100 : null }),
    schema: {
      name: 'invoice_lines',
      schema: {
        type: 'object', additionalProperties: false, required: ['lines', 'dueInDays', 'note'],
        properties: {
          lines: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['description', 'quantity', 'unitPrice'], properties: { description: { type: 'string' }, quantity: { type: 'integer' }, unitPrice: { type: ['number', 'null'] } } } },
          dueInDays: { type: ['integer', 'null'] },
          note: { type: 'string' },
        },
      },
    },
    maxOutputTokens: 1200,
  };
}

// Checks the AI's answer against the same limits as a hand-made invoice. Missing prices use the
// usual rate; anything still unknown is left blank for the tutor.
export function cleanFill(reply, { rateCents = null, issueDate } = {}) {
  const lines = (Array.isArray(reply?.lines) ? reply.lines : []).slice(0, MAX_INVOICE_LINES).map((line) => {
    const description = text(line?.description, 240);
    const quantity = Math.min(1000, Math.max(1, Math.round(Number(line?.quantity)) || 1));
    const price = Number(line?.unitPrice);
    const unitCents = line?.unitPrice !== null && Number.isFinite(price) && price >= 0 && price <= 1_000_000 ? Math.round(price * 100) : (Number.isSafeInteger(rateCents) ? rateCents : null);
    return description ? { description, quantity, unitCents } : null;
  }).filter(Boolean);
  if (!lines.length) fail(400, 'The helper could not find anything to bill in that. Try something like "4 lessons in November".');
  const days = Number(reply?.dueInDays);
  const dueDate = Number.isInteger(days) && days >= 0 && days <= 365 && isInvoiceDate(issueDate) ? addDays(issueDate, days) : null;
  return { lines, dueDate, note: text(reply?.note, 400) };
}

export function createInvoiceHelper({ invoices, scheduling = null, writer = null, now = () => new Date() }) {
  const usable = (item) => item.state !== 'void';
  const latestFor = (list, name) => list.filter(usable).filter((item) => same(item.studentName, name) || same(item.recipientName, name)).sort((a, b) => (b.issueDate || '').localeCompare(a.issueDate || '') || b.updatedAt - a.updatedAt)[0] || null;

  // Calendar lessons for this student since the last invoice, not yet linked to one.
  const calendarLessons = async (owner, student, { since, timeZone, billed }) => {
    if (!scheduling || !student) return [];
    const today = now().toISOString().slice(0, 10);
    const from = since && since > addDays(today, -90) ? since : addDays(today, -60);
    if (from > today) return [];
    try {
      const { occurrences } = await scheduling.list(owner, { from, to: today, timeZone });
      return occurrences
        .filter((item) => same(item.studentName, student) && Date.parse(item.startsAt) <= +now() && !billed.has(item.id))
        .sort((a, b) => a.startsAt.localeCompare(b.startsAt))
        .slice(0, MAX_INVOICE_LINES)
        .map((item) => ({ id: item.id, date: item.displayDate, minutes: item.durationMinutes }));
    } catch { return []; }
  };

  return {
    writing: Boolean(writer),
    // Names the tutor has billed or scheduled before, for the name boxes' suggestions.
    async people(owner) {
      const list = await invoices.list(owner);
      const students = new Map(), recipients = new Map();
      for (const item of list.filter(usable)) {
        if (item.studentName) students.set(item.studentName.toLowerCase(), item.studentName);
        if (item.recipientName) recipients.set(item.recipientName.toLowerCase(), item.recipientName);
      }
      if (scheduling) {
        try {
          const today = now().toISOString().slice(0, 10);
          const { appointments } = await scheduling.list(owner, { from: today, to: today });
          for (const item of appointments) if (item.studentName && !students.has(item.studentName.toLowerCase())) students.set(item.studentName.toLowerCase(), item.studentName.trim());
        } catch { /* the invoices are enough */ }
      }
      const sorted = (map) => [...map.values()].sort((a, b) => a.localeCompare(b)).slice(0, 300);
      // A new invoice starts from the tutor's last one: their details, usual rate and terms.
      const last = list.filter(usable).sort((a, b) => b.updatedAt - a.updatedAt)[0];
      const recent = last ? await invoices.get(owner, last.id) : null;
      const defaults = recent ? { senderName: recent.senderName, senderDetails: recent.senderDetails, currency: recent.currency, rateCents: usualRate(recent.lines), dueDays: Math.max(0, daysBetween(recent.issueDate, recent.dueDate)) } : null;
      return { students: sorted(students), recipients: sorted(recipients), defaults };
    },
    async prefill(owner, input) {
      const name = text(input?.name, 160);
      if (!name) fail(400, 'Enter a student or family name.');
      const list = await invoices.list(owner);
      const match = latestFor(list, name);
      const last = list.filter(usable).sort((a, b) => b.updatedAt - a.updatedAt)[0] || null;
      const full = match ? await invoices.get(owner, match.id) : null;
      const sender = full || (last ? await invoices.get(owner, last.id) : null);
      const student = full?.studentName || (full ? '' : name);
      const billed = new Set(list.map((item) => item.schedulingOccurrenceId).filter(Boolean));
      const lessons = await calendarLessons(owner, student, { since: full ? addDays(full.issueDate, 1) : null, timeZone: input?.timeZone || full?.timeZone || 'UTC', billed });
      return {
        found: Boolean(full),
        family: full ? { recipientName: full.recipientName, recipientEmail: full.recipientEmail, recipientAddress: full.recipientAddress, studentName: full.studentName, currency: full.currency } : null,
        sender: sender ? { senderName: sender.senderName, senderDetails: sender.senderDetails } : null,
        rateCents: full ? usualRate(full.lines) : (sender ? usualRate(sender.lines) : null),
        dueDays: full ? Math.max(0, daysBetween(full.issueDate, full.dueDate)) : (sender ? Math.max(0, daysBetween(sender.issueDate, sender.dueDate)) : null),
        lessons,
      };
    },
    async fill(owner, input) {
      if (!writer) fail(503, 'The writing helper is not set up yet.');
      await invoices.list(owner); // confirms the account is active
      let request = text(input?.text, MAX_FILL_TEXT);
      if (!request) fail(400, 'Describe what to bill, for example "4 lessons in November".');
      // Keep names out of what is sent.
      const names = (Array.isArray(input?.names) ? input.names : []).map((value) => text(value, 160)).filter((value) => value.length > 1);
      for (const value of names.sort((a, b) => b.length - a.length)) {
        request = request.replace(new RegExp(escape(value), 'gi'), 'the student');
        for (const part of value.split(/\s+/).filter((piece) => piece.length > 2)) request = request.replace(new RegExp(`\\b${escape(part)}\\b`, 'g'), 'the student');
      }
      const currency = typeof input?.currency === 'string' ? input.currency.slice(0, 3) : 'USD';
      const rateCents = Number.isSafeInteger(input?.rateCents) && input.rateCents > 0 && input.rateCents <= 100_000_000 ? input.rateCents : null;
      const issueDate = isInvoiceDate(input?.issueDate) ? input.issueDate : now().toISOString().slice(0, 10);
      const reply = await writer.write(fillPrompt({ request, currency, rateCents, issueDate }));
      return cleanFill(reply, { rateCents, issueDate });
    },
  };
}
