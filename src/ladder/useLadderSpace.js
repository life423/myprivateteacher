import { useLayoutEffect, useRef } from 'react';

// Use the largest uninterrupted part of the play area. A floating camera
// can move to any corner while a lesson is in progress.
export function playArea(frame, video, sheet, minWidth = 0) {
  const { left, top, bottom } = frame;
  let { right } = frame;
  if (sheet && sheet.top < bottom && sheet.left > left) right = Math.min(right, sheet.left);
  const full = { left, top, right, bottom };
  if (!video || video.left >= right || video.right <= left || video.top >= bottom || video.bottom <= top) return full;
  const candidates = [
    { ...full, top: video.bottom },
    { ...full, bottom: video.top },
    { ...full, right: video.left },
    { ...full, left: video.right },
  ];
  // Favor a space wide enough for a row of boxes over a tall sliver.
  const score = r => {
    const width = r.right - r.left;
    const height = r.bottom - r.top;
    if (width <= 0 || height <= 0) return 0;
    return Math.min(width, height * 2) * Math.min(height, width * 1.5);
  };
  // When both strips would scroll, keep the full row of touch targets.
  const wide = candidates.filter(r => r.right - r.left >= minWidth && r.bottom - r.top >= minWidth / 2);
  return (wide.length ? wide : candidates).reduce((best, r) => score(r) > score(best) ? r : best);
}

export function useLadderSpace(boxCount) {
  const host = useRef(null);
  useLayoutEffect(() => {
    const node = host.current;
    const video = document.querySelector('[data-video-state]');
    const sheet = document.querySelector('[data-panel-sheet]');
    const measure = () => {
      const frame = node.getBoundingClientRect();
      const rect = el => el?.offsetWidth ? el.getBoundingClientRect() : null;
      const rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
      const minWidth = (boxCount * 2.75 + (boxCount + 1) * 0.3) * rem;
      const area = playArea(frame, rect(video), rect(sheet), minWidth);
      node.firstElementChild.style.inset = [
        area.top - frame.top, frame.right - area.right,
        frame.bottom - area.bottom, area.left - frame.left,
      ].map(n => Math.max(0, n) + 'px').join(' ');
    };
    const size = new ResizeObserver(measure);
    const position = new MutationObserver(measure);
    size.observe(node);
    for (const el of [video, sheet]) {
      if (!el) continue;
      size.observe(el);
      position.observe(el, { attributes: true, attributeFilter: ['style', 'class'] });
    }
    window.addEventListener('resize', measure);
    measure();
    return () => {
      size.disconnect();
      position.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [boxCount]);
  return host;
}
