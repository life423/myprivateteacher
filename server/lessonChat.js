import express from 'express';
import { isLessonId } from '../shared/lessons.js';
import { hideName, showName } from './progressReports.js';

// The tutor's lesson helper: a short chat that knows the lesson on screen and this student's
// recent notes. Nothing is stored. The student's name never leaves this server.
export const MAX_MESSAGES = 12;
export const MAX_MESSAGE = 1500;
const LIMIT = 40, WINDOW_MS = 10 * 60_000;
const SOUND_WORDS = { new: 'new', working: 'working on', secure: 'secure' };

const fail = (status, message) => { throw Object.assign(new Error(message), { status }); };
const text = (value, max) => (typeof value === 'string' ? value.replace(/\r\n?/g, '\n').trim().slice(0, max) : '');
const list = (value, max, size) => (Array.isArray(value) ? value.map((item) => text(item, size)).filter(Boolean).slice(0, max) : []);

export function cleanLessonContext(input = {}) {
  const steps = Array.isArray(input.steps) ? input.steps.slice(0, 30).map((step) => ({ title: text(step?.title, 120), directions: text(step?.directions, 600), targets: text(step?.targets, 600) })) : [];
  const step = Number.isInteger(input.step) && input.step >= 0 && input.step < steps.length ? input.step : null;
  return {
    lessonTitle: text(input.lessonTitle, 120), steps, step,
    letters: text(input.letters, 300), boxes: Number.isInteger(input.boxes) && input.boxes > 0 && input.boxes <= 6 ? input.boxes : 0,
    pictures: list(input.pictures, 20, 80), game: text(input.game, 60), score: text(input.score, 80),
  };
}

export function cleanMessages(value) {
  if (!Array.isArray(value)) fail(400, 'The chat could not be read.');
  const messages = value.slice(-MAX_MESSAGES).map((item) => ({ role: item?.role === 'assistant' ? 'assistant' : 'user', text: text(item?.text, MAX_MESSAGE) })).filter((item) => item.text);
  if (!messages.length || messages.at(-1).role !== 'user') fail(400, 'Type a question first.');
  return messages;
}

// What the helper is told about the lesson, with the student's name swapped out.
export function lessonBrief({ student, context, notes = [] }) {
  const hide = (value) => hideName(value, student);
  const latest = new Map();
  for (const note of notes) for (const { sound, status } of note.sounds || []) latest.set(sound, status);
  const lines = [
    context.lessonTitle ? `Lesson plan: ${hide(context.lessonTitle)}${context.step !== null ? ` (on step ${context.step + 1} of ${context.steps.length})` : ''}.` : 'No lesson plan is open.',
    ...context.steps.map((step, index) => `${index === context.step ? '> ' : '- '}Step ${index + 1}: ${hide(step.title) || 'Untitled'}${step.directions ? `. Directions: ${hide(step.directions)}` : ''}${step.targets ? `. Targets: ${hide(step.targets)}` : ''}`),
    context.letters ? `Letter tiles on the board: ${hide(context.letters)}${context.boxes ? `, with ${context.boxes} sound boxes` : ''}.` : null,
    context.pictures.length ? `Pictures and worksheets on the board: ${context.pictures.map(hide).join(', ')}.` : null,
    context.game ? `Game being played: ${context.game}${context.score ? ` (${hide(context.score)})` : ''}.` : null,
    latest.size ? `Sounds the tutor has marked for ${'[Student]'}: ${[...latest].map(([sound, status]) => `${sound} ${SOUND_WORDS[status] || status}`).join(', ')}.` : null,
    notes.length ? `Recent lesson notes, oldest first:\n${notes.filter((note) => note.note).map((note) => `- ${new Date(note.endedAt).toISOString().slice(0, 10)}${note.lessonTitle ? ` (${hide(note.lessonTitle)})` : ''}: ${hide(note.note)}`).join('\n')}` : null,
  ].filter(Boolean);
  return [
    'You are a helper for a reading and dyslexia tutor, used privately during a live one-to-one lesson. The child never sees your answers.',
    'Answer briefly and practically: the tutor is mid-lesson. Prefer short lists of words, quick activity ideas, or a one-line next step. Use structured literacy and Orton-Gillingham style practice where it fits.',
    'Word lists must be decodable for the sounds in question and suitable for children. Say so if you are unsure.',
    'Refer to the child only as [Student]. Never guess or invent a name, and never claim to know things not in the lesson details or notes below.',
    'Plain text only: no markdown headings or bold. Short lines and simple dashes for lists are fine.',
    '',
    'Lesson details:',
    ...lines,
  ].join('\n');
}

export function createLessonChat({ notes = null, writer = null, now = () => Date.now() }) {
  const uses = new Map();
  const allow = (owner) => {
    const recent = (uses.get(owner) || []).filter((time) => now() - time < WINDOW_MS);
    if (recent.length >= LIMIT) fail(429, 'The helper needs a short break. Try again in a few minutes.');
    recent.push(now()); uses.set(owner, recent);
  };
  return {
    available: Boolean(writer),
    async ask(owner, input) {
      if (!isLessonId(owner)) fail(401, 'Sign in first.');
      if (!writer) fail(503, 'The lesson helper is not set up yet.');
      const messages = cleanMessages(input?.messages);
      const student = text(input?.student, 100);
      const context = cleanLessonContext(input?.context);
      allow(owner);
      let recent = [];
      if (student && notes) {
        try { recent = (await notes.forStudent(owner, student, 0, now())).slice(-5); } catch { recent = []; }
      }
      const reply = await writer.write({
        instructions: lessonBrief({ student, context, notes: recent }),
        input: messages.map((message) => ({ role: message.role, content: hideName(message.text, student) })),
        maxOutputTokens: 700,
      });
      return student ? showName(reply, student) : reply.replace(/\[\s*student\s*\]/gi, 'your student');
    },
  };
}

export function lessonChatRoutes({ chat, currentTutor, sameSite }) {
  const router = express.Router();
  router.use(async (req, res, next) => {
    res.set('Cache-Control', 'no-store');
    const tutor = await currentTutor(req);
    if (!tutor) return res.status(401).json({ error: 'Sign in to use the lesson helper.' });
    if (req.method !== 'GET' && !sameSite(req)) return res.status(403).json({ error: 'Use this site to ask the helper.' });
    req.chatOwner = tutor.id; next();
  });
  router.get('/', (req, res) => res.json({ available: Boolean(chat?.available) }));
  router.post('/', express.json({ limit: '64kb' }), async (req, res) => {
    try {
      if (!chat) throw Object.assign(new Error('The lesson helper is not set up yet.'), { status: 503 });
      res.json({ reply: await chat.ask(req.chatOwner, req.body) });
    } catch (error) {
      const status = [400, 401, 429, 503].includes(error.status) ? error.status : 503;
      if (!error.status) console.warn('Lesson helper failed.');
      res.status(status).json({ error: error.status ? error.message : 'The helper could not answer. Please try again.' });
    }
  });
  router.use((error, _req, res, _next) => res.status(400).json({ error: 'The chat could not be read.' }));
  return router;
}
