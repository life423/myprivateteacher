// What the tutor's wrap-up shows after End lesson, and what a lesson keeps while it runs.
// All of it stays in this tab's sessionStorage: it is for the tutor who just taught.
import { isRoomCode } from '../../shared/whiteboard.js';

export const LESSON_SUMMARY_KEY = 'mpt.lessonSummary';
export const LESSON_START_KEY = 'mpt.lessonStart';
export const LESSON_STUDENT_KEY = 'mpt.lessonStudent';

const read = (storage, key) => {
  try { return JSON.parse(storage.getItem(key)); } catch { return null; }
};
const write = (storage, key, value) => {
  try { storage.setItem(key, JSON.stringify(value)); } catch { /* storage blocked: the page still works without it */ }
};
const text = (value, max = 120) => (typeof value === 'string' ? value.trim().slice(0, max) : '');

// When this room's lesson started. A refresh or a reconnect keeps the first time.
export function lessonStartedAt(storage, code, now = Date.now()) {
  const saved = read(storage, LESSON_START_KEY);
  if (saved?.code === code && Number.isFinite(saved.at) && saved.at <= now) return saved.at;
  write(storage, LESSON_START_KEY, { code, at: now });
  return now;
}

// The student's name from a calendar start, so the wrap-up can say who the lesson was with.
export function rememberLessonStudent(storage, name) {
  const clean = text(name, 100);
  if (clean) write(storage, LESSON_STUDENT_KEY, clean);
  else forgetLessonStudent(storage);
}
export const lessonStudent = (storage) => text(read(storage, LESSON_STUDENT_KEY), 100) || null;
export function forgetLessonStudent(storage) {
  try { storage.removeItem(LESSON_STUDENT_KEY); } catch { /* nothing to forget */ }
}

export function saveLessonSummary(storage, summary) {
  write(storage, LESSON_SUMMARY_KEY, summary);
}

// The saved wrap-up, cleaned: anything malformed is left out rather than shown.
export function loadLessonSummary(storage) {
  const saved = read(storage, LESSON_SUMMARY_KEY);
  if (!saved || typeof saved !== 'object') return null;
  const endedAt = Number(saved.endedAt);
  if (!Number.isFinite(endedAt)) return null;
  const startedAt = Number.isFinite(saved.startedAt) && saved.startedAt <= endedAt ? saved.startedAt : null;
  const lesson = saved.lesson && text(saved.lesson.title)
    ? {
      title: text(saved.lesson.title),
      reached: Math.max(0, Math.floor(Number(saved.lesson.reached)) || 0),
      total: Math.max(0, Math.floor(Number(saved.lesson.total)) || 0),
    }
    : null;
  return {
    id: typeof saved.id === 'string' && /^[A-Za-z0-9_-]{1,64}$/.test(saved.id) ? saved.id : null,
    note: typeof saved.note === 'string' ? saved.note.slice(0, 2000) : '',
    sounds: Array.isArray(saved.sounds) ? saved.sounds.filter((item) => typeof item?.sound === 'string' && ['new', 'working', 'secure'].includes(item.status)).slice(0, 20).map(({ sound, status }) => ({ sound: sound.slice(0, 12), status })) : [],
    code: isRoomCode(saved.code) ? saved.code : null,
    key: typeof saved.key === 'string' && /^[0-9a-f]{32}$/.test(saved.key) ? saved.key : null,
    startedAt,
    endedAt,
    student: text(saved.student, 100) || null,
    lesson,
    games: Array.isArray(saved.games) ? saved.games.map((game) => text(game, 40)).filter(Boolean).slice(0, 8) : [],
    pictures: Math.max(0, Math.floor(Number(saved.pictures)) || 0),
  };
}

export function clearLessonSummary(storage) {
  try { storage.removeItem(LESSON_SUMMARY_KEY); } catch { /* nothing to clear */ }
}

// "42 minutes", "1 hour 5 minutes", or null when the start isn't known.
export function lessonLength(startedAt, endedAt) {
  if (!Number.isFinite(startedAt) || !Number.isFinite(endedAt) || endedAt < startedAt) return null;
  const minutes = Math.max(1, Math.round((endedAt - startedAt) / 60_000));
  const hours = Math.floor(minutes / 60), rest = minutes % 60;
  const part = (n, unit) => `${n} ${unit}${n === 1 ? '' : 's'}`;
  if (!hours) return part(minutes, 'minute');
  return rest ? `${part(hours, 'hour')} ${part(rest, 'minute')}` : part(hours, 'hour');
}
