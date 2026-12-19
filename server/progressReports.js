import { mongoClient, withIndex } from './db.js';
import { DATABASE } from './library.js';
import { isLessonId } from '../shared/lessons.js';
import { scheduleInstant, isScheduleDate } from '../shared/scheduling.js';
import { cleanChoices, cleanSections, cleanSkills, levelLabel, progressLabel, PROGRESS, MAX_ITEMS, SOUND_TO_LEVEL } from '../shared/progressReports.js';

// Progress reports for a student's family. The tutor taps a few choices; the writing helper
// writes the short sections of a fixed form from those choices and the tutor's lesson notes.
// The tutor can change any line before downloading it. Each report belongs to one tutor.
const REPORTS = 'progressReports';
export const MAX_REPORTS = 300;
export const MAX_REPORT_DAYS = 366;
const STAND_IN = '[Student]';
const DAY = 86_400_000;

const fail = (status, message) => { throw Object.assign(new Error(message), { status }); };
const text = (value, max) => (typeof value === 'string' ? value.replace(/\r\n?/g, '\n').trim().slice(0, max) : '');
const escape = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export const firstName = (student) => text(student, 100).split(/\s+/)[0] || '';

// Swaps the student's name (whole, and each part of it) for a stand-in, so the writing helper never sees it.
export function hideName(value, student) {
  const parts = [text(student, 100), ...text(student, 100).split(/\s+/)].filter((part) => part.length > 1).sort((a, b) => b.length - a.length);
  return parts.reduce((out, part) => out.replace(new RegExp(`(?<![\\p{L}\\p{N}])${escape(part)}(?:'s|’s)?(?![\\p{L}\\p{N}])`, 'giu'), (match) => (/['’]s$/i.test(match) ? `${STAND_IN}'s` : STAND_IN)), value || '');
}
// Puts the student's first name back where the writing helper used the stand-in.
export const showName = (value, student) => value.replace(/\[\s*student\s*\]/gi, firstName(student) || 'your child');

// The latest level of each sound the tutor marked in lesson notes, as skills.
export function skillsFromNotes(notes) {
  const latest = new Map();
  for (const note of notes) for (const { sound, status } of note.sounds || []) if (SOUND_TO_LEVEL[status]) latest.set(sound, SOUND_TO_LEVEL[status]);
  return [...latest].map(([sound, level]) => ({ name: `“${sound}” sound`, level }));
}

const list = { type: 'array', items: { type: 'string' } };
export const REPORT_SCHEMA = {
  name: 'progress_report',
  schema: { type: 'object', additionalProperties: false, required: ['summary', 'strengths', 'workingOn', 'home'], properties: { summary: { type: 'string' }, strengths: list, workingOn: list, home: list } },
};
const dayLabel = (ms, timeZone) => new Date(ms).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone });

// What the writing helper is told. Holds no names, emails or other contact details.
export function reportPrompt({ student, from, to, timeZone = 'UTC', notes = [], attendance = {}, choices }) {
  const { progress, skills, strengths, focus, extra, useNotes } = choices;
  const lessons = useNotes ? notes.filter((note) => note.note).map((note) => `- ${dayLabel(note.endedAt, timeZone)}${note.lessonTitle ? ` (${note.lessonTitle})` : ''}: ${hideName(note.note, student)}`) : [];
  const games = [...new Set(notes.flatMap((note) => note.games || []))];
  const input = [
    `Report period: ${from} to ${to}.`,
    `Lessons taught: ${attendance.taught ?? notes.length}.${Number.isInteger(attendance.scheduled) ? ` Lessons on the calendar: ${attendance.scheduled}.` : ''}`,
    progress && `Overall progress, chosen by the tutor: ${progressLabel(progress)}.`,
    skills.length ? `Skills and levels:\n${skills.map((skill) => `- ${hideName(skill.name, student)}: ${levelLabel(skill.level)}`).join('\n')}` : null,
    strengths.length ? `Strengths the tutor picked: ${strengths.join(', ')}.` : null,
    focus.length ? `What to focus on next, as the tutor picked: ${focus.join(', ')}.` : null,
    games.length ? `Games used in lessons: ${games.join(', ')}.` : null,
    lessons.length ? `The tutor's lesson notes, oldest first:\n${lessons.join('\n')}` : null,
    extra && `More from the tutor: ${hideName(extra, student)}`,
  ].filter(Boolean).join('\n\n');
  const instructions = [
    'You write the text sections of a standard progress report that a reading and dyslexia tutor gives to a child\'s parents. The tutor reviews it before sharing.',
    `Refer to the child only as ${STAND_IN}, exactly like that. Never invent a name.`,
    'Write warmly and plainly, for parents rather than specialists. Use only what the tutor gave you: never invent scores, tests, lessons or events.',
    `summary: 2 to 4 sentences on how the period went, in line with the overall progress the tutor chose.`,
    `strengths: 2 to ${MAX_ITEMS} short items, each one sentence. Base them on the strengths picked and the notes.`,
    `workingOn: 2 to ${MAX_ITEMS} short items on what comes next. Base them on the focus picked and skills not yet secure.`,
    'home: 2 or 3 short, practical ideas the family can do at home in a few minutes.',
    'Plain text only, no markdown symbols or bullet characters.',
  ].join('\n');
  return { instructions, input, schema: REPORT_SCHEMA };
}

function cleanRange(input) {
  const from = input?.from, to = input?.to;
  if (!isScheduleDate(from) || !isScheduleDate(to) || from > to) fail(400, 'Choose the dates the report covers.');
  if ((Date.parse(to) - Date.parse(from)) / DAY >= MAX_REPORT_DAYS) fail(400, 'A report can cover up to a year.');
  let timeZone = 'UTC';
  try { if (typeof input.timeZone === 'string') { new Intl.DateTimeFormat('en-US', { timeZone: input.timeZone }); timeZone = input.timeZone; } } catch { /* keep UTC */ }
  const start = Date.parse(scheduleInstant(from, '00:00', timeZone, { allowGap: true }).instant);
  const end = Date.parse(scheduleInstant(to, '23:59', timeZone, { allowGap: true }).instant) + 59_999;
  return { from, to, timeZone, start, end };
}

const view = (doc) => ({ id: doc._id, student: doc.student, tutorName: doc.tutorName || '', from: doc.from, to: doc.to, progress: doc.progress, skills: doc.skills || [], attendance: doc.attendance || {}, sections: doc.sections, createdAt: +doc.createdAt, updatedAt: +doc.updatedAt });
const summary = (report) => ({ id: report.id, student: report.student, from: report.from, to: report.to, progress: report.progress, updatedAt: report.updatedAt });

export function createProgressReports({ collection, notes, scheduling = null, writer = null, ownerExists = async () => true, now = () => new Date() }) {
  const active = async (owner) => {
    if (!isLessonId(owner)) fail(401, 'Sign in first.');
    if (!await ownerExists(owner)) fail(403, 'This account is unavailable or being deleted.');
  };
  const reportId = (value) => { if (!isLessonId(value)) fail(404, 'No such report.'); return value; };
  const owned = async (owner, id) => {
    const doc = await collection.findOne({ _id: reportId(id), ownerId: owner });
    if (!doc) fail(404, 'No such report.');
    return doc;
  };
  const reports = async (owner) => (await collection.find({ ownerId: owner }).limit(MAX_REPORTS + 10).toArray()).sort((a, b) => b.updatedAt - a.updatedAt);

  // The calendar's lessons for this student, up to now, in chunks the calendar accepts.
  const calendar = async (owner, student, range) => {
    if (!scheduling) return [];
    const name = student.toLowerCase(), until = Math.min(range.end, +now()), found = [];
    for (let day = Date.parse(range.from); day <= Date.parse(range.to); day += 90 * DAY) {
      const chunkTo = new Date(Math.min(day + 89 * DAY, Date.parse(range.to))).toISOString().slice(0, 10);
      const { occurrences } = await scheduling.list(owner, { from: new Date(day).toISOString().slice(0, 10), to: chunkTo, timeZone: range.timeZone });
      found.push(...occurrences.filter((item) => (item.studentName || '').trim().toLowerCase() === name && Date.parse(item.startsAt) >= range.start && Date.parse(item.startsAt) <= until));
    }
    return found;
  };
  const students = async (owner, range) => {
    const names = new Map((await notes.students(owner)).map((name) => [name.toLowerCase(), name]));
    if (scheduling) {
      try {
        const { appointments } = await scheduling.list(owner, { from: range.from, to: range.from });
        for (const item of appointments) { const name = text(item.studentName, 100); if (name && !names.has(name.toLowerCase())) names.set(name.toLowerCase(), name); }
      } catch { /* the notes are enough */ }
    }
    return [...names.values()].sort((a, b) => a.localeCompare(b));
  };

  return {
    async list(owner) {
      await active(owner);
      const today = now().toISOString().slice(0, 10);
      return { reports: (await reports(owner)).map(view).map(summary), students: await students(owner, { from: today }), writing: Boolean(writer) };
    },
    // What the site already knows for a student and period: sound marks, attendance, notes count.
    async gather(owner, input) {
      await active(owner);
      const student = text(input?.student, 100);
      if (!student) fail(400, 'Choose the student this report is about.');
      const range = cleanRange(input);
      const found = await notes.forStudent(owner, student, range.start, range.end);
      let scheduled = null;
      if (scheduling) try { scheduled = (await calendar(owner, student, range)).length; } catch { scheduled = null; }
      return { student, range, notes: found, attendance: { taught: found.length, scheduled }, skills: skillsFromNotes(found) };
    },
    async draft(owner, input, { tutorName = '' } = {}) {
      if (!writer) { await active(owner); fail(503, 'The writing helper is not set up yet.'); }
      const { student, range, notes: found, attendance } = await this.gather(owner, input);
      const choices = cleanChoices(input);
      if (!choices.progress) fail(400, 'Choose the overall progress.');
      if ((await reports(owner)).length >= MAX_REPORTS) fail(409, 'You have reached the report limit. Delete an old report first.');
      const reply = await writer.write(reportPrompt({ student, ...range, notes: found, attendance, choices }));
      const named = Object.fromEntries(Object.entries(reply || {}).map(([key, value]) => [key, Array.isArray(value) ? value.map((item) => showName(String(item), student)) : showName(String(value ?? ''), student)]));
      const sections = cleanSections(named);
      if (!sections.summary) fail(503, 'The writing helper returned an empty report. Please try again.');
      const id = typeof input?.id === 'string' && isLessonId(input.id) ? input.id : crypto.randomUUID();
      const doc = { _id: id, ownerId: owner, student, tutorName: text(tutorName, 100), from: range.from, to: range.to, progress: choices.progress, skills: choices.skills, attendance, sections, createdAt: now(), updatedAt: now() };
      await collection.insertOne(doc);
      return view(doc);
    },
    async get(owner, id) { await active(owner); return view(await owned(owner, id)); },
    // The tutor's edits to any part of the form.
    async save(owner, id, input) {
      await active(owner);
      const doc = await owned(owner, id);
      const fields = { updatedAt: now() };
      if (input?.sections) fields.sections = cleanSections(input.sections);
      if (input?.skills) fields.skills = cleanSkills(input.skills);
      if (PROGRESS.some((item) => item.id === input?.progress)) fields.progress = input.progress;
      if (typeof input?.tutorName === 'string') fields.tutorName = text(input.tutorName, 100);
      await collection.updateOne({ _id: doc._id, ownerId: owner }, { $set: fields });
      return view({ ...doc, ...fields });
    },
    async remove(owner, id) {
      await active(owner);
      await collection.deleteOne({ _id: reportId(id), ownerId: owner });
    },
    deleteOwner(owner) { return collection.deleteMany({ ownerId: owner }); },
  };
}

export function connectProgressReports({ uri = process.env.MONGODB_URI, notes, scheduling, writer, ownerExists } = {}) {
  if (!uri || !notes) return null;
  return createProgressReports({ collection: withIndex(mongoClient(uri).db(DATABASE).collection(REPORTS), { ownerId: 1 }, REPORTS), notes, scheduling, writer, ownerExists });
}
