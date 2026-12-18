import { STAGE } from '../../shared/whiteboard.js';

import { DRAW_PER_SECOND, MAX_STROKES, totalStrokes, isStrokeId } from './limits.js';

const TOOLS = new Set(['pen', 'highlighter', 'eraser']);

const MAX_STROKE_NUMBERS = 8000; // 4,000 points
const MAX_CHUNK_NUMBERS = 256;

const clampTo = (n, max) => Math.round(Math.min(max, Math.max(0, n)) * 10) / 10;

// Validates a flat [x, y, x, y, ...] list of stage coordinates and clamps it to the stage.
function cleanPoints(pts) {
  if (!Array.isArray(pts) || pts.length === 0 || pts.length % 2 !== 0) return null;
  const out = [];
  for (let i = 0; i < pts.length; i += 2) {
    if (!Number.isFinite(pts[i]) || !Number.isFinite(pts[i + 1])) return null;
    out.push(clampTo(pts[i], STAGE.width), clampTo(pts[i + 1], STAGE.height));
  }
  return out;
}

export function createDrawingHandlers({ allow, broadcastBoard, canDraw, finishStroke, otherSide, preparePageChange, releaseHands, resetBoxTaps, roleOf, send }) {
  return {
    // Stroke start. The student may only draw while the tutor has their tools on.
    s(ws, msg) {
      const role = roleOf(ws);
      if (!role || !canDraw(ws.room, role) || !allow(ws, 'draw', DRAW_PER_SECOND)) return;
      const room = ws.room;
      if (!isStrokeId(msg.id) || room.strokeById.has(msg.id) || !TOOLS.has(msg.tool)) return;
      if (totalStrokes(room) >= MAX_STROKES) return send(ws, { t: 'error', reason: 'board-full' });
      const start = cleanPoints([msg.x, msg.y]);
      if (!start) return;
      finishStroke(ws, room);
      room.restoring = false;
      room.seq += 1;
      const stroke = { id: msg.id, by: role, tool: msg.tool, pts: start, seq: room.seq, done: false };
      room.strokes.push(stroke);
      room.strokeById.set(stroke.id, stroke);
      ws.openStroke = stroke.id;
      send(ws, { t: 'ack', id: stroke.id, seq: stroke.seq });
      send(otherSide(room, role), { t: 's', id: stroke.id, by: role, tool: stroke.tool, x: start[0], y: start[1], seq: stroke.seq });
    },

    // More points for the stroke this socket is drawing.
    m(ws, msg) {
      const role = roleOf(ws);
      if (!role || !allow(ws, 'draw', DRAW_PER_SECOND)) return;
      const room = ws.room;
      const stroke = room.strokeById.get(msg.id);
      if (!stroke || stroke.done || ws.openStroke !== stroke.id) return;
      if (!Array.isArray(msg.pts) || msg.pts.length > MAX_CHUNK_NUMBERS) return;
      const pts = cleanPoints(msg.pts);
      if (!pts || stroke.pts.length + pts.length > MAX_STROKE_NUMBERS) return;
      for (const n of pts) stroke.pts.push(n);
      send(otherSide(room, role), { t: 'm', id: stroke.id, pts });
    },

    e(ws, msg) {
      if (ws.room && isStrokeId(msg.id) && ws.openStroke === msg.id) finishStroke(ws, ws.room);
    },

    // Takes back the sender's own most recent stroke, never the other person's.
    undo(ws) {
      const role = roleOf(ws);
      if (!role || !canDraw(ws.room, role) || !allow(ws, 'draw', DRAW_PER_SECOND)) return;
      const room = ws.room;
      for (let i = room.strokes.length - 1; i >= 0; i -= 1) {
        const stroke = room.strokes[i];
        if (stroke.by !== role) continue;
        room.strokes.splice(i, 1);
        room.strokeById.delete(stroke.id);
        if (ws.openStroke === stroke.id) ws.openStroke = null;
        send(room.tutor, { t: 'undo', id: stroke.id });
        send(room.student, { t: 'undo', id: stroke.id });
        return;
      }
    },

    // Tutor only: clear all placed work on this page for both participants.
    // Source images/offers remain in Materials, separate from their board pieces.
    clear(ws) {
      const room = ws.room;
      if (!room || room.tutor !== ws || room.pageEpoch >= Number.MAX_SAFE_INTEGER) return;
      preparePageChange(room);
      room.strokes = [];
      room.strokeById.clear();
      room.tiles.clear();
      room.pieces.clear();
      resetBoxTaps(room);
      for (const w of [room.tutor, room.student]) if (w) w.openStroke = null;
      // An old queued add, drag or HTTP upload must not repopulate a cleared page.
      // The new authority also cancels in-progress client gestures and restores.
      room.pageEpoch++;
      room.pictureGeneration++;
      broadcastBoard(room, 'clear');
    },

    // Tutor only: turn the student's toolbar on or off.
    tools(ws, msg) {
      const room = ws.room;
      if (!room || room.tutor !== ws) return;
      room.tools = Boolean(msg.on);
      if (!room.tools && room.student) finishStroke(room.student, room);
      if (!room.tools) releaseHands(room, 'student');
      send(room.tutor, { t: 'tools', on: room.tools });
      send(room.student, { t: 'tools', on: room.tools });
    },

    // Tutor only, right after a restart: one stroke of the board they kept.
    rs(ws, msg) {
      const room = ws.room;
      if (!room || room.tutor !== ws || !room.restoring || totalStrokes(room) >= MAX_STROKES) return;
      if (!isStrokeId(msg.id) || room.strokeById.has(msg.id) || !TOOLS.has(msg.tool)) return;
      if (msg.by !== 'tutor' && msg.by !== 'student') return;
      if (!Array.isArray(msg.pts) || msg.pts.length > MAX_STROKE_NUMBERS) return;
      const pts = cleanPoints(msg.pts);
      if (!pts) return;
      room.seq += 1;
      const stroke = { id: msg.id, by: msg.by, tool: msg.tool, pts, seq: room.seq, done: true };
      room.strokes.push(stroke);
      room.strokeById.set(stroke.id, stroke);
    },
  };
}
