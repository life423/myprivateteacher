import express from 'express';

// guard (aiGuard.js) decides who may have reports drafted and counts each draft; without one nobody may.
export function progressReportRoutes({ reports, currentTutor, sameSite, guard = null }) {
  const router = express.Router();
  router.use(async (req, res, next) => {
    res.set('Cache-Control', 'no-store');
    const tutor = await currentTutor(req);
    if (!tutor) return res.status(401).json({ error: 'Sign in to write progress reports.' });
    if (!['GET', 'HEAD'].includes(req.method) && !sameSite(req)) return res.status(403).json({ error: 'Use this site to change your reports.' });
    if (!reports) return res.status(503).json({ error: 'Progress reports are not available right now. Please try again.' });
    req.reportOwner = tutor.id; req.tutorName = tutor.name || ''; req.tutor = tutor; next();
  });
  const handle = (fn) => async (req, res) => {
    try { await fn(req, res); } catch (error) {
      const status = [400, 401, 403, 404, 409, 429].includes(error.status) ? error.status : 503;
      if (status === 503 && !error.status) console.warn(`Progress reports ${req.method} failed.`);
      if (!res.headersSent) res.status(status).json({ error: error.status ? error.message : 'The report could not be updated. Please try again.' });
    }
  };
  const json = express.json({ limit: '64kb' });
  router.get('/', handle(async (req, res) => { const list = await reports.list(req.reportOwner); res.json({ ...list, writing: Boolean(list.writing && guard?.canUse(req.tutor, 'progress report')) }); }));
  router.post('/', json, handle(async (req, res) => {
    if (!guard) throw Object.assign(new Error('This feature is not available on your account yet.'), { status: 403 });
    guard.take(req.tutor, 'progress report');
    res.json({ report: await reports.draft(req.reportOwner, req.body, { tutorName: req.tutorName }) });
  }));
  // What the site already knows for a student and period, to fill in the choices.
  router.post('/gather', json, handle(async (req, res) => { const { attendance, skills, notes } = await reports.gather(req.reportOwner, req.body); res.json({ attendance, skills, notes: notes.length }); }));
  router.get('/:id', handle(async (req, res) => res.json({ report: await reports.get(req.reportOwner, req.params.id) })));
  router.put('/:id', json, handle(async (req, res) => res.json({ report: await reports.save(req.reportOwner, req.params.id, req.body) })));
  router.delete('/:id', handle(async (req, res) => { await reports.remove(req.reportOwner, req.params.id); res.json({ ok: true }); }));
  router.use((error, _req, res, _next) => res.status(error.type === 'entity.too.large' ? 413 : 400).json({ error: 'The report could not be read.' }));
  return router;
}
