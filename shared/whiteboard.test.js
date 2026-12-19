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
