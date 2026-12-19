import { cleanStrip } from '../../shared/whiteboard.js';
import { cleanBoxFrame } from '../../shared/tiles.js';
import { DEFAULT_PAGE_ID, MAX_PAGES, cleanPageTitle, isPageId } from '../../shared/pages.js';
import { randomBytes } from 'node:crypto';
import { DEFAULT_LINES, isLineSize } from '../../shared/lines.js';
import { cleanSoundBoxState } from '../../shared/soundBoxes.js';
import { isPictureId } from '../../shared/pieces.js';
import { MAX_STROKES, totalStrokes } from './limits.js';

const PAGE_FIELDS = ['game', 'strokes', 'strokeById', 'seq', 'tiles', 'pieces', 'offers', 'zTop', 'order', 'strip', 'boxes', 'boxTaps', 'boxEpoch', 'boxFrame', 'lines', 'pictureIds'];

const isRestoreId = (id) => typeof id === 'string' && /^[A-Za-z0-9_-]{1,64}$/.test(id);
export const freshPage = (id = DEFAULT_PAGE_ID, title = 'Board 1') => ({
  id, title, game: null, strokes: [], strokeById: new Map(), seq: 0, tiles: new Map(), pieces: new Map(), offers: new Map(),
  zTop: 0, order: 0, strip: true, boxes: 0, boxTaps: [], boxEpoch: 0, boxFrame: null, lines: DEFAULT_LINES, pictureIds: new Set(),
});
function copyPage(source, id, title) {
  const page = freshPage(id, title);
  for (const field of ['seq', 'zTop', 'order', 'strip', 'boxes', 'boxEpoch', 'boxFrame', 'lines']) page[field] = source[field];
  page.strokes = source.strokes.map(stroke => ({ ...stroke, pts: [...stroke.pts], done: true }));
  page.strokeById = new Map(page.strokes.map(stroke => [stroke.id, stroke]));
  page.tiles = new Map([...source.tiles].map(([key, tile]) => [key, { ...tile, heldBy: null }]));
  page.pieces = new Map([...source.pieces].map(([key, piece]) => [key, { ...piece, crop: { ...piece.crop }, heldBy: null }]));
  page.offers = new Map([...source.offers].map(([key, offer]) => [key, { ...offer, crop: { ...offer.crop } }]));
  page.pictureIds = new Set(source.pictureIds);
  page.boxTaps = [...source.boxTaps];
  page.game = source.game ? JSON.parse(JSON.stringify(source.game)) : null;
  return page;
}
const pageList = room => [...room.pages.values()].map(({ id, title }) => ({ id, title }));
export const pageHeader = room => ({ pageId: room.pageId, pageEpoch: room.pageEpoch, pages: pageList(room) });
export const cachedPage = page => ({
  id: page.id, title: page.title, strip: page.strip, lines: page.lines, boxes: page.boxes, boxTaps: page.boxTaps, boxEpoch: page.boxEpoch, boxFrame: page.boxFrame ?? null,
  strokes: page.strokes.map(({ id, by, tool, pts, seq }) => ({ id, by, tool, pts, seq })),
  tiles: [...page.tiles.values()], pieces: [...page.pieces.values()], offers: [...page.offers.values()], pictureIds: [...pagePictureIds(page)], game: page.game,
});
export const pagePictureIds = (page) => new Set([...page.pictureIds, ...[...page.pieces.values()].map(piece => piece.pic), ...[...page.offers.values()].map(offer => offer.pic)].filter(isPictureId));
// Existing handlers address the active board through these aliases. A staged restore
// temporarily supplies its private target; incomplete pages are never exposed to peers.
export function initializePages(room) {
  const page = freshPage();
  room.pages = new Map([[page.id, page]]);
  room.pageId = page.id;
  room.pageEpoch = 0;
  room.board = page;
  room.restoreTransaction = null;
  for (const field of PAGE_FIELDS) Object.defineProperty(room, field, { enumerable: true, get() { return room.board[field]; }, set(value) { room.board[field] = value; } });
}

export function createPageHandlers({ boardMessage, broadcast, broadcastBoard, cleanGame, isTutor, pageError, preparePageChange, send }) {
  const activatePage = (room, id) => {
    if (!room.pages.has(id) || room.pageEpoch >= Number.MAX_SAFE_INTEGER) return false;
    preparePageChange(room);
    room.pageId = id;
    room.board = room.pages.get(id);
    room.pageEpoch++;
    room.pictureGeneration++;
    broadcastBoard(room, 'page');
    return true;
  };

  return {
    'page:add'(ws, msg) {
      if (!isTutor(ws) || ws.room.restoring) return;
      const room = ws.room;
      if (room.pages.size >= MAX_PAGES) return pageError(ws, 'page-limit');
      const id = msg.id === undefined ? `page-${randomBytes(8).toString('hex')}` : msg.id;
      if (!isPageId(id) || room.pages.has(id)) return pageError(ws, 'page-id');
      const page = freshPage(id, cleanPageTitle(msg.title, `Board ${room.pages.size + 1}`));
      room.pages.set(id, page);
      activatePage(room, id);
    },
    'page:duplicate'(ws, msg) {
      if (!isTutor(ws) || ws.room.restoring) return;
      const room = ws.room;
      const source = room.pages.get(msg.id || room.pageId);
      if (!source) return pageError(ws, 'page-id');
      if (room.pages.size >= MAX_PAGES) return pageError(ws, 'page-limit');
      if (totalStrokes(room) + source.strokes.length > MAX_STROKES) return pageError(ws, 'page-board-full');
      const id = msg.copyId === undefined ? `page-${randomBytes(8).toString('hex')}` : msg.copyId;
      if (!isPageId(id) || room.pages.has(id)) return pageError(ws, 'page-id');
      preparePageChange(room);
      room.pages.set(id, copyPage(source, id, cleanPageTitle(msg.title, `${source.title} copy`)));
      activatePage(room, id);
    },
    'page:switch'(ws, msg) {
      if (!isTutor(ws) || ws.room.restoring) return;
      if (!ws.room.pages.has(msg.id)) return pageError(ws, 'page-id');
      if (msg.id === ws.room.pageId) return send(ws, boardMessage(ws.room));
      activatePage(ws.room, msg.id);
    },
    'page:rename'(ws, msg) {
      if (!isTutor(ws) || ws.room.restoring) return;
      const page = ws.room.pages.get(msg.id);
      if (!page) return pageError(ws, 'page-id');
      page.title = cleanPageTitle(msg.title, page.title);
      broadcast(ws.room, { t: 'pages', ...pageHeader(ws.room) });
    },
    'page:delete'(ws, msg) {
      if (!isTutor(ws) || ws.room.restoring) return;
      const room = ws.room;
      if (!room.pages.has(msg.id)) return pageError(ws, 'page-id');
      if (room.pages.size === 1) return pageError(ws, 'page-last');
      const ids = [...room.pages.keys()];
      const index = ids.indexOf(msg.id);
      if (msg.id === room.pageId) {
        const next = ids[index + 1] || ids[index - 1];
        preparePageChange(room);
        room.pages.delete(msg.id);
        activatePage(room, next);
      } else {
        room.pages.delete(msg.id);
        broadcast(room, { t: 'pages', ...pageHeader(room) });
      }
    },
    // A restart restore is assembled privately and published only at commit.
    'pages:restore'(ws, msg) {
      const room = ws.room;
      if (!isTutor(ws) || !room.restoring || !isRestoreId(msg.restoreId)) return;
      const previous = room.restoreTransaction;
      // Repeating the same begin is idempotent. Only its connected tutor may
      // replace an unpublished draft after a failed upload or interrupted replay.
      if (previous && (previous.tutor !== ws || previous.id === msg.restoreId)) return;
      if (!Array.isArray(msg.pages) || !msg.pages.length || msg.pages.length > MAX_PAGES) return;
      const pages = new Map();
      for (const meta of msg.pages) {
        if (!isPageId(meta?.id) || pages.has(meta.id)) return;
        pages.set(meta.id, freshPage(meta.id, cleanPageTitle(meta.title, `Board ${pages.size + 1}`)));
      }
      if (!pages.has(msg.activePageId)) return;
      // Do not disturb a valid draft for an invalid retry. Once replaced, old
      // replay packets fail their restore id and in-flight HTTP tickets go stale.
      if (previous) room.pictureGeneration++;
      room.restoreTransaction = { id: msg.restoreId, tutor: ws, pages, activePageId: msg.activePageId, targetId: null, initialized: new Set() };
    },
    'page:restore'(ws, msg) {
      const room = ws.room;
      const transaction = room?.restoreTransaction;
      if (!isTutor(ws) || !room.restoring || !transaction || transaction.tutor !== ws || transaction.id !== msg.restoreId) return;
      const page = transaction.pages.get(msg.id);
      if (!page) return;
      page.strip = cleanStrip(msg.strip);
      page.boxFrame = cleanBoxFrame(msg.boxFrame);
      page.lines = isLineSize(msg.lines) ? msg.lines : DEFAULT_LINES;
      Object.assign(page, cleanSoundBoxState(msg));
      page.game = msg.game === null || msg.game === undefined ? null : cleanGame(msg.game) ?? null;
      if (Array.isArray(msg.pictureIds)) for (const id of msg.pictureIds) if (room.pictures.has(id)) page.pictureIds.add(id);
      transaction.targetId = page.id;
      transaction.initialized.add(page.id);
    },
  };
}
