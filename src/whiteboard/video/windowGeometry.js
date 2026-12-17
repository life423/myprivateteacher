import { clamp } from '../../../shared/whiteboard.js';

// Store fractions of available travel so the same corner survives a rotation.
// A temporary constraint (tools, sheet, smaller screen) never overwrites the saved size.
export function readPlacement(mobile) {
  const fallback = { x: 1, y: 0, width: mobile ? 192 : 320, detached: false };
  try {
    const value = JSON.parse(localStorage.getItem(placementKey(mobile)));
    if (value && [value.x, value.y, value.width].every(Number.isFinite) &&
      value.x >= 0 && value.x <= 1 && value.y >= 0 && value.y <= 1 && value.width >= 128 && value.width <= 640)
      return { x: value.x, y: value.y, width: value.width, detached: value.detached === true };
  } catch { /* The call also works with storage blocked. */ }
  return fallback;
}

export const placementKey = mobile => mobile ? 'mpt.teacher.video.compact' : 'mpt.teacher.video.desktop';

// The saved size is the long edge. A rotated phone takes up the same
// amount of space without cropping the feed or adding empty side panels.
export function windowGeometry(area, placement, ratio = 4 / 3, ladderActive = false) {
  const scaleX = Math.min(1, ratio);
  const scaleY = Math.min(1, 1 / ratio);
  // Leave room for the game without changing the saved camera preference.
  const limit = ladderActive ? Math.max(128, Math.max(area.width, area.height) * 0.4) : 640;
  const max = Math.max(1, Math.floor(Math.min(640, limit, area.width / scaleX, area.height / scaleY)));
  const min = Math.min(max, 128);
  const size = clamp(placement.width, min, max);
  const width = size * scaleX;
  const height = size * scaleY;
  const dx = Math.max(0, area.width - width);
  const dy = Math.max(0, area.height - height);
  return { width, height, size, scaleX, min, max, dx, dy, x: dx * placement.x, y: dy * placement.y };
}

function snap(pixel, travel, previous) {
  if (!travel) return previous;
  const edge = Math.min(12, travel / 4);
  if (pixel <= edge) return 0;
  if (pixel >= travel - edge) return 1;
  return pixel / travel;
}

export function moveWindow(start, deltaX, deltaY) {
  const { layout, placement } = start;
  return {
    ...placement,
    x: snap(layout.x + deltaX, layout.dx, placement.x),
    y: snap(layout.y + deltaY, layout.dy, placement.y),
  };
}

// Put the handle on the inward side so a window against the right edge
// can grow to the left. Keep the opposite edge stationary while resizing.
export function resizeWindow(start, deltaX) {
  const { layout, placement, left } = start;
  const room = left ? layout.x : layout.dx - layout.x;
  const limit = Math.floor(layout.size + room / layout.scaleX);
  const width = Math.round(clamp(layout.size + (left ? -deltaX : deltaX) / layout.scaleX,
    layout.min, Math.min(layout.max, limit)));
  const change = (layout.size - width) * layout.scaleX;
  const dx = layout.dx + change;
  const x = layout.x + (left ? change : 0);
  return { ...placement, width, x: dx > 0.01 ? clamp(x / dx, 0, 1) : placement.x };
}
