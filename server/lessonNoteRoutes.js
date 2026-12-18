import express from 'express';

export function lessonNoteRoutes({ notes, currentTutor, sameSite }) {
  const router = express.Router();
  router.use(async (req, res, next) => {
    res.set('Cache-Control', 'no-store');
    const tutor = await currentTutor(req);
    if (!tutor) return res.status(401).json({ error: 'Sign in to keep lesson notes.' });
    if (!['GET', 'HEAD'].includes(req.method) && !sameSite(req)) return res.status(403).json({ error: 'Use this site to change your notes.' });
    if (!notes) return res.status(503).json({ error: 'Lesson notes are not available right now. Please try again.' });
    req.noteOwner = tutor.id; next();
  });
  const handle = (fn) => async (req, res) => {
    try { await fn(req, res); } catch (error) {
      const status = [400, 401, 403, 404].includes(error.status) ? error.status : 503;
      if (status === 503) console.warn(`Lesson notes ${req.method} failed.`);
      if (!res.headersSent) res.status(status).json({ error: status === 503 ? 'The note could not be saved. Please try again.' : error.message });
    }
  };
  const json = express.json({ limit: '16kb' });
  router.get('/', handle(async (req, res) => res.json({ notes: await notes.list(req.noteOwner) })));
  router.put('/:id', json, handle(async (req, res) => res.json({ note: await notes.save(req.noteOwner, req.params.id, req.body) })));
  router.delete('/:id', handle(async (req, res) => { await notes.remove(req.noteOwner, req.params.id); res.json({ ok: true }); }));
  router.use((error, _req, res, _next) => res.status(error.type === 'entity.too.large' ? 413 : 400).json({ error: 'The note could not be read.' }));
  return router;
}
