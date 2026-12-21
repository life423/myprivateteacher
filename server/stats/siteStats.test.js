import http from 'node:http';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createSiteStats, dayOf, deviceOf, isBot, sourceOf } from './siteStats.js';
import { createApp } from '../index.js';

const CHROME = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Safari/537.36';
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';

// Just enough of a MongoDB collection for the counter.
function fakeCollection() {
  const docs = new Map();
  const matches = (doc, q) => Object.entries(q).every(([k, v]) => {
    if (v && typeof v === 'object') {
      if ('$in' in v && !v.$in.includes(doc[k])) return false;
      if ('$lt' in v && !(doc[k] < v.$lt)) return false;
      if ('$gte' in v && !(doc[k] >= v.$gte)) return false;
      return true;
    }
    return doc[k] === v;
  });
  return {
    docs,
    async updateOne({ _id }, update) {
      const doc = docs.get(_id) || { _id, ...update.$setOnInsert };
      for (const [k, by] of Object.entries(update.$inc || {})) doc[k] = (doc[k] || 0) + by;
      docs.set(_id, doc);
    },
    async findOneAndUpdate({ _id }, update) {
      if (!docs.has(_id)) docs.set(_id, { _id, ...update.$setOnInsert });
      return docs.get(_id);
    },
    async insertOne(doc) {
      if (docs.has(doc._id)) throw Object.assign(new Error('duplicate'), { code: 11000 });
      docs.set(doc._id, doc);
    },
    async deleteMany(q) {
      for (const [id, doc] of docs) if (matches(doc, q)) docs.delete(id);
    },
    find(q) {
      const list = [...docs.values()].filter((d) => matches(d, q));
      return { limit: () => ({ toArray: async () => list }) };
    },
  };
}

describe('site stats store', () => {
  it('counts per day and keeps nothing but totals', async () => {
    const collection = fakeCollection();
    let at = new Date('2026-12-21T18:00:00Z');
    const stats = createSiteStats({ collection, now: () => at });
    await stats.count('download', 'phonics-scope-and-sequence');
    await stats.count('download', 'phonics-scope-and-sequence');
    await stats.count('view', 'resources');
    await stats.count('nonsense', 'x'); // unknown kinds are ignored
    await stats.count('view', '../../$where'); // and odd keys
    const { counts, days } = await stats.summary(7);
    expect(days[0]).toBe('2026-12-21');
    expect(days).toHaveLength(7);
    expect(counts).toEqual(expect.arrayContaining([
      { day: '2026-12-21', kind: 'download', key: 'phonics-scope-and-sequence', n: 2 },
      { day: '2026-12-21', kind: 'view', key: 'resources', n: 1 },
    ]));
    expect(counts).toHaveLength(2);
  });

  it('counts a visitor once a day, never stores the address, and forgets yesterday', async () => {
    const collection = fakeCollection();
    let at = new Date('2026-12-21T18:00:00Z');
    let n = 0;
    const stats = createSiteStats({ collection, now: () => at, random: () => `salt-${(n += 1)}` });
    expect(await stats.visitor('203.0.113.9', CHROME)).toBe(true);
    expect(await stats.visitor('203.0.113.9', CHROME)).toBe(false);
    expect(await stats.visitor('203.0.113.10', CHROME)).toBe(true);
    const stored = JSON.stringify([...collection.docs.values()]);
    expect(stored).not.toContain('203.0.113');
    at = new Date('2026-12-22T18:00:00Z');
    expect(await stats.visitor('203.0.113.9', CHROME)).toBe(true); // a new day, a new salt
    const days = new Set([...collection.docs.values()].map((d) => d.day));
    expect([...days]).toEqual(['2026-12-22']); // yesterday's salt and codes are gone
  });

  it('uses the owner’s (Central) days', () => {
    expect(dayOf(new Date('2026-12-22T03:00:00Z'))).toBe('2026-12-21');
  });

  it('names sources, devices and robots', () => {
    expect(sourceOf({ referrer: 'https://www.google.com/' })).toBe('google');
    expect(sourceOf({ referrer: 'https://pin.it/x' })).toBe('pin.it');
    expect(sourceOf({ referrer: 'https://www.pinterest.com/pin/1' })).toBe('pinterest');
    expect(sourceOf({ referrer: 'https://myprivateteacher.com/tools', ownHost: 'myprivateteacher.com' })).toBe('direct');
    expect(sourceOf({ referrer: '' })).toBe('direct');
    expect(sourceOf({ referrer: 'https://www.google.com/', campaign: 'Newsletter Dec!' })).toBe('tag:newsletterdec');
    expect(deviceOf(IPHONE)).toBe('phone');
    expect(deviceOf('Mozilla/5.0 (iPad; CPU OS 18_0 like Mac OS X) AppleWebKit/605.1.15')).toBe('tablet');
    expect(deviceOf(CHROME)).toBe('desktop');
    expect(isBot('Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)')).toBe(true);
    expect(isBot('Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) HeadlessChrome/140.0 Safari/537.36')).toBe(true);
    expect(isBot('')).toBe(true);
    expect(isBot(CHROME)).toBe(false);
    expect(isBot(IPHONE)).toBe(false);
  });
});

describe('site stats routes', () => {
  const seen = [];
  const visitors = new Set();
  const siteStats = {
    count: async (kind, key) => { seen.push(`${kind}:${key}`); },
    visitor: async (ip, ua) => { const k = `${ip}|${ua}`; const fresh = !visitors.has(k); visitors.add(k); return fresh; },
    summary: async () => ({ zone: 'America/Chicago', days: ['2026-12-21'], counts: [{ day: '2026-12-21', kind: 'download', key: 'nonsense-word-lists', n: 3 }] }),
  };
  const owner = { id: 'a'.repeat(24), email: 'o@example.com', roles: ['owner'], createdAt: Date.now() };
  const accounts = { clientId: 'c', tutorFor: async (t) => (t === 'owner' ? owner : null), listTutors: async () => [owner], listGrants: async () => [], signOut: async () => {} };
  let server, base;
  beforeAll(async () => {
    server = http.createServer(createApp({ accounts, siteStats }));
    await new Promise((r) => server.listen(0, r));
    base = `http://localhost:${server.address().port}`;
  });
  afterAll(() => new Promise((r) => server.close(r)));
  const settle = () => new Promise((r) => setTimeout(r, 30));
  const hit = (body, headers = {}) => fetch(`${base}/api/stats/hit`, { method: 'POST', headers: { 'content-type': 'application/json', 'user-agent': CHROME, ...headers }, body: JSON.stringify(body) });

  it('counts views, sources and events on public pages only', async () => {
    seen.length = 0;
    expect((await hit({ path: '/resources', first: true, referrer: 'https://www.google.com/' })).status).toBe(204);
    await hit({ path: '/whiteboard/teach' }); // a lesson: never
    await hit({ path: '/whiteboard/4827' }); // a student's lesson room: never
    await hit({ path: '/admin' });
    await hit({ path: '/resources/nonsense-word-generator', event: 'tool-use:nonsense-word-generator' });
    await hit({ path: '/', event: 'start-click' });
    await hit({ path: '/resources/for-parents', event: 'preview:signs-of-dyslexia-checklist' }); // read in the reader
    await hit({ path: '/', event: 'made-up' });
    await settle();
    expect(seen).toEqual(expect.arrayContaining(['view:resources', 'source:google', 'visitors:all', 'device:desktop', 'event:tool-use:nonsense-word-generator', 'event:start-click', 'event:preview:signs-of-dyslexia-checklist']));
    expect(seen.some((s) => s.startsWith('download:'))).toBe(false); // a preview isn't a download
    expect(seen.some((s) => s.includes('whiteboard') || s.includes('admin') || s.includes('made-up'))).toBe(false);
  });

  it('ignores robots, Do Not Track, signed-in tutors and other websites', async () => {
    seen.length = 0;
    await hit({ path: '/' }, { 'user-agent': 'Googlebot/2.1 (+http://www.google.com/bot.html)' });
    await hit({ path: '/' }, { 'sec-gpc': '1' });
    await hit({ path: '/' }, { dnt: '1' });
    await hit({ path: '/' }, { cookie: 'mpt_session=owner' });
    expect((await hit({ path: '/' }, { origin: 'https://evil.example' })).status).toBe(403);
    await settle();
    expect(seen).toEqual([]);
  });

  it('counts a free PDF download once, not each piece a viewer asks for', async () => {
    seen.length = 0;
    await fetch(`${base}/resources/nonsense-word-lists.pdf`, { headers: { 'user-agent': IPHONE } });
    await fetch(`${base}/resources/nonsense-word-lists.pdf`, { headers: { 'user-agent': IPHONE, range: 'bytes=5000-9000' } });
    await fetch(`${base}/resources/not-a-resource.pdf`, { headers: { 'user-agent': IPHONE } });
    await fetch(`${base}/resources/nonsense-word-lists.pdf`, { method: 'HEAD', headers: { 'user-agent': IPHONE } });
    await settle();
    expect(seen.filter((s) => s.startsWith('download:'))).toEqual(['download:nonsense-word-lists']);
    expect(seen).toContain('device:phone');
  });

  it('shows the owner the numbers with sign-ups', async () => {
    expect((await fetch(`${base}/api/admin/stats`)).status).toBe(401);
    const res = await fetch(`${base}/api/admin/stats?days=7`, { headers: { cookie: 'mpt_session=owner' } });
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.counts[0].key).toBe('nonsense-word-lists');
    expect(Object.values(body.signups)).toEqual([1]);
  });
});

describe('site stats review fixes', () => {
  it('lists every calendar day once across daylight saving changes', async () => {
    for (const at of ['2026-11-02T05:30:00Z', '2026-03-09T05:30:00Z']) {
      const stats = createSiteStats({ collection: fakeCollection(), now: () => new Date(at) });
      const { days } = await stats.summary(5);
      expect(new Set(days).size).toBe(5);
      for (let i = 1; i < days.length; i += 1) expect(Date.parse(days[i - 1]) - Date.parse(days[i])).toBe(86400000);
    }
  });

  it('tries deleting yesterday’s codes again after a failure, counting nobody until it works', async () => {
    const collection = fakeCollection();
    const real = collection.deleteMany.bind(collection);
    let fail = true;
    collection.deleteMany = async (q) => { if (fail) throw new Error('down'); return real(q); };
    const stats = createSiteStats({ collection, now: () => new Date('2026-12-21T18:00:00Z') });
    await expect(stats.visitor('203.0.113.9', CHROME)).rejects.toThrow('down');
    fail = false;
    expect(await stats.visitor('203.0.113.9', CHROME)).toBe(true);
  });
});
