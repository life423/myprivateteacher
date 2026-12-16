import { clamp } from '../../../shared/whiteboard.js';

// Store fractions of available travel so the same corner survives a rotation.
// A temporary constraint (tools, sheet, smaller screen) never overwrites the saved size.
export function readPlacement(mobile) {
  const fallback = { x: 1, y: 0, width: mobile ? 192 : 320, detached: false };
  try {
    const value = JSON.parse(localStorage.getItem(placementKey(mobile)));
    if (value && [value.x, value.y, value.width].every(Number.isFinite) &&
      value.x >= 0 && value.x <= 1 && value.y >= 0 && value.y <= 1 && value.width >= 192 && value.width <= 640)
      return { x: value.x, y: value.y, width: value.width, detached: value.detached === true };
  } catch { /* The call also works with storage blocked. */ }
  return fallback;
}

export const placementKey = mobile => mobile ? 'mpt.teacher.video.compact' : 'mpt.teacher.video.desktop';

export function windowGeometry(area, placement, mobile) {
  // 4:3 frame, 8px padding and one control row (two on compact screens).
  const extra = mobile ? 120 : 68;
  const min = Math.min(area.width, mobile ? 192 : 288);
  const max = Math.min(area.width, Math.max(min, Math.min(640, Math.floor((area.height - extra) * 4 / 3) + 16)));
  const width = clamp(placement.width, min, max);
  const dx = area.width - width;
  const dy = Math.max(0, area.height - area.panelHeight);
  return { width, min, max, dx, dy, x: Math.round(dx * placement.x), y: Math.round(dy * placement.y) };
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
  const width = Math.round(clamp(layout.width + (left ? -deltaX : deltaX),
    layout.min, Math.min(layout.max, layout.width + room)));
  const dx = layout.dx + layout.width - width;
  const x = layout.x + (left ? layout.width - width : 0);
  return { ...placement, width, x: dx ? x / dx : placement.x };
}
