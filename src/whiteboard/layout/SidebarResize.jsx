import { useEffect, useRef, useState } from 'react';
import { GripVertical } from 'lucide-react';

const LESSON = { key: 'mpt.teacher.sidebarWidth', minimum: 256, initial: 280, limit: () => 480, share: 0.35, board: 736 };
// A worksheet open beside the board (tutor only) gets its own, wider remembered width,
// so reading a page never changes the teacher's usual sidebar.
export const WORKSHEET_SIDEBAR = { key: 'mpt.teacher.worksheetSidebarWidth', minimum: 360, initial: viewport => Math.round(viewport * 0.42), limit: () => 960, share: 0.6, board: 560 };
const minimum = LESSON.minimum;
const initial = LESSON.initial;

// Only this teacher's browser knows the width. Clamping a small window
// must not replace the teacher's preference for a larger screen.
export function useSidebarWidth(enabled, viewport, size = LESSON) {
  const start = typeof size.initial === 'function' ? size.initial(viewport) : size.initial;
  const [preferred, setPreferred] = useState(() => {
    if (enabled) {
      try {
        const saved = Number(localStorage.getItem(size.key));
        if (saved >= size.minimum && saved <= size.limit()) return saved;
      } catch { /* Storage is optional. */ }
    }
    return start;
  });
  const maximum = Math.max(size.minimum, Math.min(size.limit(), Math.floor(viewport * size.share), viewport - size.board));
  const clamp = value => Math.round(Math.max(size.minimum, Math.min(maximum, value)));
  const change = (value, save = true) => {
    const width = clamp(value);
    setPreferred(width);
    if (save) {
      try { localStorage.setItem(size.key, String(width)); } catch { /* Private browsing. */ }
    }
  };
  return { width: clamp(preferred), minimum: size.minimum, initial: start, maximum, change };
}

export default function SidebarResize({ width, maximum, change, minimum: low = minimum, initial: reset = initial, label = 'Resize lesson sidebar' }) {
  const drag = useRef(null);
  const handle = useRef(null);
  const [open, setOpen] = useState(false);
  const [moving, setMoving] = useState(false);
  const choose = value => {
    change(value);
    setOpen(false);
    handle.current.focus({ preventScroll: true });
  };
  useEffect(() => {
    if (!open) return;
    const outside = event => {
      if (!handle.current?.parentElement.contains(event.target)) setOpen(false);
    };
    document.addEventListener('pointerdown', outside);
    document.addEventListener('focusin', outside);
    return () => {
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('focusin', outside);
    };
  }, [open]);

  const finish = event => {
    const start = drag.current;
    if (!start || event.pointerId !== start.id) return;
    drag.current = null;
    setMoving(false);
    if (event.type !== 'pointerup') change(start.width, false);
    else if (start.moved) change(start.width + start.x - event.clientX);
    else setOpen(was => !was);
  };
  return <div className="sidebar-grip absolute top-1/2 z-20 -translate-y-1/2"
    onKeyDown={event => {
      if (event.key === 'Escape' && open) {
        event.stopPropagation();
        setOpen(false);
        handle.current.focus();
      }
    }}>
    <div ref={handle} role="separator" tabIndex={0} aria-label={label} aria-orientation="vertical"
      aria-valuemin={low} aria-valuemax={maximum} aria-valuenow={width} aria-valuetext={width + ' pixels'}
      aria-controls="lesson-sidebar" aria-expanded={open}
      title="Drag to resize, click for sizes or double-click to reset"
      className={`flex h-20 w-full cursor-col-resize touch-none select-none items-center justify-center rounded-xl outline-offset-1 hover:bg-violet-100 hover:text-violet-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-violet-600 ${moving || open ? 'bg-violet-100 text-violet-800' : 'text-slate-600'}`}
      onKeyDown={event => {
        const step = event.shiftKey ? 32 : 8;
        const sizes = { ArrowLeft: width + step, ArrowRight: width - step, Home: low, End: maximum };
        if (event.key === 'Enter' || event.key === ' ') setOpen(was => !was);
        else if (Object.hasOwn(sizes, event.key)) choose(sizes[event.key]);
        else return;
        event.preventDefault();
        event.stopPropagation();
      }}
      onPointerDown={event => {
        if (!event.isPrimary || event.button !== 0) return;
        drag.current = { id: event.pointerId, x: event.clientX, width };
        event.currentTarget.setPointerCapture(event.pointerId);
      }}
      onPointerMove={event => {
        const start = drag.current;
        if (!start || event.pointerId !== start.id) return;
        const delta = start.x - event.clientX;
        if (!start.moved && Math.abs(delta) < 4) return;
        start.moved = true;
        setOpen(false);
        setMoving(true);
        change(start.width + delta, false);
      }}
      onPointerUp={finish} onPointerCancel={finish} onLostPointerCapture={finish}
      onDoubleClick={() => choose(reset)}>
      <GripVertical size={18} aria-hidden="true" />
    </div>
    {open && <div role="group" aria-label="Sidebar width" className="absolute left-full top-1/2 ml-1 w-36 -translate-y-1/2 rounded-xl border border-slate-200 bg-white p-1 shadow-lg">
      {[[low, 'Narrow'], [reset, 'Default'], [maximum, 'Wide']].map(([size, label]) =>
        <button key={label} type="button" onClick={() => choose(size)}
          className="block min-h-11 w-full rounded-lg px-3 text-left text-sm font-semibold text-slate-800 hover:bg-violet-50 focus-visible:outline-violet-600">{label}</button>)}
    </div>}
  </div>;
}
