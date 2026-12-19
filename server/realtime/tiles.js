import { cleanStrip, stripSize } from '../../shared/whiteboard.js';
import { isLineSize } from '../../shared/lines.js';
import { BOX_COUNTS, MAX_TILES, cleanBoxFrame, clampTile, cleanTileText, duplicateTilePosition, nextHome, snapTile, tileKind } from '../../shared/tiles.js';
import { cleanBoxTap, cleanBoxTaps } from '../../shared/soundBoxes.js';
import { POINTER_PER_SECOND, isStrokeId } from './limits.js';

export function createTileHandlers({ allow, broadcast, broadcastBoxes, canDraw, isTutor, otherSide, resetBoxTaps, roleOf, send }) {
  return {
    // Tutor only: new tiles line up on the tray, in the order typed.
    'tile:add'(ws, msg) {
      const room = ws.room;
      if (!isTutor(ws) || !Array.isArray(msg.tiles)) return;
      const added = [];
      for (const item of msg.tiles.slice(0, MAX_TILES)) {
        const text = cleanTileText(item && item.text);
        if (room.tiles.size >= MAX_TILES || !text || !isStrokeId(item.id) || room.tiles.has(item.id)) continue;
        const home = nextHome([...room.tiles.values()], text);
        room.zTop += 1;
        room.order += 1;
        const at = clampTile(text, item.x, item.y) || { x: home.hx, y: home.hy };
        const tile = { id: item.id, text, kind: tileKind(text), ...at, ...home, z: room.zTop, order: room.order, heldBy: null };
        room.tiles.set(tile.id, tile);
        added.push(tile);
      }
      if (added.length) broadcast(room, { t: 'tile:add', tiles: added });
    },

    // Tutor only: a copy has its own id/home and starts in nearby free board space.
    'tile:duplicate'(ws, msg) {
      if (!isTutor(ws)) return;
      const room = ws.room;
      const original = room.tiles.get(msg.id);
      if (!original || room.tiles.size >= MAX_TILES || !isStrokeId(msg.copyId) || room.tiles.has(msg.copyId) || (original.heldBy && original.heldBy !== 'tutor')) return;
      const existing = [...room.tiles.values()];
      const home = nextHome(existing, original.text);
      const at = duplicateTilePosition(original, existing);
      room.zTop += 1;
      room.order += 1;
      const tile = { ...original, id: msg.copyId, ...home, ...at, z: room.zTop, order: room.order, heldBy: null };
      room.tiles.set(tile.id, tile);
      broadcast(room, { t: 'tile:add', tiles: [tile] });
    },

    // Either person picks up a tile; it's theirs until they drop it, so nobody fights over it.
    'tile:grab'(ws, msg) {
      const role = roleOf(ws);
      const tile = role && ws.room.tiles.get(msg.id);
      if (!tile || !allow(ws, 'tile', POINTER_PER_SECOND)) return;
      if (tile.heldBy && tile.heldBy !== role) return send(ws, { t: 'tile:denied', tile });
      ws.room.zTop += 1;
      tile.z = ws.room.zTop;
      tile.heldBy = role;
      broadcast(ws.room, { t: 'tile:grab', id: tile.id, by: role, z: tile.z });
    },

    'tile:move'(ws, msg) {
      const role = roleOf(ws);
      const tile = role && ws.room.tiles.get(msg.id);
      if (!tile || tile.heldBy !== role || !allow(ws, 'tile', POINTER_PER_SECOND)) return;
      const pos = clampTile(tile.text, msg.x, msg.y);
      if (!pos) return;
      Object.assign(tile, pos);
      send(otherSide(ws.room, role), { t: 'tile:move', id: tile.id, x: tile.x, y: tile.y });
    },

    // Dropping settles the tile (into a sound box, if it lands on a free one) and lets go.
    'tile:drop'(ws, msg) {
      const role = roleOf(ws);
      const room = ws.room;
      const tile = role && room.tiles.get(msg.id);
      if (!tile) return;
      if (tile.heldBy !== role) return send(ws, { t: 'tile:denied', tile });
      Object.assign(tile, clampTile(tile.text, msg.x, msg.y) || {});
      Object.assign(tile, snapTile(tile, room.boxes, [...room.tiles.values()], room.boxFrame) || {});
      tile.heldBy = null;
      broadcast(room, { t: 'tile:drop', tile });
    },

    'tile:delete'(ws, msg) {
      if (!isTutor(ws) || !ws.room.tiles.delete(msg.id)) return;
      broadcast(ws.room, { t: 'tile:delete', id: msg.id });
    },

    // Tutor only: swap a tile's letters in place, for word chains (map, mat, sat).
    'tile:edit'(ws, msg) {
      const tile = isTutor(ws) && ws.room.tiles.get(msg.id);
      const text = cleanTileText(msg.text);
      if (!tile || !text) return;
      tile.text = text;
      tile.kind = tileKind(text);
      Object.assign(tile, clampTile(text, tile.x, tile.y));
      broadcast(ws.room, { t: 'tile:edit', tile });
    },

    // Tutor only: every tile back to its home on the tray, packed so there are no gaps.
    'tiles:reset'(ws) {
      if (!isTutor(ws)) return;
      const ordered = [...ws.room.tiles.values()].sort((a, b) => a.order - b.order);
      const placed = [];
      for (const tile of ordered) {
        Object.assign(tile, nextHome(placed, tile.text));
        tile.x = tile.hx;
        tile.y = tile.hy;
        tile.heldBy = null;
        placed.push(tile);
      }
      broadcast(ws.room, { t: 'tiles', tiles: ordered });
    },

    'tiles:clear'(ws) {
      if (!isTutor(ws)) return;
      ws.room.tiles.clear();
      broadcast(ws.room, { t: 'tiles', tiles: [] });
    },

    // Tutor only: show or hide the alphabet strip on both screens.
    'strip:set'(ws, msg) {
      if (!isTutor(ws)) return;
      ws.room.strip = msg.size !== undefined ? cleanStrip(msg.size) : Boolean(msg.on);
      broadcast(ws.room, { t: 'strip:set', on: Boolean(ws.room.strip), size: stripSize(ws.room.strip) });
    },

    // Tutor only: the handwriting lines (big, medium, small or off) on both screens.
    'lines:set'(ws, msg) {
      if (!isTutor(ws) || !isLineSize(msg.size)) return;
      ws.room.lines = msg.size;
      broadcast(ws.room, { t: 'lines:set', size: ws.room.lines });
    },

    // Tutor only: sound boxes off (0) or 2 to 5 of them.
    'boxes:set'(ws, msg) {
      if (!isTutor(ws) || !BOX_COUNTS.includes(msg.count) || !allow(ws, 'boxes:control', 20)) return;
      const room = ws.room;
      if (room.boxes !== msg.count) {
        room.boxes = msg.count;
        resetBoxTaps(room);
      }
      broadcastBoxes(room);
    },

    // Tutor only: move the row of sound boxes or change its size, on both screens.
    'boxes:frame'(ws, msg) {
      if (!isTutor(ws) || !allow(ws, 'boxes:frame', 30)) return;
      ws.room.boxFrame = msg.frame === null ? null : cleanBoxFrame(msg.frame);
      broadcast(ws.room, { t: 'boxes:frame', frame: ws.room.boxFrame });
    },

    // Counter marks are shared, while the tutor retains the exercise settings.
    'boxes:tap'(ws, msg) {
      const role = roleOf(ws);
      if (!role || !canDraw(ws.room, role) || !allow(ws, 'boxes:tap', 20)) return;
      const room = ws.room;
      const tap = cleanBoxTap(msg, room.boxes, room.boxEpoch);
      if (!tap) return;
      room.boxTaps = tap.pressed ? cleanBoxTaps(room.boxes, [...room.boxTaps, tap.index]) : room.boxTaps.filter((index) => index !== tap.index);
      broadcastBoxes(room);
    },

    'boxes:reset'(ws) {
      if (!isTutor(ws) || !allow(ws, 'boxes:control', 20)) return;
      resetBoxTaps(ws.room);
      broadcastBoxes(ws.room);
    },

    // Tutor only, right after a restart: one tile of the board they kept.
    'rs-tile'(ws, msg) {
      const room = ws.room;
      if (!isTutor(ws) || !room.restoring || room.tiles.size >= MAX_TILES) return;
      const t = msg.tile || {};
      const text = cleanTileText(t.text);
      if (!text || !isStrokeId(t.id) || room.tiles.has(t.id)) return;
      const pos = clampTile(text, t.x, t.y);
      const home = clampTile(text, t.hx, t.hy);
      if (!pos || !home) return;
      room.zTop += 1;
      room.order += 1;
      room.tiles.set(t.id, { id: t.id, text, kind: tileKind(text), ...pos, hx: home.x, hy: home.y, z: room.zTop, order: room.order, heldBy: null });
    },
  };
}
