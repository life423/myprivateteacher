import { useEffect, useRef, useState } from 'react';
import { BookOpen, Check, Star, X } from 'lucide-react';
import { TILE_COLORS } from '../../../shared/tileColors.js';

function Thumb({ item, loadImage }) {
  const [src, setSrc] = useState(null);
  useEffect(() => {
    let live = true;
    setSrc(null);
    if (item.card && loadImage) Promise.resolve().then(() => loadImage(item.card.id)).then((value) => { if (live) setSrc(value); }).catch(() => {});
    return () => { live = false; };
  }, [item.card?.id, loadImage]); // eslint-disable-line react-hooks/exhaustive-deps
  if (item.tiles) return <span className='flex items-center gap-0.5'>{item.tiles.slice(0, 3).map((tile, index) => <span key={index}
    style={{ background: TILE_COLORS[tile.tone].fill, borderColor: TILE_COLORS[tile.tone].edge }}
    className='inline-flex h-6 min-w-6 items-center justify-center rounded border border-b-2 px-0.5 text-[11px] font-semibold text-slate-900'>{tile.text}</span>)}</span>;
  if (item.card) return src ? <img src={src} alt='' draggable={false} className='h-full w-full object-contain' /> : <span className='h-full w-full animate-pulse bg-slate-100' />;
  return <span className='px-1 text-center text-[11px] font-bold leading-tight text-violet-700'>{item.detail}</span>;
}

// The lesson's next steps and starred cards, pinned above every category: one tap each.
export default function ThisLessonRow({ items = [], title, progress, lesson, lessonTrigger, loadImage, dock, note, onClosePlan }) {
  const bottom = dock === 'bottom';
  const list = useRef(null);
  const currentKey = items.find((item) => item.current)?.key;
  // Keep the current step in view as the lesson moves on.
  useEffect(() => {
    const node = currentKey && list.current?.querySelector('[aria-current="step"]');
    if (node) list.current.scrollTo({ left: Math.max(0, node.parentElement.offsetLeft - 4), behavior: 'smooth' });
  }, [currentKey]);
  return <section data-this-lesson-row aria-label='This lesson' className={`shrink-0 rounded-2xl border border-slate-200 bg-white ${bottom ? 'p-2' : 'px-3 py-2'}`}>
    <div className='mb-1.5 flex min-w-0 items-center gap-2'>
      <h3 className='shrink-0 text-xs font-bold uppercase tracking-wide text-slate-500'>This lesson</h3>
      {title && <span className='min-w-0 truncate text-xs text-slate-600'>{title}</span>}
      {progress && <span className='shrink-0 rounded-md bg-violet-50 px-1.5 py-0.5 text-[11px] font-bold text-violet-700'>{progress}</span>}
      {lesson && <button type='button' ref={lessonTrigger} data-dock-lesson onClick={lesson.onOpen} title={lesson.detail || 'Create or open a lesson plan'}
        className='ml-auto inline-flex min-h-9 shrink-0 items-center gap-1 rounded-lg px-2 text-xs font-semibold text-violet-700 hover:bg-violet-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-violet-500'>
        <BookOpen className='h-3.5 w-3.5' aria-hidden='true' />{lesson.label}</button>}
      {onClosePlan && <button type='button' data-close-plan onClick={onClosePlan} title='Close this lesson plan. What is on the board stays.'
        className={`${lesson ? '' : 'ml-auto '}inline-flex min-h-9 shrink-0 items-center gap-1 rounded-lg border border-slate-200 px-2 text-xs font-semibold text-slate-700 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-violet-500`}>
        <X className='h-3.5 w-3.5' aria-hidden='true' />Close plan</button>}
    </div>
    {items.length ? <ul ref={list} aria-label='This lesson items' className='-mx-1 flex select-none gap-1.5 overflow-x-auto px-1 pb-1 [scrollbar-width:thin] [-webkit-touch-callout:none]'>
      {items.map((item) => <li key={item.key} className='shrink-0'>
        <button type='button' onClick={item.onClick} disabled={item.disabled} aria-current={item.current ? 'step' : undefined} aria-label={item.aria || item.label} title={item.aria || item.label} data-lesson-item={item.kind}
          className={`relative flex w-[5.5rem] flex-col items-stretch gap-1 rounded-xl border p-1 text-left transition-colors duration-150 motion-reduce:transition-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-violet-500 disabled:cursor-not-allowed disabled:opacity-50 ${item.current ? 'border-violet-500 bg-violet-50 ring-2 ring-violet-100' : 'border-slate-200 bg-white hover:border-violet-300 hover:bg-violet-50'}`}>
          {item.number != null && <span className={`absolute left-1 top-1 z-10 flex h-[18px] min-w-[18px] items-center justify-center rounded-full px-1 text-[10px] font-bold ${item.done ? 'bg-emerald-600 text-white' : 'bg-violet-600 text-white'}`}>{item.done ? <Check className='h-3 w-3' aria-hidden='true' /> : item.number}</span>}
          {item.starred && <Star className='absolute right-1 top-1 z-10 h-3.5 w-3.5 fill-amber-400 text-amber-500' aria-hidden='true' />}
          <span className={`flex items-center justify-center overflow-hidden rounded-lg bg-slate-50 ${bottom ? 'h-9' : 'h-11'}`}><Thumb item={item} loadImage={loadImage} /></span>
          <span className='block truncate text-[11px] font-semibold leading-4 text-slate-800'>{item.label}</span>
        </button>
      </li>)}
    </ul> : <p className='text-xs leading-5 text-slate-500'>Open a lesson plan, or star cards, to pin them here.</p>}
    {note && <p role='status' className='mt-1 text-xs font-semibold text-amber-700'>{note}</p>}
  </section>;
}
