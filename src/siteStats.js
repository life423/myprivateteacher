import { pageFor } from '../shared/seo.js';
import { FREE_RESOURCES } from '../shared/freeResources.js';
import { onRouteChange } from './router.jsx';

// Tells the site's own visitor counter (server/stats/siteStatsRoutes.js) about page views and a few
// clicks on the PUBLIC pages only. Lesson rooms, the student join screen and every signed-in
// page send nothing. No cookies or stored ids: the server keeps daily counts and nothing else.
// Browsers set to Global Privacy Control or Do Not Track send nothing at all.
const TOOLS = new Map(FREE_RESOURCES.filter((r) => r.kind === 'tool').map((r) => [r.path, r.id]));
const START = '/whiteboard/teach';

const send = (body) => {
  try {
    fetch('/api/stats/hit', { method: 'POST', keepalive: true, credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }).catch(() => {});
  } catch {
    // never let counting get in a visitor's way
  }
};
const isPublic = (path) => pageFor(path).kind === 'public';

const allowed = () => typeof window !== 'undefined' && navigator.globalPrivacyControl !== true && navigator.doNotTrack !== '1' && window.doNotTrack !== '1';

// One named click on a public page (the server only keeps names it knows: STAT_EVENTS).
export function countEvent(name) {
  if (allowed() && isPublic(window.location.pathname)) send({ path: window.location.pathname, event: name });
}

export function startSiteStats() {
  if (!allowed()) return;
  let first = true;
  let lastPath = null;
  let toolUsed = false;

  const view = () => {
    const path = window.location.pathname;
    if (path === lastPath) return;
    lastPath = path;
    toolUsed = false;
    if (!isPublic(path)) return;
    const body = { path };
    // Where the visit came from, once per visit: a reload or a page opened in another tab of the
    // same visit isn't a new one (the mark stays in this tab only and is never sent).
    let fresh = first;
    if (first) {
      try {
        fresh = !sessionStorage.getItem('mpt-visit');
        sessionStorage.setItem('mpt-visit', '1');
      } catch { /* storage off: count it */ }
    }
    if (fresh) {
      body.first = true;
      body.referrer = document.referrer || '';
      body.campaign = new URLSearchParams(window.location.search).get('utm_source') || '';
    }
    first = false;
    send(body);
  };
  const event = (name) => send({ path: window.location.pathname, event: name });

  // Clicks on the main buttons, before the router leaves the page.
  document.addEventListener('click', (e) => {
    const path = window.location.pathname;
    if (!isPublic(path)) return;
    const link = e.target instanceof Element ? e.target.closest('a') : null;
    if (link) {
      let to = null;
      try { to = new URL(link.href, window.location.href); } catch { /* not a link */ }
      if (to?.origin === window.location.origin && to.pathname === START) event('start-click');
      else if (/^I['’]m a student/i.test(link.getAttribute('aria-label') || link.textContent.trim())) event('student-click');
    }
  }, true);

  // Using a free tool: the first time someone types, picks or presses a button in it on a visit.
  const used = (e) => {
    const id = TOOLS.get(window.location.pathname.replace(/\/+$/, ''));
    if (!id || toolUsed || !(e.target instanceof Element) || !e.target.closest('main')) return;
    if (e.type === 'click' && !e.target.closest('button, input, select, label')) return;
    toolUsed = true;
    event(`tool-use:${id}`);
  };
  document.addEventListener('input', used, true);
  document.addEventListener('click', used, true);

  view();
  onRouteChange(view);
}
