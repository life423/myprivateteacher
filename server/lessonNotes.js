import { mongoClient, withIndex } from './db.js';
import { DATABASE } from './library.js';
import { isLessonId } from '../shared/lessons.js';

// A tutor's private notes from the end of a lesson, with what the wrap-up showed beside them.
// Only the tutor who wrote one can read it.
const NOTES = 'lessonNotes';
export const MAX_NOTE_LENGTH = 2000;
export const MAX_NOTES = 500;
export const RECENT_NOTES = 10;
export const SOUND_STATUSES = ['new', 'working', 'secure'];
export const MAX_SOUNDS = 20;

const fail = (status, message) => { throw Object.assign(new Error(message), { status }); };
const text = (value, max) => (typeof value === 'string' ? value.replace(/\r\n?/g, '\n').trim().slice(0, max) : '');
const time = (value) => (Number.isFinite(value) && value > 0 ? Math.floor(value) : null);

export function cleanLessonNote(input) {
  if (!input || typeof input !== 'object') fail(400, 'The note could not be read.');
  if (typeof input.note !== 'string') fail(400, 'The note could not be read.');
  if (input.note.length > MAX_NOTE_LENGTH) fail(400, `Keep the note under ${MAX_NOTE_LENGTH} characters.`);
  const endedAt = time(input.endedAt);
  if (!endedAt) fail(400, 'The note needs the time the lesson ended.');
  const startedAt = time(input.startedAt);
  return {
    note: text(input.note, MAX_NOTE_LENGTH),
    student: text(input.student, 100) || null,
    lessonTitle: text(input.lessonTitle, 120) || null,
    startedAt: startedAt && startedAt <= endedAt ? startedAt : null,
    endedAt,
    games: Array.isArray(input.games) ? input.games.map((game) => text(game, 40)).filter(Boolean).slice(0, 8) : [],
    sounds: cleanSounds(input.sounds),
  };
}

// The sounds a tutor marked at the end of a lesson: new, still working on, or secure.
export function cleanSounds(value) {
  if (!Array.isArray(value)) return [];
  const seen = new Set();
  return value.flatMap((item) => {
    const sound = text(item?.sound, 12).toLowerCase();
    if (!sound || seen.has(sound) || !SOUND_STATUSES.includes(item?.status)) return [];
    seen.add(sound);
    return [{ sound, status: item.status }];
  }).slice(0, MAX_SOUNDS);
}

const view = (doc) => ({ id: doc._id, note: doc.note, student: doc.student, lessonTitle: doc.lessonTitle, startedAt: doc.startedAt, endedAt: doc.endedAt, games: doc.games || [], sounds: doc.sounds || [], updatedAt: +doc.updatedAt });

export function createLessonNotes({ collection, ownerExists = async () => true, now = () => new Date() }) {
  const active = async (owner) => {
    if (!isLessonId(owner)) fail(401, 'Sign in first.');
    if (!await ownerExists(owner)) fail(403, 'This account is unavailable or being deleted.');
  };
  const id = (value) => { if (!isLessonId(value)) fail(404, 'No such note.'); return value; };
  const mine = async (owner) => (await collection.find({ ownerId: owner }).limit(MAX_NOTES + 10).toArray()).sort((a, b) => b.endedAt - a.endedAt);

  return {
    async list(owner) {
      await active(owner);
      return (await mine(owner)).slice(0, RECENT_NOTES).map(view);
    },
    // Writes the note for one lesson. An empty note removes it.
    async save(owner, noteId, input) {
      await active(owner);
      id(noteId);
      const clean = cleanLessonNote(input);
      const existing = await collection.findOne({ _id: noteId });
      if (existing && existing.ownerId !== owner) fail(404, 'No such note.');
      if (!clean.note && !clean.sounds.length) {
        if (existing) await collection.deleteOne({ _id: noteId, ownerId: owner });
        return null;
      }
      if (existing) {
        await collection.updateOne({ _id: noteId, ownerId: owner }, { $set: { ...clean, updatedAt: now() } });
        return view({ ...existing, ...clean, updatedAt: now() });
      }
      const doc = { _id: noteId, ownerId: owner, ...clean, createdAt: now(), updatedAt: now() };
      try { await collection.insertOne(doc); } catch (error) {
        if (error.code !== 11000) throw error;
        return this.save(owner, noteId, input);
      }
      // Keep the newest notes when there are too many.
      const all = await mine(owner);
      for (const old of all.slice(MAX_NOTES)) await collection.deleteOne({ _id: old._id, ownerId: owner });
      return view(doc);
    },
    // Every note about one student in a time range, oldest first, for a progress report.
    async forStudent(owner, student, from, to) {
      await active(owner);
      const name = text(student, 100).toLowerCase();
      return (await mine(owner))
        .filter((doc) => (doc.student || '').toLowerCase() === name && doc.endedAt >= from && doc.endedAt <= to)
        .reverse().map(view);
    },
    // The student names in the tutor's notes, for choosing whom a report is about.
    async students(owner) {
      await active(owner);
      const names = new Map();
      for (const doc of await mine(owner)) {
        if (!doc.student) continue;
        const key = doc.student.toLowerCase(), known = names.get(key);
        // Keep the newest spelling, unless it is all lower case and an older one is capitalised.
        if (!known || (known === key && doc.student !== key)) names.set(key, doc.student);
      }
      return [...names.values()];
    },
    async remove(owner, noteId) {
      await active(owner);
      await collection.deleteOne({ _id: id(noteId), ownerId: owner });
    },
    deleteOwner(owner) { return collection.deleteMany({ ownerId: owner }); },
  };
}

export function connectLessonNotes({ uri = process.env.MONGODB_URI, ownerExists } = {}) {
  if (!uri) return null;
  return createLessonNotes({ collection: withIndex(mongoClient(uri).db(DATABASE).collection(NOTES), { ownerId: 1 }, NOTES), ownerExists });
}
