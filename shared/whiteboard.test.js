import { describe, expect, it } from 'vitest';
import { BOARD, OPEN_BOARD, STRIP, boardRect, cleanStrip, letterAt, stripRect, stripSize } from './whiteboard.js';

describe('alphabet strip sizes', () => {
  it('keeps old pages as they were: true is the big strip, false is off', () => {
    expect(cleanStrip(undefined)).toBe(true);
    expect(cleanStrip(true)).toBe(true);
    expect(cleanStrip('big')).toBe(true);
    expect(cleanStrip(false)).toBe(false);
    expect(cleanStrip('off')).toBe(false);
    expect(cleanStrip('small')).toBe('small');
    expect(cleanStrip('huge')).toBe(true);
    expect([true, 'medium', 'small', false].map(stripSize)).toEqual(['big', 'medium', 'small', 'off']);
  });
  it('gives a smaller strip’s space to the board, with the same gap and bottom edge', () => {
    expect(boardRect(true)).toBe(BOARD);
    expect(boardRect(false)).toBe(OPEN_BOARD);
    for (const size of ['medium', 'small']) {
      const strip = stripRect(size), board = boardRect(size);
      expect(strip.height).toBeLessThan(STRIP.height);
      expect(board.y - (strip.y + strip.height)).toBe(BOARD.y - (STRIP.y + STRIP.height));
      expect(board.y + board.height).toBe(BOARD.y + BOARD.height);
      expect(board.height).toBeGreaterThan(BOARD.height);
    }
  });
  it('points at a letter only inside the strip as drawn', () => {
    expect(letterAt(30, 100, 'small')).toBe('A');
    expect(letterAt(30, 140, 'small')).toBeNull();
    expect(letterAt(30, 140, true)).toBe('A');
  });
});

import { BOX_HOME, cleanBoxFrame, snapTile, soundBoxes } from './tiles.js';
describe('moving and resizing the sound boxes', () => {
  it('draws the usual centred row with no frame', () => {
    expect(soundBoxes(3, null)).toEqual(soundBoxes(3));
    expect(soundBoxes(3, BOX_HOME)).toEqual(soundBoxes(3));
  });
  it('moves and scales the row around its centre', () => {
    const row = soundBoxes(2, { cx: 500, cy: 400, scale: 1.5 });
    expect(row[0].width).toBe(300);
    expect(row[0].height).toBe(225);
    expect((row[0].x + row[1].x + row[1].width) / 2).toBe(500);
    expect(row[0].y + row[0].height / 2).toBe(400);
  });
  it('keeps the row on the board, shrinking five big boxes to fit', () => {
    const row = soundBoxes(5, { cx: 1576, cy: 976, scale: 1.8 });
    expect(row[0].x).toBeGreaterThanOrEqual(24);
    expect(row[4].x + row[4].width).toBeLessThanOrEqual(1576.001);
    expect(row[0].y + row[0].height).toBeLessThanOrEqual(976.001);
  });
  it('cleans what the server is sent', () => {
    expect(cleanBoxFrame(null)).toBeNull();
    expect(cleanBoxFrame({ cx: 'a', cy: 1, scale: 1 })).toBeNull();
    expect(cleanBoxFrame({ cx: 9999, cy: -5, scale: 9 })).toEqual({ cx: 1576, cy: 24, scale: 1.8 });
  });
  it('snaps a tile into a moved box', () => {
    const frame = { cx: 400, cy: 300, scale: 1 };
    const [box] = soundBoxes(2, frame);
    const at = snapTile({ id: 't', text: 'sh', x: box.x + 10, y: box.y + 10 }, 2, [], frame);
    expect(at).not.toBeNull();
    expect(snapTile({ id: 't', text: 'sh', x: box.x + 10, y: box.y + 10 }, 2, [])).toBeNull();
  });
});
