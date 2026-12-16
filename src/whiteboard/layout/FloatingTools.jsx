import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { Pencil, X } from 'lucide-react';

// The drawing tools on narrower screens: a labelled Tools button that opens the tool rail.
export function FloatingTools({ tools, focus, docked = false, onOpen }) {
  // Open by default on tablets; closed on a phone held sideways, where it would cover the short board
  const [open, setOpen] = useState(() => window.innerWidth >= 640 && window.innerHeight >= 500);
  const trigger = useRef(null);
  const panel = useRef(null);
  const openedByUser = useRef(false);
  const id = useId();
  const close = () => {
    setOpen(false);
    requestAnimationFrame(() => trigger.current?.focus());
  };
  useEffect(() => {
    if (focus) setOpen(false);
  }, [focus]);
  useEffect(() => {
    if (!open) return undefined;
    const escape = (event) => {
      if (event.key === 'Escape' && !event.target.closest?.('dialog, [role="dialog"], [role="menu"]')) {
        event.preventDefault();
        close();
      }
    };
    if (openedByUser.current) panel.current?.querySelector('button')?.focus({ preventScroll: true });
    document.addEventListener('keydown', escape);
    return () => document.removeEventListener('keydown', escape);
  }, [open]);
  return (
    <div data-floating-tools style={docked ? { minWidth: 100 } : undefined} className={`pointer-events-none z-40 flex flex-col items-start gap-2 ${docked ? 'relative h-full min-w-0 flex-1' : 'absolute bottom-[calc(var(--board-footer-height,0px)+0.75rem)] left-3 max-h-[calc(100%-var(--board-footer-height,0px)-1.5rem)] max-w-[calc(100%-1.5rem)] landscape:bottom-auto landscape:top-3'}`}>
      <button
        ref={trigger}
        type='button'
        aria-expanded={open}
        aria-controls={id}
        aria-label='Show drawing tools'
        title='Show drawing tools'
        onClick={() => {
          openedByUser.current = true;
          onOpen?.();
          setOpen((was) => !was);
        }}
        className={`pointer-events-auto flex h-12 shrink-0 items-center gap-2 rounded-full bg-violet-600 px-4 text-sm font-bold text-white shadow-lg hover:bg-violet-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-500 ${open ? 'hidden' : ''}`}
      >
        <Pencil className='h-5 w-5' aria-hidden='true' />
        Tools
      </button>
      {/* Held upright, the tools sit in a grid that wraps, so every button stays on the screen */}
      {open && (
        <section data-floating-tool-panel ref={panel} id={id} aria-label='Drawing tools' className='pointer-events-auto flex w-full max-h-full max-w-full flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl portrait:w-56'>
          <header className='flex shrink-0 items-center justify-between gap-1 border-b border-slate-100 pl-2 pr-1'>
            <h2 className='min-w-0 truncate text-sm font-bold text-slate-800'>{docked ? 'Tools' : 'Drawing tools'}</h2>
            <button type='button' onClick={close} aria-label='Close drawing tools' className='inline-flex h-11 min-w-11 items-center justify-center rounded-xl text-slate-600 hover:bg-slate-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-violet-500'>
              <X className='h-5 w-5' aria-hidden='true' />
            </button>
          </header>
          <div className={`min-h-0 overflow-y-auto portrait:[&_nav]:grid portrait:[&_nav]:grid-cols-3 portrait:[&_nav]:gap-1 portrait:[&_nav>button]:w-full landscape:[&_nav]:flex-row landscape:[&_nav]:flex-wrap [&_nav]:w-full [&_nav]:rounded-none [&_nav]:shadow-none ${docked ? '[&_nav>button]:w-12' : ''}`}>
            {tools}
          </div>
        </section>
      )}
    </div>
  );
}

// The lane excludes the footer, Materials and the tool palette. Re-clamp a
// moved window whenever the available lane or the call controls change size.
export function FloatingVideo({ children, docked = false }) {
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const box = useRef(null);
  const drag = useRef(null);
  const bounds = useRef(null);
  useLayoutEffect(() => {
    drag.current = null;
    const player = box.current;
    const lane = player.parentElement;
    const measure = () => {
      const minX = Math.min(0, player.offsetWidth - lane.clientWidth);
      const maxY = Math.max(0, lane.clientHeight - player.offsetHeight);
      bounds.current = (x, y) => ({
        x: Math.max(minX, Math.min(x, 0)),
        y: Math.min(maxY, Math.max(y, 0)),
      });
      setOffset(({ x, y }) => docked ? { x: 0, y: 0 } : bounds.current(x, y));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(lane);
    observer.observe(player);
    // A quick drag can be interpreted as a fling, consuming the next tap.
    // Claim touches on the draggable surface only. Buttons keep native taps.
    const claimDrag = event => {
      if (!docked && event.cancelable && !event.target.closest('button')) event.preventDefault();
    };
    player.addEventListener('touchstart', claimDrag, { passive: false });
    return () => {
      player.removeEventListener('touchstart', claimDrag);
      observer.disconnect();
    };
  }, [docked]);
  const onDown = (event) => {
    if (docked || event.target.closest('button')) return;
    drag.current = { id: event.pointerId, x: event.clientX - offset.x, y: event.clientY - offset.y };
    event.currentTarget.setPointerCapture(event.pointerId);
  };
  const onMove = (event) => {
    const d = drag.current;
    if (!d || d.id !== event.pointerId) return;
    setOffset(bounds.current(event.clientX - d.x, event.clientY - d.y));
  };
  const onUp = () => {
    drag.current = null;
  };
  return (
    <div data-video-boundary className={docked ? 'relative h-full w-48 shrink-0 sm:w-52' : 'video-lane absolute z-20 pointer-events-none'}>
      <div
        ref={box}
        style={{ transform: `translate(${offset.x}px, ${offset.y}px)` }}
        className="pointer-events-auto absolute right-0 top-0 w-48 max-w-full touch-none sm:w-52"
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
      >
        {children}
      </div>
    </div>
  );
}
