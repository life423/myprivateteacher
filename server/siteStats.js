import { createHash, randomBytes } from 'node:crypto';
import { mongoClient, withIndex } from './db.js';
import { DATABASE } from './library.js';

// The site's own visitor counter: how many people view the public pages, where they came from,
// which free resources they download and which tools they use, plus lessons started. Only
// counts per day are kept: no cookies, no IP addresses, no names, nothing about a student.
// A unique visitor is a one-way code made from the visitor's network address and browser with
// a random salt that is replaced every day (and the old one deleted), so nobody can be followed
// from one day to the next, or traced back from a code.
const STATS = 'siteStats';
export const STATS_ZONE = 'America/Chicago'; // the owner's days
export const MAX_SUMMARY_DAYS = 400;
const KEY = /^[a-z0-9][a-z0-9/:._-]{0,79}$/;
export const COUNT_KINDS = ['view', 'visitors', 'device', 'source', 'download', 'event', 'lesson'];

const dayFormat = new Intl.DateTimeFormat('en-CA', { timeZone: STATS_ZONE, year: 'numeric', month: '2-digit', day: '2-digit' });
export const dayOf = (date) => dayFormat.format(date); // YYYY-MM-DD in the owner's time zone
// The calendar day before a YYYY-MM-DD day (plain date arithmetic, so daylight saving can't skip or repeat one).
export function dayBefore(day) {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d - 1)).toISOString().slice(0, 10);
}

// Robots, crawlers, link previews and headless browsers: not people.
const BOT = /bot|crawl|spider|slurp|preview|fetch|monitor|scan|curl|wget|python|java\/|go-http|axios|node-fetch|okhttp|headless|lighthouse|pingdom|uptime|facebookexternalhit|embedly|whatsapp|telegram|discord|skype|vkshare|bingpreview|petalbot|semrush|ahrefs|mj12|dotbot|yandex|baidu|bytespider|gptbot|chatgpt|claude|anthropic|perplexity|ccbot|applebot|duckduckbot|google-|googleother|feedfetcher|mediapartners/i;
export const isBot = (userAgent) => !userAgent || userAgent.length < 20 || BOT.test(userAgent);

export function deviceOf(userAgent = '') {
  if (/ipad|tablet|kindle|silk|playbook/i.test(userAgent) || (/android/i.test(userAgent) && !/mobile/i.test(userAgent))) return 'tablet';
  if (/mobi|iphone|ipod|android|phone/i.test(userAgent)) return 'phone';
  return 'desktop';
}

// Where a visit came from, as a short name: a search engine or social site by name, any other
// site by its address, or "direct". Campaign tags (?utm_source=) win when present.
const SOURCES = [
  [/(^|\.)google\./, 'google'], [/(^|\.)bing\.com$/, 'bing'], [/(^|\.)duckduckgo\.com$/, 'duckduckgo'],
  [/(^|\.)yahoo\./, 'yahoo'], [/(^|\.)ecosia\.org$/, 'ecosia'], [/(^|\.)brave\.com$/, 'brave'],
  [/(^|\.)pinterest\./, 'pinterest'], [/(^|\.)facebook\.com$|(^|\.)fb\.com$/, 'facebook'], [/(^|\.)instagram\.com$/, 'instagram'],
  [/(^|\.)reddit\.com$/, 'reddit'], [/(^|\.)(t\.co|twitter\.com|x\.com)$/, 'x'], [/(^|\.)linkedin\.com$|(^|\.)lnkd\.in$/, 'linkedin'],
  [/(^|\.)youtube\.com$/, 'youtube'], [/(^|\.)tiktok\.com$/, 'tiktok'], [/chatgpt\.com$|openai\.com$/, 'chatgpt'],
  [/(^|\.)perplexity\.ai$/, 'perplexity'], [/mail\.|outlook\./, 'email'],
];
export function sourceOf({ referrer = '', campaign = '', ownHost = '' } = {}) {
  const tag = String(campaign).toLowerCase().replace(/[^a-z0-9._-]/g, '').slice(0, 40);
  if (tag) return `tag:${tag}`;
  let host = '';
  try {
    host = new URL(String(referrer)).hostname.toLowerCase().replace(/^www\./, '');
  } catch {
    return 'direct';
  }
  if (!host || host === ownHost.replace(/^www\./, '') || host === 'localhost') return 'direct';
  for (const [pattern, name] of SOURCES) if (pattern.test(host)) return name;
  return KEY.test(host) ? host.slice(0, 60) : 'other';
}

export function createSiteStats({ collection, now = () => new Date(), random = () => randomBytes(16).toString('hex') }) {
  let salt = null; // { day, value }
  let cleaned = null;

  // Yesterday's salt and visitor codes are deleted once a new day starts. Until that has
  // worked, no visitor is counted today, so a failed delete is tried again on the next visit.
  const clean = async (day) => {
    if (cleaned === day) return;
    await collection.deleteMany({ kind: { $in: ['salt', 'v'] }, day: { $lt: day } });
    cleaned = day;
  };
  const saltFor = async (day) => {
    if (salt?.day === day) return salt.value;
    await clean(day);
    const doc = await collection.findOneAndUpdate(
      { _id: `${day}|salt` },
      { $setOnInsert: { day, kind: 'salt', value: random() } },
      { upsert: true, returnDocument: 'after' },
    );
    const value = typeof doc?.value === 'string' ? doc.value : doc?.value?.value; // driver versions differ on what they return
    if (typeof value !== 'string') throw new Error('No salt for today.');
    salt = { day, value };
    return value;
  };

  const stats = {
    async count(kind, key, by = 1) {
      if (!COUNT_KINDS.includes(kind) || !KEY.test(key)) return;
      const day = dayOf(now());
      await collection.updateOne({ _id: `${day}|${kind}|${key}` }, { $setOnInsert: { day, kind, key }, $inc: { n: by } }, { upsert: true });
    },

    // True the first time today this network address and browser are seen.
    async visitor(address, userAgent) {
      const day = dayOf(now());
      const code = createHash('sha256').update(`${await saltFor(day)}|${address}|${userAgent}`).digest('hex').slice(0, 32);
      try {
        await collection.insertOne({ _id: `${day}|v|${code}`, day, kind: 'v' });
        return true;
      } catch (error) {
        if (error?.code === 11000) return false; // already counted today
        throw error;
      }
    },

    // Every count from the last `days` days (today included), newest day first.
    async summary(days = 30) {
      const span = Math.min(Math.max(Math.floor(days) || 30, 1), MAX_SUMMARY_DAYS);
      const list = [dayOf(now())];
      while (list.length < span) list.push(dayBefore(list[list.length - 1]));
      const from = list[list.length - 1];
      const docs = await collection.find({ day: { $gte: from }, kind: { $in: COUNT_KINDS } }).limit(50000).toArray();
      return {
        zone: STATS_ZONE,
        days: list,
        counts: docs.map(({ day, kind, key, n }) => ({ day, kind, key, n })),
      };
    },
  };
  return stats;
}

export function connectSiteStats({ uri = process.env.MONGODB_URI } = {}) {
  if (!uri) return null;
  const collection = mongoClient(uri).db(DATABASE).collection(STATS);
  withIndex(collection, { day: 1 }, 'site stats days');
  return createSiteStats({ collection });
}
