// Both screens draw the same fixed 1600 x 1000 stage, scaled to fit, so a point
// on the tutor's monitor is the same point on the student's tablet.
export const STAGE = { width: 1600, height: 1000 };
// The board's shape for CSS: it keeps 16:10 and grows as large as the screen allows.
export const BOARD_SHAPE = { aspectRatio: `${STAGE.width} / ${STAGE.height}` };
export const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
export const STRIP = { x: 24, y: 24, width: 1552, height: 132 };
export const CELL_WIDTH = STRIP.width / LETTERS.length;
export const BOARD = { x: 24, y: 184, width: 1552, height: 792 };

// With the alphabet strip hidden, the board reaches up into its space. Nothing moves:
// the coordinates, the guide lines, the writing and the tiles all stay where they are.
export const OPEN_BOARD = { x: 24, y: 24, width: 1552, height: 952 };

// The tutor can make the alphabet strip big (the original), medium or small. A smaller strip
// gives its space to the board below it; like hiding it, nothing on the board moves.
// The stored value stays true for big (older pages), 'medium' or 'small', or false for off.
export const STRIP_SIZES = ['off', 'small', 'medium', 'big'];
const STRIP_HEIGHT = { small: 84, medium: 108 };
export const cleanStrip = (value) => (value === false || value === 'off' ? false : value === 'medium' || value === 'small' ? value : true);
export const stripSize = (strip) => (strip === false ? 'off' : strip === 'medium' || strip === 'small' ? strip : 'big');
export const stripRect = (strip) => (STRIP_HEIGHT[strip] ? { ...STRIP, height: STRIP_HEIGHT[strip] } : STRIP);
export function boardRect(strip) {
  if (!strip) return OPEN_BOARD;
  if (!STRIP_HEIGHT[strip]) return BOARD;
  const y = STRIP.y + STRIP_HEIGHT[strip] + (BOARD.y - STRIP.y - STRIP.height);
  return { x: BOARD.x, y, width: BOARD.width, height: BOARD.y + BOARD.height - y };
}

export const clamp = (n, min, max) => Math.min(max, Math.max(min, n));

export const isRoomCode = (value) =>
  typeof value === 'string' && value.length === 4 && [...value].every((c) => c >= '0' && c <= '9');

export function letterAt(x, y, strip = true) {
  if (!strip || y < STRIP.y || y > STRIP.y + stripRect(strip).height) return null;
  const index = Math.floor((x - STRIP.x) / CELL_WIDTH);
  return index >= 0 && index < LETTERS.length ? LETTERS[index] : null;
}
