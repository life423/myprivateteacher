import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { ChevronDown, ChevronUp, X } from 'lucide-react';

// Narrow screens have a compact, labelled opener. The sheet remains modeless: tutors
// can keep using the board beside it. Native buttons provide the complete interaction;
// opening or closing never depends on finding a drag handle or making a precise gesture.
const SHARE = { open: 0.5, full: 0.88 };
export const TABLET_SHARE = { open: 0.34, full: 0.88 };
// Leave a100px labelled Tools lane,208px video controls,12px gap and32px
// outer space exposed. Narrow landscape phones therefore get a smaller panel.
export const shortLandscapePanelWidth = (width) => Math.max(0, Math.min(320, width * 0.55, width - 352));
const GLIDE = 'transition-[height] duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none';

export function PanelSheet({ panels, active, state, onState, onTab, hidden, panelNodes, shares = SHARE, landscape = false, landscapeWidth = 320, reserveVideo = false, videoRoom = '23rem' }) {
  const slot = useRef(null);
  const bar = useRef(null);
  const trigger = useRef(null);
  const restoreFrame = useRef(null);
  const [barHeight, setBarHeight] = useState(56);
  const [landscapeTop, setLandscapeTop] = useState(0);
  const uid = useId();
  const open = state !== 'closed';
  const title = panels.length === 1 ? panels[0].label : 'Board materials';
  const bodyId = `${uid}-content`;
  const titleId = `${uid}-title`;
  useLayoutEffect(() => {
    const element = bar.current;
    if (!element) return undefined;
    const measure = () => { if (element.offsetHeight) setBarHeight(element.offsetHeight); };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  useLayoutEffect(() => {
    if (!landscape || !slot.current) return undefined;
    const element = slot.current;
    const room = element.previousElementSibling;
    const parent = element.parentElement;
    // Anchor below the actual header, rather than estimating its height. Keep
    // the collapsed bar's space reserved so the visible board does not resize.
    const measure = () => setLandscapeTop(Math.max(0, room.getBoundingClientRect().top - parent.getBoundingClientRect().top));
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(parent);
    observer.observe(room);
    return () => observer.disconnect();
  }, [landscape]);
  useEffect(() => () => cancelAnimationFrame(restoreFrame.current), []);
  const close = () => {
    onState('closed');
    cancelAnimationFrame(restoreFrame.current);
    restoreFrame.current = requestAnimationFrame(() => trigger.current?.focus({ preventScroll: true }));
  };
  const height = state === 'closed' ? `${barHeight}px` : `${shares[state] * 100}%`;
  return (
    <div ref={slot} data-panel-sheet-slot style={{
      height: landscape ? `${barHeight}px` : height,
      // Leave space for the header, alphabet, a compact call and the board footer.
      maxHeight: reserveVideo && !landscape ? `max(8rem, calc(100dvh - ${videoRoom}))` : undefined,
    }} className={`shrink-0 ${landscape ? '' : GLIDE} ${hidden ? 'hidden' : ''}`}>
    <section
      data-panel-sheet
      aria-labelledby={titleId}
      style={landscape && open ? { top: landscapeTop, bottom: 0, width: landscapeWidth } : { height: '100%' }}
      onKeyDown={(event) => {
        if (!open || event.defaultPrevented || event.key !== 'Escape' || event.target.closest?.('dialog, [role="dialog"], [role="menu"]')) return;
        event.preventDefault();
        close();
      }}
      className={`${landscape && open ? 'absolute right-0 rounded-l-2xl border-l' : 'relative rounded-t-2xl'} z-30 flex max-w-full flex-col overflow-hidden border-t border-slate-200 bg-white shadow-[0_-4px_16px_rgba(15,23,42,0.08)]`}
    >
      <div ref={bar} className='shrink-0'>
        <div className='flex min-h-14 items-center justify-between gap-2 px-3 py-1.5'>
          <h2 id={titleId} className='min-w-0 flex-1 text-sm font-bold text-slate-800'>
            <button
              ref={trigger}
              type='button'
              aria-expanded={open}
              aria-controls={bodyId}
              onClick={() => open ? close() : onState(window.innerHeight < 500 ? 'full' : 'open')}
              className='inline-flex min-h-11 max-w-full items-center gap-2 rounded-lg px-2 text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-violet-500'
            >
              <span className='truncate'>{title}</span>
              {!open && <ChevronUp className='h-4 w-4 shrink-0 text-violet-600' aria-hidden='true' />}
            </button>
          </h2>
          {open && <>
            {!landscape && <button
              type='button'
              aria-label={`${state === 'full' ? 'Reduce' : 'Expand'} ${title} panel`}
              aria-controls={bodyId}
              title={`${state === 'full' ? 'Reduce' : 'Expand'} panel`}
              onClick={() => onState(state === 'full' ? 'open' : 'full')}
              className='inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-violet-500'
            >
              {state === 'full' ? <ChevronDown className='h-5 w-5' aria-hidden='true' /> : <ChevronUp className='h-5 w-5' aria-hidden='true' />}
            </button>}
            <button
              type='button'
              aria-label={`Close ${title}`}
              onClick={close}
              className='inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-lg border border-slate-200 px-3 text-sm font-semibold text-slate-700 hover:bg-slate-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-violet-500'
            >
              <X className='h-4 w-4' aria-hidden='true' />
              Close
            </button>
          </>}
        </div>
        {open && panels.length > 1 && <div
          role='tablist'
          aria-label='Things for the board'
          className='mx-3 mb-2 grid gap-1 rounded-xl bg-slate-100 p-1'
          style={{ gridTemplateColumns: `repeat(${panels.length}, minmax(0, 1fr))` }}
        >
          {panels.map(({ id, label }) => (
            <button
              key={id}
              id={`${uid}-${id}-tab`}
              type='button'
              role='tab'
              aria-selected={active === id}
              aria-controls={`whiteboard-panel-${id}`}
              onClick={() => onTab(id)}
              className={`min-h-11 rounded-lg px-2 text-sm font-bold focus-visible:outline focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-violet-500 ${active === id ? 'bg-violet-600 text-white' : 'text-slate-700 hover:bg-white'}`}
            >
              {label}
            </button>
          ))}
        </div>}
      </div>
      {/* MaterialsWorkspace owns its content scroller; the sheet adds no competing one. */}
      <div id={bodyId} aria-hidden={!open} inert={open ? undefined : ''} className={`min-h-0 flex-1 px-3 pb-3 ${panels.length === 1 ? 'overflow-hidden' : 'overflow-y-auto'} [&_[data-workspace-heading]]:sr-only`}>
        {panels.map(({ id, label, content }) => (
          <div key={id} id={`whiteboard-panel-${id}`} role={panels.length > 1 ? 'tabpanel' : undefined} aria-label={panels.length > 1 ? label : undefined} aria-labelledby={panels.length > 1 ? `${uid}-${id}-tab` : undefined} tabIndex={-1} ref={(node) => { panelNodes.current[id] = node; }} className={id === active ? `${panels.length === 1 ? 'flex h-full min-h-0 flex-col ' : ''}outline-none` : 'hidden'}>
            {content}
          </div>
        ))}
      </div>
    </section>
    </div>
  );
}
