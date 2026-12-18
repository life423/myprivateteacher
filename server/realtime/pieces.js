import { MAX_OFFERS, MAX_PIECES, clampPiece, cleanCrop, cleanPieceContent, isFacePiece, nativePieceMetrics, pieceSize, startingWidth } from '../../shared/pieces.js';
import { POINTER_PER_SECOND, isStrokeId } from './limits.js';
import { pagePictureIds } from './pages.js';

export function createPieceHandlers({ allow, broadcast, canDraw, isTutor, otherSide, releasePicture, rememberPicture, roleOf, send, sharedPicture }) {
  // A new piece from a client's description, checked and fitted to the board, or null.
  const makePiece = (room, p) => {
    if (!p || !isStrokeId(p.id) || room.pieces.has(p.id) || room.pieces.size >= MAX_PIECES) return null;
    const content = cleanPieceContent(p.content);
    if (p.content !== undefined && !content) return null;
    // Catalog marks are board ink, independent of uploads or image slots. Their
    // geometry comes from our allowlist, never an arbitrary client crop/glyph.
    const standalone = p.pic == null && content?.kind === 'mark';
    const metrics = standalone && nativePieceMetrics(content);
    const pic = standalone ? null : room.pictures.get(p.pic);
    const crop = metrics ? { x: 0, y: 0, w: metrics.w, h: metrics.h, r: 0 } : cleanCrop(p.crop, pic);
    if (!crop) return null;
    const size = pieceSize(crop, Number.isFinite(p.w) ? p.w : content ? undefined : startingWidth(crop), content);
    const pos = clampPiece(size, p.x, p.y);
    if (!pos) return null;
    room.zTop += 1;
    return { id: p.id, pic: pic?.id ?? null, crop, ...(content && { content }), ...pos, ...size, z: room.zTop, heldBy: null };
  };

  // A part of a picture the tutor gives the student, checked, or null.
  const makeOffer = (room, o, taken = false) => {
    if (!o || !isStrokeId(o.id) || room.offers.has(o.id) || room.offers.size >= MAX_OFFERS) return null;
    const pic = room.pictures.get(o.pic);
    const crop = cleanCrop(o.crop, pic);
    const content = cleanPieceContent(o.content);
    if (o.content !== undefined && !content) return null;
    return crop ? { id: o.id, pic: pic.id, crop, ...(content && { content }), taken } : null;
  };

  // Moves a piece, and resizes it too when a width comes along and this person may resize.
  const placePiece = (room, role, piece, msg) => {
    const canResize = canDraw(room, role) && (role === 'tutor' || !isFacePiece(piece, room.pictures.get(piece.pic)));
    const size = Number.isFinite(msg.w) && canResize ? pieceSize(piece.crop, msg.w, piece.content) : { w: piece.w, h: piece.h };
    const pos = clampPiece(size, msg.x, msg.y);
    if (!pos) return false;
    Object.assign(piece, size, pos);
    return true;
  };

  return {
    // Picture pieces: a window onto one of the session's pictures, placed on the board.
    // The tutor can add any part. The student, while their tools are on, can only take a part
    // the tutor gave them, once, and gets exactly that part whatever their browser asks for.
    'piece:add'(ws, msg) {
      const role = roleOf(ws);
      const room = ws.room;
      if (!role || !canDraw(room, role) || !allow(ws, 'tile', POINTER_PER_SECOND)) return;
      const offer = role === 'student' ? room.offers.get(msg.piece?.offer) : null;
      // A library card's predefined region (its mouth photo): the student may take it themselves,
      // with their tools on. The crop always comes from the card, never from the message.
      const region = role === 'student' && !offer && pagePictureIds(room.board).has(msg.piece?.pic) ? room.pictures.get(msg.piece?.pic)?.regions?.find((r) => r.id === msg.piece?.region) : null;
      if (role === 'student' && !region && (!offer || offer.taken)) return;
      const given = offer
        ? { ...msg.piece, pic: offer.pic, crop: offer.crop, content: offer.content }
        : region
          ? { ...msg.piece, crop: { x: region.x, y: region.y, w: region.w, h: region.h, r: region.r }, content: undefined }
          : msg.piece;
      // A student cannot bypass the face-size restriction by forging the width
      // of a fresh copy. Existing tutor-sized faces keep their current size.
      const newPiece = role === 'student' && isFacePiece(given, room.pictures.get(given?.pic))
        ? { ...given, w: startingWidth(given.crop) }
        : given;
      const piece = makePiece(room, newPiece);
      if (!piece) return;
      rememberPicture(room, piece.pic);
      room.pieces.set(piece.id, piece);
      if (offer) {
        offer.taken = true;
        broadcast(room, { t: 'offer', offer });
      }
      broadcast(room, { t: 'piece:add', piece });
    },
    // Tutor only: give the student a part of a picture to take, once.
    'offer:add'(ws, msg) {
      if (!isTutor(ws)) return;
      const offer = makeOffer(ws.room, msg.offer);
      if (!offer) return;
      rememberPicture(ws.room, offer.pic);
      ws.room.offers.set(offer.id, offer);
      broadcast(ws.room, { t: 'offer', offer });
    },
    'offer:remove'(ws, msg) {
      if (!isTutor(ws) || !ws.room.offers.delete(msg.id)) return;
      broadcast(ws.room, { t: 'offer:remove', id: msg.id });
    },
    // Tutor only: let the student take a part again.
    'offer:reset'(ws, msg) {
      const offer = isTutor(ws) ? ws.room.offers.get(msg.id) : null;
      if (!offer) return;
      offer.taken = false;
      broadcast(ws.room, { t: 'offer', offer });
    },
    // Tutor only, right after a restart: one of the parts they had given the student.
    'rs-offer'(ws, msg) {
      const room = ws.room;
      if (!isTutor(ws) || !room.restoring) return;
      const offer = makeOffer(room, msg.offer, Boolean(msg.offer?.taken));
      if (offer) { room.offers.set(offer.id, offer); room.pictureIds.add(offer.pic); }
    },
    // Like tiles: whoever picks a piece up has it until they drop it.
    'piece:grab'(ws, msg) {
      const role = roleOf(ws);
      const piece = role && ws.room.pieces.get(msg.id);
      if (!piece || !allow(ws, 'tile', POINTER_PER_SECOND)) return;
      if (piece.heldBy && piece.heldBy !== role) return send(ws, { t: 'piece:denied', piece });
      piece.heldBy = role;
      broadcast(ws.room, { t: 'piece:grab', id: piece.id, by: role, z: piece.z });
    },
    'piece:move'(ws, msg) {
      const role = roleOf(ws);
      const piece = role && ws.room.pieces.get(msg.id);
      if (!piece || piece.heldBy !== role || !allow(ws, 'tile', POINTER_PER_SECOND)) return;
      if (!placePiece(ws.room, role, piece, msg)) return;
      send(otherSide(ws.room, role), { t: 'piece:move', id: piece.id, x: piece.x, y: piece.y, w: piece.w, h: piece.h });
    },
    'piece:drop'(ws, msg) {
      const role = roleOf(ws);
      const piece = role && ws.room.pieces.get(msg.id);
      if (!piece) return;
      if (piece.heldBy !== role) return send(ws, { t: 'piece:denied', piece });
      placePiece(ws.room, role, piece, msg);
      piece.heldBy = null;
      broadcast(ws.room, { t: 'piece:drop', piece });
    },
    // Crop an existing piece in place. The source and identity are never replaced.
    'piece:crop'(ws, msg) {
      if (!isTutor(ws)) return;
      const piece = ws.room.pieces.get(msg.id);
      if (!piece) return;
      if (piece.heldBy && piece.heldBy !== 'tutor') return send(ws, { t: 'piece:denied', piece });
      const crop = cleanCrop(msg.crop, ws.room.pictures.get(piece.pic));
      if (!crop) return;
      const size = pieceSize(crop, piece.w, piece.content);
      Object.assign(piece, { crop, ...size, ...clampPiece(size, piece.x, piece.y), heldBy: null });
      broadcast(ws.room, { t: 'piece:drop', piece });
    },
    // Selecting or moving a picture keeps its layer. Only the tutor changes the order.
    'piece:layer'(ws, msg) {
      if (!isTutor(ws) || !allow(ws, 'tile', POINTER_PER_SECOND)) return;
      if (msg.direction !== 'front' && msg.direction !== 'back') return;
      const piece = ws.room.pieces.get(msg.id);
      if (!piece) return;
      if (piece.heldBy && piece.heldBy !== 'tutor') return send(ws, { t: 'piece:denied', piece });
      const ordered = [...ws.room.pieces.values()].filter((p) => p.id !== piece.id).sort((a, b) => a.z - b.z);
      if (msg.direction === 'front') ordered.push(piece);
      else ordered.unshift(piece);
      const layers = ordered.map((p, i) => {
        p.z = i + 1;
        return { id: p.id, z: p.z };
      });
      ws.room.zTop = Math.max(ws.room.zTop, layers.length);
      broadcast(ws.room, { t: 'piece:layer', layers });
    },
    'piece:delete'(ws, msg) {
      if (!isTutor(ws)) return;
      const piece = ws.room.pieces.get(msg.id);
      if (!piece) return;
      if (piece.heldBy && piece.heldBy !== 'tutor') return send(ws, { t: 'piece:denied', piece });
      ws.room.pieces.delete(msg.id);
      broadcast(ws.room, { t: 'piece:delete', id: msg.id });
    },
    // Tutor only: remove this page's session images and their pieces. Native
    // catalog marks have no image to remove, and remain on the board.
    'pieces:clear'(ws) {
      if (!isTutor(ws)) return;
      const room = ws.room;
      const removed = pagePictureIds(room.board);
      for (const [id, piece] of room.pieces) if (piece.pic) room.pieces.delete(id);
      room.offers.clear();
      room.pictureIds.clear();
      room.pictureGeneration++;
      const referenced = new Set([...room.pages.values()].flatMap(page => [...pagePictureIds(page)]));
      for (const id of removed) {
        const picture = room.pictures.get(id);
        if (!picture || referenced.has(id)) continue;
        releasePicture(picture);
        room.pictures.delete(id);
      }
      const pieces = [...room.pieces.values()];
      send(room.tutor, { t: 'pieces', pieces, pictures: [...room.pictures.values()].map(sharedPicture), pictureIds: [], offers: [] });
      send(room.student, { t: 'pieces', pieces, pictures: [], pictureIds: [], offers: [] });
      if (room.sheet && !room.pictures.has(room.sheet.pic)) {
        room.sheet = null;
        for (const side of [room.tutor, room.student]) send(side, { t: 'sheet', sheet: null });
      }
    },
    // Tutor only, right after a restart: one piece of the board they kept (its picture goes up first).
    'rs-piece'(ws, msg) {
      const room = ws.room;
      if (!isTutor(ws) || !room.restoring) return;
      const piece = makePiece(room, msg.piece);
      if (piece) { room.pieces.set(piece.id, piece); if (piece.pic) room.pictureIds.add(piece.pic); }
    },
  };
}
