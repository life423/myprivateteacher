import { Trophy, SlidersHorizontal } from 'lucide-react';
import { PHONEME_ARTICULATION_CARDS, phonemeArticulationById } from '../../data/phonemeArticulation.js';
import { defaults, targetIds } from '../game/practice.js';

const title = 'flex min-h-11 cursor-pointer items-center gap-2 rounded-xl px-3 text-sm font-bold text-violet-800 hover:bg-violet-100';
const settings = [
  ['listen', 'Listen only', 'Hide the word until it’s solved.'],
  ['extras', 'Extra tile', 'Add one sound to leave out.'],
  ['mouth', 'Mouth pictures', 'Show how to form each sound.'],
  ['adaptive', 'Adaptive practice', 'Prioritize sounds missed on a check.'],
];

export function Practice({ game }) {
  const options = { ...defaults, ...game.state.options };
  const counts = new Map();
  for (const word of Object.values(game.bank.words).flat()) {
    for (const id of new Set(targetIds(word))) counts.set(id, (counts.get(id) || 0) + 1);
  }
  const focus = phonemeArticulationById(options.focus);
  return (
    <details className="group w-full min-w-0 rounded-xl bg-violet-50">
      <summary className={title}>
        <SlidersHorizontal aria-hidden="true" className="h-4 w-4 shrink-0" />
        {focus ? focus.title : 'Practice'}
        <span aria-hidden="true" className="ml-auto group-open:rotate-180">⌄</span>
      </summary>
      <div className="grid min-w-0 gap-2 px-3 pb-3 text-sm">
        <label className="font-semibold text-slate-800 min-w-0">Focus sound
          <select value={options.focus} onChange={e => game.configure({ focus: e.target.value })}
            className="mt-1 block min-h-11 w-full min-w-0 rounded-lg border border-violet-200 bg-white px-2 text-base">
            <option value="">All in level {game.state.level}</option>
            {PHONEME_ARTICULATION_CARDS.filter(c => counts.has(c.id)).map(c =>
              <option key={c.id} value={c.id}>{c.title} · {c.keyword} ({counts.get(c.id)})</option>)}
          </select>
        </label>
        <p className="text-xs text-slate-600">A focus sound draws words from every level.</p>
        {settings.map(([id, name, hint]) => (
          <label key={id} className="flex min-h-11 cursor-pointer items-center gap-3">
            <input type="checkbox" checked={options[id]} onChange={e => game.configure({ [id]: e.target.checked })}
              aria-label={name} className="size-5 shrink-0 accent-violet-700" />
            <span><strong className="block text-slate-800">{name}</strong><span className="text-xs text-slate-600">{hint}</span></span>
          </label>
        ))}
      </div>
    </details>
  );
}

export function PracticeReport({ report, last = false }) {
  if (!report) return null;
  const misses = Object.entries(report.sounds).filter(([, entry]) => entry.misses)
    .sort((a, b) => b[1].need - a[1].need || b[1].misses - a[1].misses);
  return (
    <details className="group w-full min-w-0 rounded-xl bg-slate-50">
      <summary className={title}>
        <Trophy aria-hidden="true" className="h-4 w-4 shrink-0" />
        {last ? 'Last Phoneme Pop' : 'Progress'}
        <span className="ml-auto text-slate-600">{report.solved} solved</span>
      </summary>
      <div className="grid gap-2 px-3 pb-3 text-sm text-slate-700">
        <p>{report.first} first try · {report.helped} with help · {report.retries} incorrect checks</p>
        {misses.length ? <>
          <strong>Sounds missed on checks</strong>
          <ul className="space-y-2">
            {misses.map(([id, { misses: count, need }]) => {
              const card = phonemeArticulationById(id);
              return <li key={id} className="flex items-baseline justify-between gap-1">
                <span>{card?.title ?? id} · {card?.keyword} ×{count}</span>
                <span className={need ? 'text-amber-800' : 'text-emerald-700'}>{need ? 'Review' : 'Recovered'}</span>
              </li>;
            })}
          </ul>
        </> : <p>Missed sounds will appear here after a full check.</p>}
        <p className="text-xs text-slate-500">This game only. First try excludes teacher help and retries.</p>
      </div>
    </details>
  );
}
