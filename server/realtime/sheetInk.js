// Writing on a worksheet page: ink belongs to the page (the picture), not to a board page, so
// it stays on the worksheet as the tutor turns pages and comes back. Points are fractions of
// the page's width (x 0-1, y 0-height/width), so they line up on every screen size.
const COLORS = new Set(['blue', 'red', 'green', 'black', 'yellow']); // yellow: the highlighter
export const MAX_INK_STROKES = 400; // per worksheet page
const MAX_INK_NUMBERS = 2000; // 1,000 points a stroke
const MAX_INKED_PAGES = 64;
const INK_PER_SECOND = 40;
const isInkId = id => typeof id === 'string' && /^[A-Za-z0-9_-]{1,40}$/.test(id);
const round = n => Math.round(n * 10000) / 10000;

function cleanStroke(value, role) {
  if (!value || !isInkId(value.id) || !COLORS.has(value.c) || !Array.isArray(value.pts)) return null;
  const { pts } = value;
  if (pts.length < 2 || pts.length % 2 || pts.length > MAX_INK_NUMBERS) return null;
  const out = new Array(pts.length);
  for (let i = 0; i < pts.length; i++) {
    if (!Number.isFinite(pts[i])) return null;
    out[i] = round(Math.min(i % 2 ? 8 : 1, Math.max(0, pts[i])));
  }
  return { id: value.id, c: value.c, by: role, pts: out };
}

export function inkFor(room) {
  const all = {};
  for (const [pic, strokes] of room.ink || []) if (room.pictures.has(pic) && strokes.size) all[pic] = [...strokes.values()];
  return all;
}

export function createInkHandlers({ allow, canDraw, otherSide, roleOf, send }) {
  const page = (room, pic) => {
    const picture = typeof pic === 'string' && room.pictures.get(pic);
    return picture && picture.material === 'worksheet' ? picture : null;
  };
  return {
    // A stroke as drawn so far; the newest copy replaces the last, until the pen lifts.
    ink(ws, msg) {
      const role = roleOf(ws);
      const room = ws.room;
      if (!role || !canDraw(room, role) || !allow(ws, 'ink', INK_PER_SECOND) || !page(room, msg.pic)) return;
      const stroke = cleanStroke(msg.stroke, role);
      if (!stroke) return;
      room.ink ??= new Map();
      if (!room.ink.has(msg.pic) && room.ink.size >= MAX_INKED_PAGES) {
        for (const pic of room.ink.keys()) if (!room.pictures.has(pic)) room.ink.delete(pic);
        if (room.ink.size >= MAX_INKED_PAGES) return;
      }
      const strokes = room.ink.get(msg.pic) || new Map();
      const before = strokes.get(stroke.id);
      if (before && before.by !== role) return;
      if (!before && strokes.size >= MAX_INK_STROKES) return send(ws, { t: 'error', reason: 'ink-full' });
      strokes.set(stroke.id, stroke);
      room.ink.set(msg.pic, strokes);
      send(otherSide(room, role), { t: 'ink', pic: msg.pic, stroke });
    },
    // The tutor may rub out anything; a student only their own writing.
    'ink:del'(ws, msg) {
      const role = roleOf(ws);
      const room = ws.room;
      if (!role || !canDraw(room, role) || !allow(ws, 'ink', INK_PER_SECOND)) return;
      const stroke = room.ink?.get(msg.pic)?.get(msg.id);
      if (!stroke || (role === 'student' && stroke.by !== 'student')) return;
      room.ink.get(msg.pic).delete(msg.id);
      send(otherSide(room, role), { t: 'ink:del', pic: msg.pic, id: msg.id });
    },
    'ink:clear'(ws, msg) {
      if (roleOf(ws) !== 'tutor' || !allow(ws, 'ink', INK_PER_SECOND) || !ws.room.ink?.has(msg.pic)) return;
      ws.room.ink.delete(msg.pic);
      send(otherSide(ws.room, 'tutor'), { t: 'ink:clear', pic: msg.pic });
    },
  };
}
