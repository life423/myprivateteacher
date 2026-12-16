export const DRAW_PER_SECOND = 120;
export const MAX_STROKES = 2000;
export const POINTER_PER_SECOND = 60;

export const isStrokeId = (value) =>
  typeof value === 'string' &&
  value.length > 0 &&
  value.length <= 40 &&
  [...value].every((c) => (c >= 'a' && c <= 'z') || (c >= '0' && c <= '9') || c === '-');

export const totalStrokes = room => [...(room.restoreTransaction?.pages || room.pages).values()].reduce((sum, page) => sum + page.strokes.length, 0);
