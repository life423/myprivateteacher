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
export function windowGeometry(area, placement, ratio = 4 / 3) {
  const scaleX = Math.min(1, ratio);
  const scaleY = Math.min(1, 1 / ratio);
  const max = Math.max(1, Math.floor(Math.min(640, area.width / scaleX, area.height / scaleY)));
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

// Resize from any corner ("nw", "ne", "sw" or "se"). The opposite corner stays
// put while there is room; at a board edge the window slides along it instead
// of refusing to grow, and it never leaves the workspace.
// The axis that moved further decides the new size, so a diagonal drag
// feels the same from every corner.
export function resizeWindow(start, deltaX, deltaY = 0) {
  const { layout, placement } = start;
  const corner = start.corner || (start.left ? 'sw' : 'se');
  const left = corner.includes('w');
  const top = corner.includes('n');
  const scaleY = layout.height / layout.size;
  const byX = (left ? -deltaX : deltaX) / layout.scaleX;
  const byY = (top ? -deltaY : deltaY) / scaleY;
  const change = Math.abs(byX) >= Math.abs(byY) ? byX : byY;
  const size = Math.round(clamp(layout.size + change, layout.min, layout.max));
  const width = size * layout.scaleX;
  const height = size * scaleY;
  const travelX = layout.dx + layout.width - width;
  const travelY = layout.dy + layout.height - height;
  const x = clamp(left ? layout.x + layout.width - width : layout.x, 0, Math.max(0, travelX));
  const y = clamp(top ? layout.y + layout.height - height : layout.y, 0, Math.max(0, travelY));
  return {
    ...placement, width: size,
    x: travelX > 0.01 ? clamp(x / travelX, 0, 1) : placement.x,
    y: travelY > 0.01 ? clamp(y / travelY, 0, 1) : placement.y,
  };
}
