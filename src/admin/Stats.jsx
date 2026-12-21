import { useEffect, useMemo, useState } from 'react';
import { FREE_RESOURCES } from '../../shared/freeResources.js';
import { api } from './api.js';

// The site's own visitor counts (server/stats/siteStats.js): visitors, page views, free resource
// downloads, tool use, where visitors came from, and the path from a visit to a lesson. Counts
// only: no cookies, no IP addresses, nothing about students, and signed-in tutors aren't counted.

const RANGES = [[7, '7 days'], [30, '30 days'], [90, '90 days'], [365, 'Year']];
const TITLES = Object.fromEntries(FREE_RESOURCES.map((r) => [r.id, r.title]));
const SOURCE_NAMES = { direct: 'Direct or unknown', google: 'Google', bing: 'Bing', duckduckgo: 'DuckDuckGo', yahoo: 'Yahoo', pinterest: 'Pinterest', facebook: 'Facebook', instagram: 'Instagram', reddit: 'Reddit', x: 'X (Twitter)', linkedin: 'LinkedIn', youtube: 'YouTube', tiktok: 'TikTok', chatgpt: 'ChatGPT', perplexity: 'Perplexity', email: 'Email', other: 'Other sites' };
const DEVICE_NAMES = { phone: 'Phone', tablet: 'Tablet', desktop: 'Computer' };
const pageName = (key) => (key === 'home' ? 'Home' : `/${key}`);
const sourceName = (key) => (key.startsWith('tag:') ? `Your link: ${key.slice(4)}` : SOURCE_NAMES[key] || key);
const number = (n) => n.toLocaleString('en-US');
const shortDay = (day) => new Date(`${day}T12:00:00`).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

// Totals by kind and key, and per day, from the server's counts.
export function tally({ days = [], counts = [], signups = {} }) {
  const by = {};
  const daily = Object.fromEntries(days.map((d) => [d, { visitors: 0, views: 0, downloads: 0 }]));
  for (const { day, kind, key, n } of counts) {
    by[kind] ??= {};
    by[kind][key] = (by[kind][key] || 0) + n;
    const row = daily[day];
    if (!row) continue;
    if (kind === 'visitors') row.visitors += n;
    if (kind === 'view') row.views += n;
    if (kind === 'download') row.downloads += n;
  }
  const sum = (kind, keep = () => true) => Object.entries(by[kind] || {}).reduce((t, [k, n]) => (keep(k) ? t + n : t), 0);
  const sorted = (kind, keep = () => true) => Object.entries(by[kind] || {}).filter(([k]) => keep(k)).sort((a, b) => b[1] - a[1]);
  return {
    visitors: sum('visitors'),
    views: sum('view'),
    downloads: sum('download'),
    previews: sum('event', (k) => k.startsWith('preview:')),
    toolUses: sum('event', (k) => k.startsWith('tool-use:')),
    startClicks: by.event?.['start-click'] || 0,
    studentClicks: by.event?.['student-click'] || 0,
    signups: Object.values(signups).reduce((t, n) => t + n, 0),
    lessons: by.lesson?.started || 0,
    studentJoins: by.lesson?.['student-joined'] || 0,
    downloadsBy: FREE_RESOURCES.filter((r) => r.kind === 'pdf').map((r) => [r.id, by.event?.[`preview:${r.id}`] || 0, by.download?.[r.id] || 0]).sort((a, b) => b[2] - a[2] || b[1] - a[1]),
    toolsBy: FREE_RESOURCES.filter((r) => r.kind === 'tool').map((r) => [r.id, by.view?.[r.path.slice(1)] || 0, by.event?.[`tool-use:${r.id}`] || 0]),
    pages: sorted('view'),
    sources: sorted('source'),
    devices: sorted('device'),
    daily: [...days].reverse().map((day) => ({ day, ...daily[day] })),
  };
}

export default function Stats() {
  const [days, setDays] = useState(30);
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  useEffect(() => {
    let live = true;
    setData(null);
    setError(null);
    api('GET', `/stats?days=${days}`).then((r) => {
      if (!live) return;
      if (r.ok) setData(r.data);
      else setError(r.error);
    });
    return () => { live = false; };
  }, [days]);
  const t = useMemo(() => (data ? tally(data) : null), [data]);

  return (
    <section aria-labelledby='stats-heading' className='grid grid-cols-[minmax(0,1fr)] gap-5'>
      <div className='flex flex-wrap items-end justify-between gap-3'>
        <div>
          <h2 id='stats-heading' className='text-lg font-bold text-slate-900'>Site traffic</h2>
          <p className='mt-1 max-w-xl text-sm leading-6 text-slate-600'>Visitors to the public pages, free resource downloads and tool use. Signed-in tutors (including you) and robots aren’t counted. Days are Central time.</p>
        </div>
        <div role='group' aria-label='Time range' className='flex gap-1 rounded-xl bg-slate-200/60 p-1'>
          {RANGES.map(([n, label]) => (
            <button key={n} type='button' aria-pressed={days === n} onClick={() => setDays(n)} className={`min-h-10 rounded-lg px-3 text-sm font-bold focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-500 ${days === n ? 'bg-white text-slate-900 shadow' : 'text-slate-600 hover:text-slate-900'}`}>{label}</button>
          ))}
        </div>
      </div>
      {error && <p role='status' className='rounded-xl bg-rose-50 px-3 py-2 text-sm font-semibold text-rose-800'>{error}</p>}
      {!t && !error && <p className='text-sm text-slate-500'>Loading…</p>}
      {t && (
        <>
          <dl className='grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6'>
            {[
              ['Visitors', t.visitors, 'unique per day, added up'],
              ['Page views', t.views, null],
              ['PDF downloads', t.downloads, `${number(t.previews)} previews read on the site`],
              ['Tool uses', t.toolUses, 'calculators and generator'],
              ['Start teaching clicks', t.startClicks, null],
              ['New tutors', t.signups, 'signed up with Google'],
            ].map(([label, value, sub]) => (
              <div key={label} className='rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200'>
                <dt className='text-sm text-slate-500'>{label}</dt>
                <dd className='mt-1 text-2xl font-extrabold tabular-nums text-slate-900'>{number(value)}</dd>
                {sub && <p className='mt-1 text-xs text-slate-500'>{sub}</p>}
              </div>
            ))}
          </dl>
          <DailyChart rows={t.daily} />
          <div className='grid gap-4 lg:grid-cols-2'>
            <Table title='Free PDFs' head={['Resource', 'Previewed', 'Downloaded']} rows={t.downloadsBy.map(([id, previewed, n]) => [TITLES[id] || id, previewed, n])} />
            <Table title='Free tools' head={['Tool', 'Opened', 'Used']} rows={t.toolsBy.map(([id, opened, used]) => [TITLES[id] || id, opened, used])} />
            <Table title='Where visitors came from' head={['Source', 'Visits']} rows={t.sources.map(([k, n]) => [sourceName(k), n])} empty='No visits yet.' note={<>Add <code className='whitespace-nowrap'>?utm_source=name</code> to links you share (for example <code className='whitespace-nowrap'>?utm_source=pinterest</code>) to see them here by name.</>} />
            <Table title='Top pages' head={['Page', 'Views']} rows={t.pages.slice(0, 15).map(([k, n]) => [pageName(k), n])} empty='No page views yet.' />
            <Table title='From visit to lesson' head={['Step', 'Count']} rows={[
              ['Visitors', t.visitors],
              ['Clicked Start teaching', t.startClicks],
              ['New tutors signed up', t.signups],
              ['Lessons started', t.lessons],
              ['Students joined a lesson', t.studentJoins],
              ['Clicked I’m a student', t.studentClicks],
            ]} note='Lessons and student joins count every lesson, including yours. Only the number is kept.' />
            <Table title='Devices' head={['Device', 'Visitors']} rows={t.devices.map(([k, n]) => [DEVICE_NAMES[k] || k, n])} empty='No visitors yet.' />
          </div>
          <p className='text-sm leading-6 text-slate-600'>Which Google searches bring people here is in <a href='https://search.google.com/search-console?resource_id=sc-domain:myprivateteacher.com' target='_blank' rel='noopener noreferrer' className='font-semibold text-violet-700 hover:underline'>Google Search Console</a>.</p>
        </>
      )}
    </section>
  );
}

// Visitors per day: one bar per day, the number on hover or focus, and the same numbers as a
// table for screen readers.
function DailyChart({ rows }) {
  const [hover, setHover] = useState(null);
  const max = Math.max(1, ...rows.map((r) => r.visitors));
  const shown = hover ?? rows[rows.length - 1];
  return (
    <figure className='rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200 sm:p-5'>
      <figcaption className='flex flex-wrap items-baseline justify-between gap-2'>
        <span className='font-bold text-slate-900'>Visitors per day</span>
        {shown && <span className='text-sm tabular-nums text-slate-600'>{shortDay(shown.day)}: <strong className='text-slate-900'>{number(shown.visitors)}</strong> visitors · {number(shown.views)} views · {number(shown.downloads)} downloads</span>}
      </figcaption>
      <div className='relative mt-4 h-40' aria-hidden='true' onPointerLeave={() => setHover(null)}>
        <div className='absolute inset-x-0 top-0 border-t border-dashed border-slate-200' />
        <span className='absolute -top-2.5 left-0 bg-white pr-1 text-xs tabular-nums text-slate-500'>{number(max)}</span>
        <div className='absolute inset-0 flex items-end gap-[2px] border-b border-slate-300'>
          {rows.map((r) => (
            <div key={r.day} className='flex h-full min-w-0 flex-1 items-end' onPointerEnter={() => setHover(r)}>
              <div className={`w-full rounded-t-[4px] ${hover?.day === r.day ? 'bg-violet-800' : 'bg-violet-600'}`} style={{ height: `${(r.visitors / max) * 100}%`, minHeight: r.visitors ? 2 : 0 }} />
            </div>
          ))}
        </div>
      </div>
      <div className='mt-1 flex justify-between text-xs text-slate-500' aria-hidden='true'>
        <span>{rows[0] && shortDay(rows[0].day)}</span>
        <span>{rows.at(-1) && shortDay(rows.at(-1).day)}</span>
      </div>
      <table className='sr-only'>
        <caption>Visitors, page views and downloads per day</caption>
        <thead><tr><th>Day</th><th>Visitors</th><th>Views</th><th>Downloads</th></tr></thead>
        <tbody>{rows.map((r) => <tr key={r.day}><td>{r.day}</td><td>{r.visitors}</td><td>{r.views}</td><td>{r.downloads}</td></tr>)}</tbody>
      </table>
    </figure>
  );
}

function Table({ title, head, rows, empty = 'Nothing yet.', note = null }) {
  return (
    <div className='rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200 sm:p-5'>
      <h3 className='font-bold text-slate-900'>{title}</h3>
      {rows.length ? (
        <table className='mt-3 w-full text-sm'>
          <thead>
            <tr className='text-left text-slate-500'>{head.map((h, i) => <th key={h} scope='col' className={`pb-2 font-semibold ${i ? 'text-right' : ''}`}>{h}</th>)}</tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row[0]} className='border-t border-slate-100'>
                {row.map((cell, i) => (i ? <td key={i} className='py-2 pl-3 text-right tabular-nums font-semibold text-slate-900'>{number(cell)}</td> : <th key={i} scope='row' className='py-2 text-left font-normal text-slate-700'>{cell}</th>))}
              </tr>
            ))}
          </tbody>
        </table>
      ) : <p className='mt-3 text-sm text-slate-500'>{empty}</p>}
      {note && <p className='mt-3 text-xs leading-5 text-slate-500'>{note}</p>}
    </div>
  );
}
