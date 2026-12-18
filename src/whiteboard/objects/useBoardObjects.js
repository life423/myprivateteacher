import { useMemo } from 'react';
import { MAX_TILES } from '../../../shared/tiles.js';
import { MAX_PIECES, cleanCrop, cleanPieceContent, clampPiece, nativePieceMetrics, pieceSize } from '../../../shared/pieces.js';
import { getTeachingMark } from '../../../shared/teachingMarks.js';
import { findPicturePlacement, picturePlacement, picturePlacementObstacles, PICTURE_RESERVATION_MS } from './picturePlacement.js';

export function useBoardObjects({
  role, pageSession, actionScope, actionVersion, sendPageMessage, sendThrottled, cancelThrottled,
  tiles, pictures, pieces, pendingPieces, lastPlacement, renderTiles, makeId,
}) {
  // Tiles. Dragging is shown here straight away; the server confirms the final spot on drop.
  const tileActions = useMemo(
    () => {
      const allowed = () => pageSession.current.ready && pageSession.current.current(actionScope);
      const sendBound = message => sendPageMessage(message, actionScope);
      return {
        grab(id) {
          if (!allowed()) return null;
          const tile = tiles.current.get(id);
          if (!tile) return;
          tile.heldBy = role;
          tile.z = Math.max(0, ...[...tiles.current.values()].map((t) => t.z)) + 1;
          renderTiles();
          sendBound({ t: 'tile:grab', id });
        },
        move(id, x, y) {
          if (!allowed()) return null;
          const tile = tiles.current.get(id);
          if (!tile) return;
          tile.x = x;
          tile.y = y;
          renderTiles();
          sendThrottled('tile', { t: 'tile:move', id, x, y });
        },
        drop(id, x, y) {
          if (!allowed()) return null;
          cancelThrottled('tile');
          const tile = tiles.current.get(id);
          if (tile) tile.heldBy = null;
          renderTiles();
          sendBound({ t: 'tile:drop', id, x, y });
        },
        remove(id) {
          if (!allowed()) return null;
          if (role === 'tutor') sendBound({ t: 'tile:delete', id });
        },
        duplicate(id) {
          if (!allowed()) return null;
          if (role !== 'tutor' || !tiles.current.has(id) || tiles.current.size >= MAX_TILES) return null;
          const copyId = makeId('tile');
          sendBound({ t: 'tile:duplicate', id, copyId });
          return copyId;
        },
      };
    },
    [role, renderTiles, sendThrottled, cancelThrottled, actionVersion],
  );


  // Picture pieces work like tiles: shown straight away here, confirmed by the server on drop.
  const pieceActions = useMemo(
    () => {
      const allowed = () => pageSession.current.ready && pageSession.current.current(actionScope);
      const sendBound = message => sendPageMessage(message, actionScope);
      const add = ({ offer, region, pic, crop, content: suppliedContent, x, y, w, automatic = false, centre, bounds, preferredWidth, shrink = false }) => {
        if (!allowed()) return null;
        const obstacles = picturePlacementObstacles([...pieces.current.values()], pendingPieces.current);
        if (obstacles.length >= MAX_PIECES) {
          lastPlacement.current = { error: `Up to ${MAX_PIECES} pictures, parts or marks fit on this board. Remove one before adding another.` };
          return null;
        }
        const content = cleanPieceContent(suppliedContent);
        const standalone = pic == null && content?.kind === 'mark';
        if (standalone && role !== 'tutor') return null;
        const metrics = standalone && nativePieceMetrics(content);
        const picture = standalone ? null : pictures.current.get(pic);
        const chosen = metrics ? { x: 0, y: 0, w: metrics.w, h: metrics.h, r: 0 } : cleanCrop(crop, picture);
        if (!chosen) {
          lastPlacement.current = { error: 'This picture is not available in the lesson yet. Please try again.' };
          return null;
        }
        const size = pieceSize(chosen, w, content);
        let placed;
        if (!automatic) placed = clampPiece(size, x, y);
        else if (standalone) {
          const at = findPicturePlacement(size, centre, { pieces: obstacles, bounds });
          placed = at && { ...at, w: size.w, placement: at };
        } else placed = picturePlacement(picture, centre, { pieces: obstacles, bounds, crop: chosen, preferredWidth, content, shrink });
        if (!placed) return null;
        const id = makeId('piece');
        const piece = { id, offer, region, pic: standalone ? null : pic, crop: chosen, ...(content && { content }), x: placed.x, y: placed.y, w: automatic ? placed.w : size.w };
        const reserved = { ...piece, h: pieceSize(chosen, piece.w, content).h };
        pendingPieces.current.set(id, { piece: reserved, expiresAt: Date.now() + PICTURE_RESERVATION_MS });
        lastPlacement.current = placed.placement || { crowded: false, visible: true, overlaps: 0 };
        sendBound({ t: 'piece:add', piece });
        return id;
      };
      return {
        add,
        addMark(mark, options = {}) {
          const definition = getTeachingMark(mark);
          if (!definition || role !== 'tutor') return null;
          return add({ ...options, pic: null, content: { kind: 'mark', mark }, w: definition.defaultWidth, automatic: true });
        },
        duplicate(id, { bounds, centre } = {}) {
          if (!allowed()) return null;
          const p = pieces.current.get(id);
          if (!p) return null;
          const obstacles = picturePlacementObstacles([...pieces.current.values()], pendingPieces.current);
          if (obstacles.length >= MAX_PIECES) {
            lastPlacement.current = { error: `Up to ${MAX_PIECES} pictures or parts fit on this board. Remove one before adding another.` };
            return null;
          }
          const size = pieceSize(p.crop, p.w, p.content);
          const at = findPicturePlacement(size, centre || { x: p.x + p.w / 2, y: p.y + p.h / 2 }, { pieces: obstacles, bounds });
          if (!at) return null;
          const copyId = makeId('piece');
          const content = cleanPieceContent(p.content);
          const piece = { id: copyId, pic: p.pic, crop: p.crop, ...(content && { content }), x: at.x, y: at.y, w: p.w };
          pendingPieces.current.set(copyId, { piece: { ...piece, h: size.h }, expiresAt: Date.now() + PICTURE_RESERVATION_MS });
          lastPlacement.current = at;
          sendBound({ t: 'piece:add', piece });
          return copyId;
        },
        placementStatus() { return lastPlacement.current; },
        grab(id) {
          if (!allowed()) return null;
          const p = pieces.current.get(id);
          if (!p) return;
          p.heldBy = role;
          renderTiles();
          sendBound({ t: 'piece:grab', id });
        },
        move(id, x, y, w) {
          if (!allowed()) return null;
          const p = pieces.current.get(id);
          if (!p) return;
          const width = w ?? p.w;
          Object.assign(p, { x, y, ...pieceSize(p.crop, width, p.content) });
          renderTiles();
          sendThrottled('piece', { t: 'piece:move', id, x, y, w });
        },
        drop(id, x, y, w) {
          if (!allowed()) return null;
          cancelThrottled('piece');
          const p = pieces.current.get(id);
          if (p) p.heldBy = null;
          renderTiles();
          sendBound({ t: 'piece:drop', id, x, y, w });
        },
        remove(id) {
          if (!allowed()) return null;
          sendBound({ t: 'piece:delete', id });
        },
        crop(id, crop) {
          if (!allowed()) return null;
          const piece = pieces.current.get(id);
          const chosen = piece && cleanCrop(crop, pictures.current.get(piece.pic));
          if (role !== 'tutor' || !chosen || (piece.heldBy && piece.heldBy !== 'tutor')) return false;
          sendBound({ t: 'piece:crop', id, crop: chosen });
          return true;
        },
        layer(id, direction) {
          if (!allowed()) return null;
          if (role === 'tutor' && (direction === 'front' || direction === 'back')) {
            sendBound({ t: 'piece:layer', id, direction });
          }
        },
      };
    },
    [role, renderTiles, sendThrottled, cancelThrottled, actionVersion],
  );

  return { tileActions, pieceActions };
}
