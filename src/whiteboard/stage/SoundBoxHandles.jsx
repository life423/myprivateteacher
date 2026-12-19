import { useRef } from 'react';
import { Move, RotateCcw } from 'lucide-react';
import { BOX_HOME, BOX_SCALE, soundBoxes } from '../../../shared/tiles.js';

const SEND_EVERY_MS = 60; // the student's row follows while the tutor drags, without flooding the server

// The row of sound boxes as it is drawn: its edges, centre and size.
export function soundBoxRow(count, frame) {
  const list = soundBoxes(count, frame);
  if (!list.length) return null;
  const left = list[0].x, top = list[0].y, width = list.at(-1).x + list.at(-1).width - left, height = list[0].height;
  return { left, top, width, height, cx: left + width / 2, cy: top + height / 2, scale: height / soundBoxes(count, BOX_HOME)[0].height };
}

// Dragging the move handle by (dx, dy) stage units.
export const movedFrame = (start, dx, dy) => ({ cx: start.cx + dx, cy: start.cy + dy, scale: start.scale });

// Dragging the corner by (dx, dy) stage units: the top-left corner stays put and the row grows
// or shrinks evenly, following whichever way the corner moved further.
export function resizedFrame(start, dx, dy) {
  const ratio = Math.max((start.width + dx) / start.width, (start.height + dy) / start.height);
  const scale = Math.min(BOX_SCALE.max, Math.max(BOX_SCALE.min, start.scale * ratio));
  const grow = scale / start.scale;
  return { cx: start.left + start.width * grow / 2, cy: start.top + start.height * grow / 2, scale };
}

// Tutor only: a Move handle above the sound boxes and a resize corner. Mouse, pen and touch
// all work, and so do the arrow keys. The student's board follows as the tutor drags.
export default function SoundBoxHandles({ boxes, frame, layout, size, onFrame }) {
  const drag = useRef(null);
  const row = soundBoxRow(boxes, frame);
  if (!row || !layout?.scale) return null;
  // Store where the row really sits, so dragging past an edge doesn't leave a dead zone.
  const fit = (f) => { const r = soundBoxRow(boxes, f); return { cx: r.cx, cy: r.cy, scale: r.scale }; };
  const screen = (x, y) => ({ x: layout.left + x * layout.scale, y: layout.top + y * layout.scale });
  const topLeft = screen(row.left, row.top), bottomRight = screen(row.left + row.width, row.top + row.height);
  const moved = frame && (frame.cx !== BOX_HOME.cx || frame.cy !== BOX_HOME.cy || frame.scale !== BOX_HOME.scale);

  const start = (mode) => (event) => {
    if (event.button !== undefined && event.button !== 0) return;
    event.preventDefault(); event.stopPropagation();
    event.currentTarget.setPointerCapture?.(event.pointerId);
    drag.current = { mode, pointerId: event.pointerId, x: event.clientX, y: event.clientY, row, sent: 0, last: null };
  };
  const move = (event) => {
    const d = drag.current;
    if (!d || d.pointerId !== event.pointerId) return;
    event.preventDefault(); event.stopPropagation();
    const dx = (event.clientX - d.x) / layout.scale, dy = (event.clientY - d.y) / layout.scale;
    d.last = fit(d.mode === 'move' ? movedFrame(d.row, dx, dy) : resizedFrame(d.row, dx, dy));
    const now = Date.now();
    const send = now - d.sent >= SEND_EVERY_MS;
    if (send) d.sent = now;
    onFrame(d.last, { send });
  };
  const end = (event) => {
    const d = drag.current;
    if (!d || d.pointerId !== event.pointerId) return;
    event.stopPropagation();
    drag.current = null;
    if (d.last) onFrame(d.last);
  };
  const keys = (mode) => (event) => {
    const step = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[event.key];
    if (!step) return;
    event.preventDefault(); event.stopPropagation();
    const by = event.shiftKey ? 40 : 10;
    onFrame(fit(mode === 'move' ? movedFrame(row, step[0] * by, step[1] * by)
      : { cx: row.cx, cy: row.cy, scale: row.scale * (step[0] + -step[1] > 0 ? 1.05 : 1 / 1.05) }));
  };
  const pointer = (mode) => ({ onPointerDown: start(mode), onPointerMove: move, onPointerUp: end, onPointerCancel: end, onLostPointerCapture: end });

  // Keep the handles on screen: above the row if there's room, otherwise just inside its top edge.
  const pillTop = Math.min(Math.max(4, topLeft.y - 50), size.height - 48);
  const pillX = Math.min(Math.max(4, (topLeft.x + bottomRight.x) / 2), size.width - 4);
  const cornerLeft = Math.min(Math.max(0, bottomRight.x - 30), size.width - 44);
  const cornerTop = Math.min(Math.max(0, bottomRight.y - 30), size.height - 44);
  return <div data-sound-box-handles className='pointer-events-none absolute inset-0 z-20'>
    <div onPointerDown={(event) => event.stopPropagation()} className='pointer-events-auto absolute flex -translate-x-1/2 items-center gap-1 rounded-xl border border-violet-200 bg-white/95 p-1 shadow-md' style={{ left: pillX, top: pillTop }}>
      <button type='button' data-sound-box-move aria-label='Move sound boxes' title='Drag to move the sound boxes. Arrow keys work too.' {...pointer('move')} onKeyDown={keys('move')}
        className='inline-flex min-h-9 cursor-grab touch-none select-none items-center gap-1.5 rounded-lg bg-violet-600 px-3 text-xs font-bold text-white hover:bg-violet-700 active:cursor-grabbing focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-600'>
        <Move className='h-4 w-4' aria-hidden='true' />Move</button>
      {moved && <button type='button' data-sound-box-reset aria-label='Put the sound boxes back' title='Back to the middle, at the usual size' onClick={() => onFrame(null)} onPointerUp={(event) => { if (event.pointerType === 'touch') onFrame(null); }}
        className='inline-flex min-h-9 min-w-9 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100 hover:text-violet-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-violet-600'>
        <RotateCcw className='h-4 w-4' aria-hidden='true' /></button>}
    </div>
    <button type='button' data-sound-box-resize aria-label='Resize sound boxes' title='Drag to make the sound boxes bigger or smaller. Arrow keys work too.' {...pointer('resize')} onKeyDown={keys('resize')}
      style={{ left: cornerLeft, top: cornerTop, width: 44, height: 44 }}
      className='pointer-events-auto absolute flex cursor-nwse-resize touch-none select-none items-center justify-center rounded-lg focus-visible:outline focus-visible:outline-2 focus-visible:outline-violet-600'>
      <span className='flex h-7 w-7 items-center justify-center rounded-md border-2 border-violet-600 bg-white text-violet-700 shadow-sm'>
        <svg viewBox='0 0 16 16' className='h-4 w-4' aria-hidden='true'><path d='M5 14h9V5M9 14l5-5' fill='none' stroke='currentColor' strokeWidth='2' strokeLinecap='round' strokeLinejoin='round' /></svg>
      </span>
    </button>
  </div>;
}
