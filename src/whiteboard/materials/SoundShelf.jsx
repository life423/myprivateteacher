import { useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { TILE_COLORS } from '../../../shared/tileColors.js';
import { SOUND_GROUPS, cardMatchesSound, needsKeyword, soundById, soundsMatching } from './soundShelf.js';

const KEY = 'mpt.teacher.sound';
const remembered = () => { try { return soundById(sessionStorage.getItem(KEY))?.id || null; } catch { return null; } };
const remember = (id) => { try { if (id) sessionStorage.setItem(KEY, id); else sessionStorage.removeItem(KEY); } catch { /* private mode */ } };

function Tile({ item, onChoose, large = false }) {
  const colors = TILE_COLORS[item.tone];
  const keyword = needsKeyword(item);
  return <button type='button' onClick={onChoose ? () => onChoose(item.id) : undefined} tabIndex={onChoose ? undefined : -1} aria-hidden={onChoose ? undefined : true}
    aria-label={onChoose ? `${item.title}${item.keyword ? `, as in ${item.keyword}` : ''}` : undefined} data-sound={item.id}
    style={{ background: colors.fill, borderColor: colors.edge }}
    className={`inline-flex shrink-0 flex-col items-center justify-center rounded-lg border border-b-4 font-semibold leading-none text-slate-900 ${large ? 'h-12 min-w-12 px-2 text-xl' : 'h-11 min-w-11 px-1.5 text-lg'} ${onChoose ? 'transition-transform duration-100 hover:-translate-y-0.5 active:translate-y-0 motion-reduce:transition-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-500' : 'pointer-events-none'}`}>
    <span>{item.label}</span>
    {keyword && <span className='mt-0.5 text-[10px] font-medium text-slate-600'>{item.keyword}</span>}
  </button>;
}

// Sound first: pick a sound, then the mouth card for it, placed as mouth, diagram, both or card.
export default function SoundShelf({ query = '', renderCards, renderSearch }) {
  const [chosen, setChosen] = useState(remembered);
  const choose = (id) => { setChosen(id); remember(id); };
  const item = soundById(chosen);
  if (item && !query.trim()) return <div data-sound-shelf={item.id} className='flex min-w-0 flex-col gap-2'>
    <div className='flex min-w-0 items-center gap-2'>
      <button type='button' onClick={() => choose(null)} className='inline-flex min-h-11 shrink-0 items-center gap-1 rounded-lg px-2 text-sm font-semibold text-violet-700 hover:bg-violet-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-violet-500'><ArrowLeft className='h-4 w-4' aria-hidden='true' />All sounds</button>
      <Tile item={item} large />
      <p className='min-w-0 truncate text-sm font-semibold text-slate-800'>{item.title}{item.keyword && <span className='font-normal text-slate-500'> · as in {item.keyword}</span>}</p>
    </div>
    {renderCards((card) => cardMatchesSound(card, item), `No mouth card for ${item.title} yet.`)}
  </div>;
  const matches = query.trim() ? new Set(soundsMatching(query).map((sound) => sound.id)) : null;
  const groups = SOUND_GROUPS.map((group) => ({ ...group, sounds: matches ? group.sounds.filter((sound) => matches.has(sound.id)) : group.sounds })).filter((group) => group.sounds.length);
  if (!groups.length) return renderSearch(query);
  return <div data-sound-shelf='' className='flex min-w-0 flex-col gap-3'>
    {groups.map((group) => <section key={group.id} aria-label={group.label} className='min-w-0'>
      <h3 className='mb-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500'>{group.label}</h3>
      <div className='flex flex-wrap gap-1.5'>{group.sounds.map((sound) => <Tile key={sound.id} item={sound} onChoose={choose} />)}</div>
    </section>)}
  </div>;
}
