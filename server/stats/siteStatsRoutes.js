import express from 'express';
import { pageFor } from '../../shared/seo.js';
import { FREE_RESOURCES } from '../../shared/freeResources.js';
import { deviceOf, isBot, sourceOf } from './siteStats.js';

// Feeds the visitor counter (server/stats/siteStats.js) from the public site only:
// - POST /api/stats/hit: a page view or a click on a public page, sent by src/siteStats.js;
// - each download of a free PDF on /resources, counted here as the server sends it, so links
//   straight to the file (from Google, Pinterest, an email) count too.
// Nothing is counted for robots, for browsers asking not to be tracked (Global Privacy Control
// or Do Not Track), or for signed-in tutors (so our own visits don't count). Lesson rooms, the
// student join screen and signed-in pages never send anything, and the server ignores them.
const STAT_EVENTS = new Set([
  'start-click', // a "Start teaching" button on a public page
  'student-click', // an "I'm a student" button on a public page
  ...FREE_RESOURCES.filter((r) => r.kind === 'tool').map((r) => `tool-use:${r.id}`),
  ...FREE_RESOURCES.filter((r) => r.kind === 'pdf').map((r) => `preview:${r.id}`), // a PDF opened in the reader on /resources
]);
const PDFS = new Set(FREE_RESOURCES.filter((r) => r.kind === 'pdf').map((r) => r.id));
const HITS_PER_MINUTE = 60;

export function siteStatsRoutes({ stats, sessionCookie, sameSite, ownHost = '' }) {
  const router = express.Router();
  const recent = new Map(); // address -> { minute, hits }: a cap so nobody can flood the counter

  const counted = (req) => {
    const agent = req.get('user-agent') || '';
    if (isBot(agent)) return false;
    if (req.get('sec-gpc') === '1' || req.get('dnt') === '1') return false;
    if ((req.headers.cookie || '').split(';').some((part) => part.trim().startsWith(`${sessionCookie}=`))) return false;
    const minute = Math.floor(Date.now() / 60000);
    const entry = recent.get(req.ip);
    if (!entry || entry.minute !== minute) {
      if (recent.size > 5000) recent.clear();
      recent.set(req.ip, { minute, hits: 1 });
      return true;
    }
    entry.hits += 1;
    return entry.hits <= HITS_PER_MINUTE;
  };
  const quietly = (promise) => promise.catch((error) => console.warn(`Site stats not saved: ${error.message}`));

  // A new visitor today: one more unique visitor, and their kind of device.
  const visit = async (req) => {
    if (await stats.visitor(req.ip, req.get('user-agent') || '')) {
      await stats.count('visitors', 'all');
      await stats.count('device', deviceOf(req.get('user-agent')));
    }
  };

  router.get(/^\/resources\/([a-z0-9-]+)\.pdf$/, (req, res, next) => {
    const id = req.params[0];
    const range = req.get('range');
    // A PDF viewer may fetch one file in pieces: only the first piece is a download. It counts
    // once the file was actually sent (not for a HEAD request, a missing file or a cache check).
    if (req.method === 'GET' && PDFS.has(id) && (!range || /^bytes=0-/.test(range)) && counted(req)) {
      res.on('finish', () => {
        if (res.statusCode === 200 || res.statusCode === 206) void quietly(Promise.all([stats.count('download', id), visit(req)]));
      });
    }
    next();
  });

  router.post('/api/stats/hit', express.json({ limit: '2kb' }), (req, res) => {
    res.set('Cache-Control', 'no-store');
    if (!sameSite(req)) return res.sendStatus(403);
    res.sendStatus(204); // answer straight away; counting happens after
    const body = req.body && typeof req.body === 'object' ? req.body : {};
    const page = typeof body.path === 'string' ? pageFor(body.path.slice(0, 200)) : null;
    if (page?.kind !== 'public' || !counted(req)) return;
    const work = [];
    if (typeof body.event === 'string') {
      if (STAT_EVENTS.has(body.event)) work.push(stats.count('event', body.event));
    } else {
      work.push(stats.count('view', page.path === '/' ? 'home' : page.path.slice(1)), visit(req));
      // The first page of a visit says where the visitor came from.
      if (body.first === true) work.push(stats.count('source', sourceOf({ referrer: body.referrer, campaign: body.campaign, ownHost })));
    }
    void quietly(Promise.all(work));
  });

  return router;
}
