import { useLayoutEffect, useRef, useState } from 'react';
import { moveWindow, placementKey, readPlacement, resizeWindow, windowGeometry } from './windowGeometry.js';

const empty = { left: 0, top: 0, width: 0, height: 0 };

// Presentation only. The player stays in its original DOM parent, even when
// its panel changes from a flex item in the sidebar to a fixed window.
export function useVideoWindow(panel, { teacher, mobile, available, pinned, ratio }) {
  const [placement, setPlacement] = useState(() => teacher ? readPlacement(mobile) : null);
  const [area, setArea] = useState(empty);
  const drag = useRef(null);
  const dragged = useRef(false);
  const detached = !mobile && available && placement?.detached;
  const picture = Boolean(teacher && available && (mobile || detached));
  const movable = picture && !pinned;

  useLayoutEffect(() => {
    if (!picture) return;
    const node = panel.current;
    const frame = mobile ? node.closest('[data-video-boundary]') :
      node.closest('[data-workspace-sidebar]').parentElement.querySelector('.wb-board');
    const footer = frame.querySelector('[data-board-footer]');
    const measure = () => {
      const box = frame.getBoundingClientRect();
      const inset = mobile ? 0 : 12;
      const next = {
        left: mobile ? 0 : box.left + inset,
        top: mobile ? 0 : box.top + inset,
        width: Math.max(0, Math.floor(box.width - inset * 2)),
        height: Math.max(0, Math.floor(box.height - inset * 2 - (footer?.offsetHeight || 0))),
      };
      setArea(old => Object.keys(next).every(k => next[k] === old[k]) ? old : next);
    };
    const observer = new ResizeObserver(measure);
    observer.observe(frame);
    if (footer) observer.observe(footer);
    if (!mobile) {
      // Centering can change just the board's origin when the sidebars move.
      for (const child of frame.parentElement.children) observer.observe(child);
    }
    // Prevent a fast drag from becoming a scroll fling that swallows the next tap.
    const claimDrag = event => {
      if (event.cancelable && !event.target.closest('button:not([data-resize-video]), input, dialog')) event.preventDefault();
    };
    if (movable) node.addEventListener('touchstart', claimDrag, { passive: false });
    window.addEventListener('resize', measure);
    measure();
    return () => {
      node.removeEventListener('touchstart', claimDrag);
      observer.disconnect();
      window.removeEventListener('resize', measure);
      drag.current = null;
    };
  }, [picture, movable, mobile, panel]);

  if (!teacher) return null;
  const save = next => {
    setPlacement(next);
    try { localStorage.setItem(placementKey(mobile), JSON.stringify(next)); } catch { /* Optional. */ }
  };
  const toggle = () => {
    const keyboard = panel.current.contains(document.activeElement) && document.activeElement.matches(':focus-visible');
    save({ ...placement, detached: !placement.detached });
    if (keyboard) requestAnimationFrame(() => panel.current?.querySelector('[data-video-dock]')?.focus());
  };
  if (!picture || !area.width) return { detached, toggle };

  const layout = windowGeometry(area, placement, ratio);
  const start = event => {
    if (!event.isPrimary || event.button !== 0 || drag.current) return;
    const resize = event.target.closest('[data-resize-video]');
    if (!resize && event.target.closest('button, input, dialog')) return;
    dragged.current = false;
    drag.current = { id: event.pointerId, x: event.clientX, y: event.clientY, layout, placement, resize, corner: resize?.dataset.resizeVideo };
    (resize || event.currentTarget).setPointerCapture(event.pointerId);
  };
  const move = event => {
    const current = drag.current;
    if (!current || current.id !== event.pointerId) return;
    const dx = event.clientX - current.x;
    const dy = event.clientY - current.y;
    if (!dragged.current && Math.hypot(dx, dy) < 4) return;
    dragged.current = true;
    current.next = current.resize ? resizeWindow(current, dx, dy) : moveWindow(current, dx, dy);
    setPlacement(current.next);
  };
  const finish = event => {
    const current = drag.current;
    if (!current || current.id !== event.pointerId) return;
    drag.current = null;
    if (!current.next) return;
    if (event.type === 'pointerup') save({ ...current.next });
    else setPlacement(current.placement);
  };
  // Keyboard, with the window itself focused: arrows move it, and Shift with
  // Up or Right makes it bigger, Down or Left smaller. It grows away from the
  // nearest board edges, like dragging the inward corner.
  const STEP = 16;
  const keys = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
  const keyDown = event => {
    const arrow = keys[event.key];
    if (!arrow || drag.current || event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.target !== event.currentTarget) return;
    event.preventDefault();
    event.stopPropagation();
    if (!event.shiftKey) {
      save(moveWindow({ layout, placement }, arrow[0] * STEP, arrow[1] * STEP));
      return;
    }
    const left = placement.x > 0.5;
    const corner = (placement.y > 0.5 ? 'n' : 's') + (left ? 'w' : 'e');
    const grow = arrow[0] + -arrow[1] > 0 ? STEP : -STEP;
    save(resizeWindow({ layout, placement, corner }, left ? -grow : grow, 0));
  };
  return {
    detached, toggle, layout, placement, save, dragged, movable, pinned,
    style: {
      left: area.left + (pinned ? layout.dx : layout.x), top: area.top + (pinned ? 0 : layout.y),
      width: layout.width, height: layout.height,
    },
    events: movable && {
      onKeyDown: keyDown,
      onPointerDown: start, onPointerMove: move, onPointerUp: finish,
      onPointerCancel: finish, onLostPointerCapture: finish,
    },
  };
}
