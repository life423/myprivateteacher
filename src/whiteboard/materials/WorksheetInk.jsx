import { useEffect, useRef, useState } from 'react';
import { HIGHLIGHT, HIGHLIGHT_OPACITY, INK } from '../stage/board.js';

// Writing on a worksheet page. Both people can write: the tutor always, the student while
// their tools are on. The rail's Draw and Erase choose the tool. An Apple Pencil (or any pen)
// writes even in Select mode, and once a pen has been used, fingers scroll instead of write,
// like a note-taking app. Points are fractions of the page's width, so ink stays on the same
// words on every screen, at every zoom and scroll position.
const MIN_STEP = 0.0015;
const ERASE_REACH = 0.015;
const newId = () => `k${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;

function near(stroke, x, y) {
  const { pts } = stroke;
  for (let i = 0; i < pts.length; i += 2) if (Math.hypot(pts[i] - x, pts[i + 1] - y) < ERASE_REACH) return true;
  for (let i = 2; i < pts.length; i += 2) {
    const ax = pts[i - 2], ay = pts[i - 1], bx = pts[i], by = pts[i + 1];
    const len = (bx - ax) ** 2 + (by - ay) ** 2;
    const t = len ? Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / len)) : 0;
    if (Math.hypot(ax + t * (bx - ax) - x, ay + t * (by - ay) - y) < ERASE_REACH) return true;
  }
  return false;
}

export default function WorksheetInk({ strokes = [], me, canWrite, tool, aspect, onDraw, onErase, children }) {
  const box = useRef(null);
  const drag = useRef(null);
  const [stylus, setStylus] = useState(false);
  const fingerTool = canWrite && (tool === 'pen' || tool === 'highlighter' || tool === 'eraser') ? tool : null;
  const fingersWrite = Boolean(fingerTool) && !stylus;

  // iPad Safari scrolls on a Pencil stroke unless its touches are cancelled here.
  useEffect(() => {
    const element = box.current;
    if (!element || !canWrite) return undefined;
    const stop = event => { if ([...event.touches].some(t => t.touchType === 'stylus')) event.preventDefault(); };
    element.addEventListener('touchstart', stop, { passive: false });
    element.addEventListener('touchmove', stop, { passive: false });
    return () => { element.removeEventListener('touchstart', stop); element.removeEventListener('touchmove', stop); };
  }, [canWrite]);

  const at = (event) => {
    const rect = box.current.getBoundingClientRect();
    return [(event.clientX - rect.left) / rect.width, (event.clientY - rect.top) / rect.width];
  };
  const eraseAt = (x, y) => {
    for (const stroke of strokes) if ((me === 'tutor' || stroke.by === me) && near(stroke, x, y)) onErase(stroke.id);
  };

  const down = (event) => {
    if (!canWrite || !event.isPrimary || (event.pointerType === 'mouse' && event.button !== 0)) return;
    const pen = event.pointerType === 'pen';
    if (pen && !stylus) setStylus(true);
    const use = pen ? (tool === 'eraser' || tool === 'highlighter' ? tool : 'pen') : event.pointerType === 'touch' ? (fingersWrite ? fingerTool : null) : fingerTool;
    if (!use) return;
    event.preventDefault();
    try { event.currentTarget.setPointerCapture(event.pointerId); } catch { /* a pointer the browser no longer tracks */ }
    const [x, y] = at(event);
    if (use === 'eraser') { drag.current = { id: event.pointerId, eraser: true }; eraseAt(x, y); return; }
    const stroke = { id: newId(), c: use === 'highlighter' ? 'yellow' : me === 'tutor' ? 'blue' : 'black', by: me, pts: [x, y] };
    drag.current = { id: event.pointerId, stroke };
    onDraw(stroke);
  };
  const move = (event) => {
    const current = drag.current;
    if (!current || current.id !== event.pointerId) return;
    const events = event.getCoalescedEvents?.() || [event];
    if (current.eraser) { for (const e of events) eraseAt(...at(e)); return; }
    let { pts } = current.stroke;
    for (const e of events) {
      const [x, y] = at(e);
      if (Math.hypot(x - pts.at(-2), y - pts.at(-1)) < MIN_STEP || pts.length >= 1998) continue;
      pts = [...pts, x, y];
    }
    if (pts === current.stroke.pts) return;
    current.stroke = { ...current.stroke, pts };
    onDraw(current.stroke);
  };
  const up = (event) => {
    const current = drag.current;
    if (!current || current.id !== event.pointerId) return;
    drag.current = null;
    if (current.stroke) onDraw(current.stroke, true);
  };

  return <div ref={box} data-worksheet-ink={fingerTool || (stylus ? 'pen-ready' : 'none')}
    onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}
    className={`relative mx-auto w-full max-w-[60rem] ${fingersWrite ? 'touch-none' : ''} ${fingerTool === 'pen' || fingerTool === 'highlighter' ? 'cursor-crosshair' : fingerTool === 'eraser' ? 'cursor-cell' : ''}`}>
    {children}
    <svg aria-hidden='true' viewBox={`0 0 1 ${aspect}`} preserveAspectRatio='none' className='pointer-events-none absolute inset-0 h-full w-full'>
      <g opacity={HIGHLIGHT_OPACITY}>
        {strokes.filter(stroke => stroke.c === 'yellow').map(stroke => <polyline key={stroke.id} data-ink-by={stroke.by} data-highlight=''
          points={stroke.pts.length === 2 ? [...stroke.pts, ...stroke.pts].join(' ') : stroke.pts.join(' ')} fill='none' stroke={HIGHLIGHT}
          strokeWidth={0.025} strokeLinecap='round' strokeLinejoin='round' />)}
      </g>
      {strokes.filter(stroke => stroke.c !== 'yellow').map(stroke => stroke.pts.length === 2
        ? <circle key={stroke.id} cx={stroke.pts[0]} cy={stroke.pts[1]} r={0.0025} fill={INK[stroke.by] || INK.tutor} />
        : <polyline key={stroke.id} data-ink-by={stroke.by} points={stroke.pts.join(' ')} fill='none' stroke={INK[stroke.by] || INK.tutor}
          strokeWidth={0.005} strokeLinecap='round' strokeLinejoin='round' />)}
    </svg>
  </div>;
}
