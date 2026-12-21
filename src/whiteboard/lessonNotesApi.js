// The tutor's private lesson notes (server/lessons/lessonNoteRoutes.js).
const reply = async (response) => {
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw Object.assign(new Error(body.error || 'Lesson notes are not available right now.'), { status: response.status });
  return body;
};

export const listLessonNotes = (signal) =>
  fetch('/api/lesson-notes', { credentials: 'same-origin', cache: 'no-store', signal }).then(reply).then((body) => body.notes || []);

export const saveLessonNote = (id, note, { keepalive = false } = {}) =>
  fetch(`/api/lesson-notes/${encodeURIComponent(id)}`, {
    method: 'PUT', credentials: 'same-origin', keepalive,
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(note),
  }).then(reply);

export const deleteLessonNote = (id) =>
  fetch(`/api/lesson-notes/${encodeURIComponent(id)}`, { method: 'DELETE', credentials: 'same-origin' }).then(reply);
