import { useEffect, useRef } from 'react';

// Lets a tile be dragged onto a drop target, as well as tapped then tapped again. A press only
// becomes a drag once it moves a few pixels, so a tap stays a tap. A drop calls
// onDrop(payload, target): target is the data-drop-target value under the finger, or null when
// the tile was dropped somewhere else. Pointer events cover mouse, pen and touch alike.
//
//   const drag = useTileDrag((tile, box) => ...);
//   <button {...drag(tile)}>…</button>   <button data-drop-target={box}>…</button>
export const DRAG_THRESHOLD = 8;

export function useTileDrag(onDrop, { enabled = true } = {}) {
  const dropRef = useRef(onDrop);
  dropRef.current = onDrop;
  const active = useRef(null);
  useEffect(() => () => active.current?.cancel(), []);

  return (payload) => enabled ? {
    'data-drag-source': '',
    style: { touchAction: 'none' },
    onPointerDown: (event) => {
      if (event.button !== 0 || active.current) return;
      const source = event.currentTarget;
      const start = { x: event.clientX, y: event.clientY };
      let ghost = null;
      let over = null;
      let offset = null;

      const targetAt = (x, y) => document.elementFromPoint(x, y)?.closest('[data-drop-target]') ?? null;
      const highlight = (next) => {
        if (next === over) return;
        over?.removeAttribute('data-drop-over');
        next?.setAttribute('data-drop-over', '');
        over = next;
      };
      const begin = () => {
        const rect = source.getBoundingClientRect();
        offset = { x: start.x - rect.left, y: start.y - rect.top };
        const look = getComputedStyle(source);
        ghost = source.cloneNode(true);
        ghost.removeAttribute('id');
        ghost.setAttribute('aria-hidden', 'true');
        ghost.setAttribute('data-drag-ghost', '');
        Object.assign(ghost.style, {
          position: 'fixed', left: '0', top: '0', margin: '0', width: rect.width + 'px', height: rect.height + 'px',
          fontSize: look.fontSize, display: look.display, alignItems: look.alignItems, justifyContent: look.justifyContent,
          pointerEvents: 'none', zIndex: '1000', transition: 'none', transform: `translate(${rect.left}px, ${rect.top}px)`,
        });
        document.body.append(ghost);
        source.setAttribute('data-dragging', '');
      };
      const move = (e) => {
        if (e.pointerId !== event.pointerId) return;
        if (!ghost && Math.hypot(e.clientX - start.x, e.clientY - start.y) < DRAG_THRESHOLD) return;
        if (!ghost) begin();
        e.preventDefault();
        ghost.style.transform = `translate(${e.clientX - offset.x}px, ${e.clientY - offset.y}px) scale(1.08)`;
        highlight(targetAt(e.clientX, e.clientY));
      };
      const finish = () => {
        window.removeEventListener('pointermove', move);
        window.removeEventListener('pointerup', up);
        window.removeEventListener('pointercancel', cancel);
        highlight(null);
        ghost?.remove();
        source.removeAttribute('data-dragging');
        active.current = null;
      };
      const up = (e) => {
        if (e.pointerId !== event.pointerId) return;
        const dragged = Boolean(ghost);
        const target = dragged ? targetAt(e.clientX, e.clientY) : null;
        finish();
        if (!dragged) return; // a tap: the button's own click handles it
        // The click that follows a drag must not also count as a tap.
        const swallow = (c) => { c.stopPropagation(); c.preventDefault(); };
        window.addEventListener('click', swallow, { capture: true, once: true });
        setTimeout(() => window.removeEventListener('click', swallow, { capture: true }), 0);
        dropRef.current(payload, target ? target.getAttribute('data-drop-target') : null);
      };
      const cancel = (e) => {
        if (!e || e.pointerId === event.pointerId) finish();
      };
      window.addEventListener('pointermove', move, { passive: false });
      window.addEventListener('pointerup', up);
      window.addEventListener('pointercancel', cancel);
      active.current = { cancel: () => finish() };
    },
  } : {};
}
