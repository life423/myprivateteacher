import { afterEach, describe, expect, it, vi } from 'vitest';
import { moveWindow, readPlacement, resizeWindow, windowGeometry } from './windowGeometry.js';

const area = { width: 1000, height: 620 };
const placement = { x: 1, y: 0, width: 320, detached: true };
const layout = windowGeometry(area, placement);
const start = { layout, placement, left: true };

afterEach(() => vi.unstubAllGlobals());

describe('teacher video window', () => {
  it('snaps within 12 pixels and stops at all four edges', () => {
    expect(moveWindow(start, -670, 370)).toMatchObject({ x: 0, y: 1 });
    expect(moveWindow(start, 300, -120)).toMatchObject({ x: 1, y: 0 });
    expect(moveWindow(start, -340, 190)).toMatchObject({ x: 0.5, y: 0.5 });
  });

  it('grows inward from either corner without leaving the workspace', () => {
    expect(resizeWindow(start, -110)).toMatchObject({ x: 1, width: 430 });
    const p = { ...placement, x: 0 };
    expect(resizeWindow({ layout: windowGeometry(area, p), placement: p, left: false }, 110))
      .toMatchObject({ x: 0, width: 430 });
    expect(resizeWindow(start, 1000).width).toBe(128);
    expect(resizeWindow(start, -1000).width).toBe(640);
  });

  it('resizes from all four corners, keeping the opposite corner in place', () => {
    const p = { ...placement, x: 0.5, y: 0.5 };
    const box = windowGeometry(area, p);
    const edges = q => { const b = windowGeometry(area, q); return { left: b.x, top: b.y, right: b.x + b.width, bottom: b.y + b.height }; };
    const before = edges(p);
    const grow = { nw: [-80, -60], ne: [80, -60], sw: [-80, 60], se: [80, 60] };
    for (const [corner, [dx, dy]] of Object.entries(grow)) {
      const next = resizeWindow({ layout: box, placement: p, corner }, dx, dy);
      expect(next.width).toBe(400);
      const after = edges(next);
      if (corner.includes('w')) expect(after.right).toBeCloseTo(before.right); else expect(after.left).toBeCloseTo(before.left);
      if (corner.includes('n')) expect(after.bottom).toBeCloseTo(before.bottom); else expect(after.top).toBeCloseTo(before.top);
    }
    // A vertical drag alone resizes too, and the window stays on the board.
    expect(resizeWindow({ layout: box, placement: p, corner: 'se' }, 0, 30).width).toBe(360);
    expect(resizeWindow({ layout: box, placement: p, corner: 'nw' }, -2000, -2000).width).toBeLessThanOrEqual(640);
    expect(resizeWindow({ layout: box, placement: p, corner: 'ne' }, -2000, 0).width).toBe(128);
  });

  it('keeps the preferred position when the available area temporarily shrinks', () => {
    const p = { ...placement, y: 1, width: 480 };
    const small = windowGeometry({ width: 160, height: 120 }, p);
    expect(small).toMatchObject({ width: 160, dx: 0, dy: 0 });
    expect(moveWindow({ layout: small, placement: p }, -50, -100)).toEqual(p);
    expect(windowGeometry(area, p)).toMatchObject({ width: 480, x: 520, y: 260 });
  });

  it('keeps the full image inside the board for portrait, square and landscape cameras', () => {
    for (const ratio of [9 / 16, 3 / 4, 1, 4 / 3, 16 / 9]) {
      const box = windowGeometry({ ...area, height: 340 }, { ...placement, width: 640 }, ratio);
      expect(box.width / box.height).toBeCloseTo(ratio);
      expect(box.height).toBeLessThanOrEqual(340);
      expect(box.width).toBeLessThanOrEqual(area.width);
    }
  });

  it('swaps dimensions on rotation and keeps a small portrait window at its saved edge', () => {
    const box = windowGeometry(area, placement, 9 / 16);
    expect(box).toMatchObject({ width: 180, height: 320, x: 820, y: 0 });
    expect(windowGeometry(area, placement, 16 / 9)).toMatchObject({ width: 320, height: 180 });
    const small = resizeWindow({ ...start, layout: box }, 200);
    expect(windowGeometry(area, small, 9 / 16)).toMatchObject({ width: 72, height: 128, x: 928 });
  });


  it('keeps separate local preferences and tolerates unavailable or malformed storage', () => {
    const getItem = vi.fn(key => key.endsWith('.desktop') ? JSON.stringify(placement) : '{}');
    vi.stubGlobal('localStorage', { getItem });
    expect(readPlacement(false)).toEqual(placement);
    expect(readPlacement(true)).toMatchObject({ width: 192, detached: false });
    getItem.mockReturnValueOnce(JSON.stringify({ ...placement, width: -1 }));
    expect(readPlacement(false).detached).toBe(false);
    getItem.mockImplementation(() => { throw new Error('Unavailable'); });
    expect(readPlacement(false)).toMatchObject({ x: 1, y: 0, detached: false });
  });
});
