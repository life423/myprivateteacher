import express from 'express';
import { isPdfBytes, MAX_UPLOAD_PDF_BYTES } from '../../shared/uploads.js';

// My uploads, for the signed-in teacher: list, add, rename, move, delete, and open a file.
// Every route is keyed by the teacher's account; nothing here needs a live lesson.
export function uploadRoutes({ uploads, currentTutor, sameSite, imageType }) {
  const router = express.Router();
  router.use(async (req, res, next) => {
    res.set('Cache-Control', 'no-store');
    const tutor = await currentTutor(req);
    if (!tutor) return res.status(401).json({ error: 'Sign in to use My uploads.' });
    if (req.method !== 'GET' && req.method !== 'HEAD' && !sameSite(req)) return res.status(403).json({ error: 'Use this site to change your uploads.' });
    if (!uploads) return res.status(503).json({ error: 'My uploads is not available right now.' });
    req.uploadOwner = tutor.id;
    next();
  });
  const handle = (fn) => async (req, res) => {
    try { await fn(req, res); }
    catch (error) {
      const status = [400, 401, 403, 404, 409, 413, 415].includes(error.status) ? error.status : 503;
      if (status === 503) console.warn(`My uploads ${req.method} ${req.route?.path || ''} failed: ${error.message}`);
      if (!res.headersSent) res.status(status).json({ error: status === 503 ? 'My uploads couldn’t be reached. Please try again.' : error.message });
    }
  };
  const json = express.json({ limit: '128kb' });
  const parent = (value) => (value === undefined || value === null || value === '' || value === 'root' ? null : String(value));

  router.get('/', handle(async (req, res) => res.json(await uploads.list(req.uploadOwner))));
  // The file's bytes in the body; its name, folder and (for a picture) size in headers.
  router.post('/files', express.raw({ type: () => true, limit: MAX_UPLOAD_PDF_BYTES }), handle(async (req, res) => {
    const mime = isPdfBytes(req.body) ? 'application/pdf' : imageType(req.body);
    if (!mime) return res.status(415).json({ error: 'Upload a picture (JPEG, PNG or WebP) or a PDF.' });
    let name = '';
    try { name = decodeURIComponent(req.get('x-file-name') || ''); } catch { name = ''; }
    const item = await uploads.addFile(req.uploadOwner, {
      bytes: req.body, mime, name, parentId: parent(req.get('x-folder-id')),
      w: Number(req.get('x-image-width')), h: Number(req.get('x-image-height')),
    });
    res.status(201).json({ item });
  }));
  // A PDF opened during a lesson: kept in From lessons, once (the same file again is not copied).
  router.post('/from-lesson', express.raw({ type: () => true, limit: MAX_UPLOAD_PDF_BYTES }), handle(async (req, res) => {
    if (!isPdfBytes(req.body)) return res.status(415).json({ error: 'Only PDFs are saved this way.' });
    let name = '';
    try { name = decodeURIComponent(req.get('x-file-name') || ''); } catch { name = ''; }
    const item = await uploads.saveFromLesson(req.uploadOwner, { bytes: req.body, mime: 'application/pdf', name });
    res.status(item.existing ? 200 : 201).json({ item });
  }));
  router.get('/files/:id', handle(async (req, res) => {
    const file = await uploads.read(req.uploadOwner, req.params.id);
    if (!file) return res.status(404).json({ error: 'That file is gone.' });
    res.set({ 'Content-Type': file.mime, 'Cache-Control': 'private, max-age=3600', 'Content-Security-Policy': "default-src 'none'", 'X-Content-Type-Options': 'nosniff' }).send(file.bytes);
  }));
  router.post('/folders', json, handle(async (req, res) => res.status(201).json({ item: await uploads.addFolder(req.uploadOwner, { name: req.body?.name, parentId: parent(req.body?.parentId) }) })));
  router.patch('/items/:id', json, handle(async (req, res) => res.json({ item: await uploads.rename(req.uploadOwner, req.params.id, req.body?.name) })));
  router.post('/move', json, handle(async (req, res) => res.json({ moved: await uploads.move(req.uploadOwner, req.body?.ids, parent(req.body?.parentId)) })));
  router.post('/delete', json, handle(async (req, res) => res.json({ removed: await uploads.remove(req.uploadOwner, req.body?.ids) })));
  return router;
}
