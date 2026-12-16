import { afterEach, describe, expect, it, vi } from 'vitest';
import { moveWindow, readPlacement, resizeWindow, windowGeometry } from './windowGeometry.js';

const area = { width: 1000, height: 620, panelHeight: 296 };
const placement = { x: 1, y: 0, width: 320, detached: true };
const layout = windowGeometry(area, placement, false);
const start = { layout, placement, left: true };

afterEach(() => vi.unstubAllGlobals());

describe('teacher video window', () => {
  it('snaps within 12 pixels and stops at all four edges', () => {
    expect(moveWindow(start, -670, 313)).toMatchObject({ x: 0, y: 1 });
    expect(moveWindow(start, 300, -120)).toMatchObject({ x: 1, y: 0 });
    expect(moveWindow(start, -340, 162)).toMatchObject({ x: 0.5, y: 0.5 });
  });

  it('grows inward from either corner without leaving the workspace', () => {
    expect(resizeWindow(start, -110)).toMatchObject({ x: 1, width: 430 });
    const p = { ...placement, x: 0 };
    expect(resizeWindow({ layout: windowGeometry(area, p, false), placement: p, left: false }, 110))
      .toMatchObject({ x: 0, width: 430 });
    expect(resizeWindow(start, 1000).width).toBe(288);
    expect(resizeWindow(start, -1000).width).toBe(640);
  });

  it('keeps the preferred position when the available area temporarily shrinks', () => {
    const p = { ...placement, y: 1, width: 480 };
    const small = windowGeometry({ width: 192, height: 120, panelHeight: 120 }, p, true);
    expect(small).toMatchObject({ width: 192, dx: 0, dy: 0 });
    expect(moveWindow({ layout: small, placement: p }, -50, -100)).toEqual(p);
    expect(windowGeometry(area, p, true)).toMatchObject({ width: 480, x: 520, y: 324 });
  });

  it('confines size to available height on short screens', () => {
    for (const mobile of [true, false]) {
      const { width } = windowGeometry({ ...area, height: 340 }, { ...placement, width: 640 }, mobile);
      expect((width - 16) * 0.75 + (mobile ? 120 : 68)).toBeLessThanOrEqual(340);
    }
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
