import { clamp, cleanStrip, isRoomCode, STAGE } from '../shared/whiteboard.js';
import { cleanBoxFrame } from '../shared/tiles.js';
import { DRAW_PER_SECOND } from './realtime/limits.js';
import { createPageHandlers, initializePages, pagePictureIds, pageHeader, cachedPage, freshPage } from './realtime/pages.js';
import { createDrawingHandlers } from './realtime/drawing.js';
import { createInkHandlers, inkFor } from './realtime/sheetInk.js';
import { createTileHandlers } from './realtime/tiles.js';
import { createPointerHandlers, HAND_SIDES, freshHands, letGo, publicHand } from './realtime/pointers.js';
import { createPieceHandlers } from './realtime/pieces.js';
import { createSignalingHandlers } from './realtime/signaling.js';
import { cleanPictureMetadata } from '../shared/pictureMetadata.js';
import { PAGE_COMMANDS, PAGE_MUTATIONS, matchesPageScope } from '../shared/pages.js';
import { WebSocketServer } from 'ws';
import { randomBytes, randomInt } from 'node:crypto';
import { DEFAULT_LINES, isLineSize } from '../shared/lines.js';
import { DEFAULT_HAND_SIZE } from '../shared/handSizes.js';
import { cleanSoundBoxState, nextBoxEpoch } from '../shared/soundBoxes.js';
import { MAX_PICTURE_SIDE, isPictureId, uploadKind, uploadLimit } from '../shared/pieces.js';
import { BINGO_VERSION, LADDER_VERSION } from '../shared/games.js';
import { cleanGame, cleanStudentAct, gameForStudent } from './realtime/games.js';

// Live rooms for the Alphabet Whiteboard: one tutor and one student per room.
// Pointers go both ways. The board is an ordered list of strokes (pen ink or
// eraser paths) that the server keeps and both screens replay. Rooms live in
// memory, so the app has to run as a single replica.

const REPLACED = 4000; // close code: the same person connected again somewhere else

const isKey = (value) => typeof value === 'string' && value.length === 32;

// A part of the board (x, y, w, h in board units), tidied up, or null.
function viewRect(m) {
  if (![m.x, m.y, m.w, m.h].every(Number.isFinite)) return null;
  const x = clamp(Math.round(m.x), 0, STAGE.width);
  const y = clamp(Math.round(m.y), 0, STAGE.height);
  const w = Math.min(Math.round(m.w), STAGE.width - x);
  const h = Math.min(Math.round(m.h), STAGE.height - y);
  return w >= 20 && h >= 20 ? { x, y, w, h } : null;
}

const PAGE_EVENTS = new Set([...PAGE_MUTATIONS, 'ack', 'tile:denied', 'tiles', 'piece:denied', 'pic:add', 'pieces', 'offer', 'pages']);
const RESTORE_PACKETS = new Set(['rs', 'rs-tile', 'rs-piece', 'rs-offer']);

const MAX_LIBRARY_PICTURES = 32; // library cards a session may hold; uploads have their own limit

// A library card's predefined Magic Select regions (its mouth photo), checked: up to 8, each a
// named box inside the picture.
function cleanRegions(list, w, h) {
  if (!Array.isArray(list)) return [];
  return list.slice(0, 8).flatMap((r) => {
    const n = (v) => Math.round(Number(v));
    const region = { id: String(r?.id || ''), label: String(r?.label || r?.id || '').slice(0, 40), x: n(r?.x), y: n(r?.y), w: n(r?.w), h: n(r?.h), r: Math.max(0, n(r?.r) || 0) };
    const ok =
      /^[a-z][a-z0-9-]{0,23}$/.test(region.id) &&
      [region.x, region.y, region.w, region.h].every(Number.isFinite) &&
      region.x >= 0 && region.y >= 0 && region.w >= 8 && region.h >= 8 && region.x + region.w <= w && region.y + region.h <= h;
    return ok ? [region] : [];
  });
}

// What both screens learn about a picture: its size, plus a library card's id, title and regions.
function sharedPicture({ id, w, h, regions, library, title, material }) {
  return { id, w, h, ...(regions?.length ? { regions } : {}), ...(library ? { library } : {}), ...cleanPictureMetadata({ title, material }) };
}

// Azure's ingress appends the real client address as the last X-Forwarded-For entry.
function clientIp(req) {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded) return forwarded.split(',').pop().trim();
  return req.socket.remoteAddress || 'unknown';
}

export function attachRealtime(server, options = {}) {
  const {
    allowedOrigins = new Set(),
    // (origin, host) => boolean. Defaults to exact matches against allowedOrigins.
    allowOrigin = (origin) => allowedOrigins.has(origin),
    tutorGraceMs = 60_000,
    // How long a lesson the tutor ended can be started again on the same code, with the
    // student's finished screen still waiting to go back in.
    endedLessonMs = 2 * 60 * 60_000,
    maxRooms = 500,
    maxRoomsPerIp = 10,
    joinAttemptsPerWindow = 30,
    joinWindowMs = 5 * 60_000,
    heartbeatMs = 25_000,
    turn = {}, // { host, secret, tls } for the TURN relay; without a secret, calls use STUN only
    maxPictureBytes = 200 * 1024 * 1024, // every room's pictures together, since they live in memory
    // May this person start a new lesson? Given their cookie header; answers { ok, reason }.
    canStartLesson = async () => ({ ok: true }),
    // Told 'started' for each new lesson and 'student-joined' when a student first joins one (counts only).
    onLessonEvent = () => {},
  } = options;
  const tell = (what) => { try { onLessonEvent(what); } catch { /* counting never breaks a lesson */ } };

  const rooms = new Map();
  // Lessons the tutor ended: code -> { key, studentKey, waiters, timer }. Only the same tutor
  // (same code and key) can start one again, and only its student is told.
  const ended = new Map();
  const stopWaiting = (ws) => {
    const entry = ws.waitingFor && ended.get(ws.waitingFor);
    if (entry) entry.waiters.delete(ws);
    ws.waitingFor = null;
  };
  const wait = (ws, code) => {
    stopWaiting(ws);
    const entry = ended.get(code);
    if (!entry) return;
    entry.waiters.add(ws);
    ws.waitingFor = code;
  };
  const forgetEnded = (code) => {
    const entry = ended.get(code);
    if (!entry) return null;
    clearTimeout(entry.timer);
    ended.delete(code);
    for (const ws of entry.waiters) ws.waitingFor = null;
    return entry;
  };
  const rememberEnded = (room) => {
    forgetEnded(room.code);
    const entry = { key: room.key, studentKey: room.studentKey, waiters: new Set(), timer: setTimeout(() => forgetEnded(room.code), endedLessonMs) };
    entry.timer.unref?.();
    ended.set(room.code, entry);
    if (room.student) wait(room.student, room.code);
  };
  // Opaque, server-only tickets bind asynchronous picture writes to one lesson state.
  const pictureWrites = new WeakMap();
  const joinAttempts = new Map();
  const wss = new WebSocketServer({ noServer: true, maxPayload: 64 * 1024 });
  let pictureBytes = 0;
  const releasePicture = picture => { pictureBytes -= picture.bytes?.length || 0; };

  const send = (ws, msg) => {
    if (!ws || ws.readyState !== ws.OPEN) return;
    const room = ws.room;
    if (room && msg.t === 'pic:add' && room.student === ws && (room.restoring || !pagePictureIds(room.board).has(msg.pic?.id))) return;
    const scope = room && PAGE_EVENTS.has(msg.t) && (ws.pageScoped || room.pageEpoch > 0 || room.pages.size > 1) ? { pageId: room.pageId, pageEpoch: room.pageEpoch } : {};
    ws.send(JSON.stringify({ ...scope, ...msg }));
  };

  const roleOf = (ws) => {
    const room = ws.room;
    if (!room) return null;
    if (room.tutor === ws) return 'tutor';
    if (room.student === ws) return 'student';
    return null;
  };
  const otherSide = (room, role) => (role === 'tutor' ? room.student : room.tutor);
  const canDraw = (room, role) => role === 'tutor' || (role === 'student' && room.tools);

  // A per-second budget for each kind of message on a socket.
  const allow = (ws, kind, perSecond) => {
    const now = Date.now();
    const bucket = ws.budget[kind] || (ws.budget[kind] = { start: now, count: 0 });
    if (now - bucket.start >= 1000) {
      bucket.start = now;
      bucket.count = 0;
    }
    bucket.count += 1;
    return bucket.count <= perSecond;
  };

  const boardMessage = (room, reason = 'sync', role = 'tutor') => {
    const board = room.restoring && role === 'student' ? freshPage(room.pageId) : room.board;
    return {
      t: 'board',
      reason,
      ...pageHeader(room),
      tools: room.tools,
      withheld: [...room.withheld],
      hands: publicHands(room),
      handSize: room.handSize,
      strip: board.strip,
      boxes: board.boxes,
      boxTaps: board.boxTaps,
      boxEpoch: board.boxEpoch,
      boxFrame: board.boxFrame ?? null,
      lines: board.lines,
      strokes: board.strokes.map(({ id, by, tool, pts, seq }) => ({ id, by, tool, pts, seq })),
      tiles: [...board.tiles.values()],
      pictureIds: [...pagePictureIds(board)],
      pictures: [...room.pictures.values()].filter(pic => role === 'tutor' || pagePictureIds(board).has(pic.id)).map(sharedPicture),
      pieces: [...board.pieces.values()],
      offers: [...board.offers.values()],
      game: role === 'student' ? gameForStudent(board.game, room.student) : board.game,
    };
  };

  const broadcast = (room, msg) => {
    send(room.tutor, msg);
    send(room.student, msg);
  };

  const broadcastBoxes = (room) => broadcast(room, { t: 'boxes:set', count: room.boxes, taps: room.boxTaps, epoch: room.boxEpoch });
  const resetBoxTaps = (room) => {
    room.boxTaps = [];
    room.boxEpoch = nextBoxEpoch(room.boxEpoch);
  };

  const publicHands = (room) => ({ r: publicHand(room.hands.r), l: publicHand(room.hands.l) });
  const sendHand = (room, side) => broadcast(room, { t: 'hand', side, ...publicHand(room.hands[side]) });
  // Lets go of whatever this person holds.
  const releaseHands = (room, role) => {
    for (const side of HAND_SIDES) {
      if (room.hands[side].by !== role) continue;
      letGo(room.hands[side]);
      sendHand(room, side);
    }
  };

  const isTutor = (ws) => Boolean(ws.room && ws.room.tutor === ws);

  const broadcastBoard = (room, reason) => {
    send(room.tutor, boardMessage(room, reason, 'tutor'));
    send(room.student, boardMessage(room, reason, 'student'));
  };

  const sendPresence = (room) => {
    const msg = { t: 'presence', tutor: Boolean(room.tutor), student: Boolean(room.student) };
    send(room.tutor, {
      ...msg,
      ...(room.tutor?.ladderVersion === LADDER_VERSION && { ladderReady: !room.student || room.student.ladderVersion === LADDER_VERSION }),
      ...(room.tutor?.bingoVersion === BINGO_VERSION && { bingoReady: !room.student || room.student.bingoVersion === BINGO_VERSION }),
    });
    send(room.student, msg);
  };

  // Ends whatever stroke this socket was drawing and tells the other person.
  const finishStroke = (ws, room) => {
    const stroke = ws.openStroke && room.strokeById.get(ws.openStroke);
    ws.openStroke = null;
    if (!stroke || stroke.done) return;
    stroke.done = true;
    send(otherSide(room, stroke.by), { t: 'e', id: stroke.id });
  };

  // Lets go of any tile this socket was dragging.
  const releaseTiles = (ws, room) => {
    const role = room.tutor === ws ? 'tutor' : room.student === ws ? 'student' : null;
    if (!role) return;
    for (const tile of room.tiles.values()) {
      if (tile.heldBy !== role) continue;
      tile.heldBy = null;
      send(otherSide(room, role), { t: 'tile:drop', tile });
    }
    for (const piece of room.pieces.values()) {
      if (piece.heldBy !== role) continue;
      piece.heldBy = null;
      send(otherSide(room, role), { t: 'piece:drop', piece });
    }
  };

  // Pictures only live as long as their room, or until the tutor clears them.
  const forgetPictures = (room) => {
    room.pictureGeneration += 1;
    for (const pic of room.pictures.values()) releasePicture(pic);
    room.pictures.clear();
    room.withheld.clear();
    room.sheet = null;
    room.ink?.clear();
    for (const page of room.pages.values()) { page.pictureIds.clear(); page.offers.clear(); }
  };

  const closeRoom = (room, reason) => {
    clearTimeout(room.closeTimer);
    // The sockets may enter another lesson. No old ownership timer may send
    // this room’s hand state through them after the lesson has ended.
    for (const side of HAND_SIDES) letGo(room.hands[side]);
    forgetPictures(room);
    if (rooms.get(room.code) === room) rooms.delete(room.code);
    if (reason === 'ended') rememberEnded(room);
    for (const ws of [room.tutor, room.student]) {
      if (!ws) continue;
      ws.room = null;
      ws.openStroke = null;
      send(ws, { t: 'closed', reason });
    }
  };

  const leaveRoom = (ws) => {
    const room = ws.room;
    if (!room) return;
    finishStroke(ws, room);
    releaseTiles(ws, room);
    ws.room = null;
    if (room.tutor === ws) {
      room.tutor = null;
      delete room.pointers.tutor;
      releaseHands(room, 'tutor');
      clearTimeout(room.closeTimer);
      room.closeTimer = setTimeout(() => closeRoom(room, 'tutor-left'), tutorGraceMs);
    } else if (room.student === ws) {
      room.student = null;
      delete room.pointers.student;
      releaseHands(room, 'student');
    }
    sendPresence(room);
  };

  const replace = (room, oldWs, newWs) => {
    if (!oldWs || oldWs === newWs) return;
    finishStroke(oldWs, room);
    oldWs.room = null;
    oldWs.close(REPLACED, 'replaced');
  };

  const newCode = () => {
    for (let i = 0; i < 100; i += 1) {
      const code = String(randomInt(1000, 10000));
      if (!rooms.has(code) && !ended.has(code)) return code;
    }
    return null;
  };

  // Only wrong codes count toward the join limit: it's there to stop someone guessing codes,
  // so joining a real room (or coming back to it) never uses it up. Refused tries don't count
  // either, so waiting always clears it.
  const missesOf = (ip) => (joinAttempts.get(ip) || []).filter((t) => Date.now() - t < joinWindowMs);
  const tooManyMisses = (ip) => missesOf(ip).length >= joinAttemptsPerWindow;
  const recordMiss = (ip) => joinAttempts.set(ip, [...missesOf(ip), Date.now()]);

  const cleanSheet = (value, room) => {
    if (!value || typeof value !== 'object' || !isPictureId(value.pic) || !room.pictures.has(value.pic)) return null;
    const number = (n, low, high, fallback) => (Number.isFinite(n) ? Math.min(high, Math.max(low, n)) : fallback);
    return {
      pic: value.pic,
      mode: value.mode === 'full' ? 'full' : 'side',
      share: Math.round(number(value.share, 0.25, 0.75, 0.4) * 1000) / 1000,
      y: Math.round(number(value.y, 0, 1, 0) * 10000) / 10000,
      free: value.free === true,
      n: Math.round(number(value.n, 0, 1e9, 0)),
    };
  };
  // After a restart, the pictures the tutor had taken back stay taken back.
  const restoreWithheld = (room, ids) => {
    room.withheld = new Set(Array.isArray(ids) ? ids.filter(id => isPictureId(id) && room.pictures.has(id)).slice(0, 200) : []);
  };
  const rememberPicture = (room, id) => {
    const picture = room.pictures.get(id);
    if (!picture || room.pictureIds.has(id)) return;
    room.pictureIds.add(id);
    // A source may already exist globally on a different page. Tell the student
    // its dimensions/regions before the first placement referencing it arrives.
    broadcast(room, { t: 'pic:add', pic: sharedPicture(picture) });
  };
  const preparePageChange = room => {
    for (const ws of [room.tutor, room.student]) if (ws) { finishStroke(ws, room); releaseTiles(ws, room); }
    releaseHands(room, 'tutor');
    releaseHands(room, 'student');
    room.pointers = {};
  };

  const pageError = (ws, reason) => send(ws, { t: 'error', reason, ...pageHeader(ws.room) });
  const access = { allow, broadcast, canDraw, isTutor, otherSide, roleOf, send };
  const handlers = {
    ...createPageHandlers({ ...access, boardMessage, broadcastBoard, cleanGame, pageError, preparePageChange }),
    ...createDrawingHandlers({ ...access, broadcastBoard, finishStroke, preparePageChange, releaseHands, resetBoxTaps }),
    ...createInkHandlers(access),
    ...createTileHandlers({ ...access, broadcastBoxes, resetBoxTaps }),
    ...createPointerHandlers({ ...access, publicHands, sendHand }),
    ...createPieceHandlers({ ...access, releasePicture, rememberPicture, sharedPicture }),
    ...createSignalingHandlers({ ...access, turn }),

    // The whiteboard's games (bridge, Phoneme Pop, Word Ladder). The tutor's copy is the one that counts: the tutor sets the game
    // (or null, to put the bridge away) and the student's screen follows it. The student's moves
    // go to the tutor to apply.
    game(ws, msg) {
      const room = ws.room;
      if (!room || room.tutor !== ws || !allow(ws, 'game', DRAW_PER_SECOND)) return;
      const game = msg.game === null ? null : cleanGame(msg.game);
      if (game === undefined) return;
      room.game = game;
      const view = gameForStudent(game, room.student);
      // Announcements belong to the live action, never a saved page or reconnect.
      const announce = (view?.kind === 'ladder' || view?.kind === 'bingo') && msg.announce === true;
      send(room.student, { t: 'game', game: view, ...(announce && { announce: true }) });
    },
    'game:act'(ws, msg) {
      const room = ws.room;
      if (!room || room.student !== ws || !room.game || !allow(ws, 'game:act', DRAW_PER_SECOND)) return;
      // What a student may send depends on the game that's on (see shared/games.js)
      if (room.game.kind === 'ladder' && ws.ladderVersion !== LADDER_VERSION) return;
      if (room.game.kind === 'bingo' && ws.bingoVersion !== BINGO_VERSION) return;
      const act = cleanStudentAct(room.game, msg.act);
      if (act) send(room.tutor, { t: 'game:act', act });
    },
    // A tutor opens a room, or takes theirs back after a reconnect or a server restart.
    create(ws, msg, cleared = false) {
      let room = isRoomCode(msg.code) ? rooms.get(msg.code) : undefined;
      if (room && room.key !== msg.key) room = undefined;
      // A new lesson needs the go-ahead (once billing is on: a signed-in tutor with a trial or
      // plan). Rejoining your own lesson, with its key, never does, so nobody is cut off mid-lesson.
      if (!room && !cleared) {
        if (ws.checking) return;
        ws.checking = true;
        Promise.resolve()
          .then(() => canStartLesson(ws.cookie))
          .catch(() => ({ ok: false, reason: 'unavailable' }))
          .then((verdict) => {
            ws.checking = false;
            if (ws.readyState !== 1) return;
            if (verdict?.ok) handlers.create(ws, msg, true);
            else send(ws, { t: 'error', reason: verdict?.reason || 'plan' });
          });
        return;
      }
      let fresh = false;
      if (!room) {
        const again = isRoomCode(msg.code) && isKey(msg.key) && ended.get(msg.code)?.key === msg.key;
        const reuse = isRoomCode(msg.code) && isKey(msg.key) && !rooms.has(msg.code) && (!ended.has(msg.code) || again);
        const code = reuse ? msg.code : newCode();
        let owned = 0;
        for (const r of rooms.values()) if (r.ip === ws.ip) owned += 1;
        if (!code || rooms.size >= maxRooms || owned >= maxRoomsPerIp) return send(ws, { t: 'error', reason: 'busy' });
        room = {
          code,
          key: reuse ? msg.key : randomBytes(16).toString('hex'),
          ip: ws.ip,
          tutor: null,
          student: null,
          studentKey: null,
          closeTimer: null,
          tools: false,
          pointers: {},
          hands: freshHands(),
          handSize: DEFAULT_HAND_SIZE,
          pictures: new Map(), // immutable room sources; page placements reference their ids
          withheld: new Set(), // pictures the tutor took back from the student
          pictureGeneration: 0,
          // After a restart the tutor's browser hands back its copy of the board.
          restoring: reuse,
          studentCounted: reuse && !again, // a lesson coming back after a restart already counted its student
        };
        initializePages(room);
        rooms.set(code, room);
        fresh = true;
        if (!reuse || again) tell('started'); // not a lesson coming back after a restart
        // The tutor is teaching again on the code they ended: their student's finished
        // screen keeps its seat and goes back in.
        const previous = reuse && again ? forgetEnded(code) : null;
        if (previous) {
          room.studentKey = previous.studentKey;
          for (const waiter of previous.waiters) send(waiter, { t: 'reopened', code });
        }
      }
      if (ws.room !== room) leaveRoom(ws);
      clearTimeout(room.closeTimer);
      if (room.tutor !== ws && room.restoreTransaction) room.restoreTransaction = null;
      replace(room, room.tutor, ws);
      room.tutor = ws;
      ws.bingoVersion = msg.bingoVersion;
      ws.ladderVersion = msg.ladderVersion;
      room.pictureGeneration += 1;
      ws.room = room;
      if (msg.pageProtocol === 1) ws.pageScoped = true;
      send(ws, { t: 'room', role: 'tutor', code: room.code, key: room.key, fresh, restoring: room.restoring, ...pageHeader(room) });
      sendPresence(room);
      if (!fresh || (msg.pageProtocol === 1 && !room.restoring)) send(ws, boardMessage(room));
      if (room.sheet && room.pictures.has(room.sheet.pic)) send(ws, { t: 'sheet', sheet: room.sheet });
      if (room.ink?.size) send(ws, { t: 'ink:all', ink: inkFor(room) });
      if (!fresh && msg.pageProtocol === 1 && !room.restoring) {
        for (const page of room.pages.values()) if (page.id !== room.pageId) {
          send(ws, { t: 'page:cache', pageId: room.pageId, pageEpoch: room.pageEpoch, board: cachedPage(page) });
        }
      }
      if (room.pointers.student) send(ws, { t: 'p', ...room.pointers.student });
    },

    // A student joins with their tutor's code. Their key lets them take back
    // their own seat after a dropped connection.
    join(ws, msg) {
      if (tooManyMisses(ws.ip)) return send(ws, { t: 'error', reason: 'slow-down' });
      const room = isRoomCode(msg.code) ? rooms.get(msg.code) : undefined;
      const over = !room && isRoomCode(msg.code) ? ended.get(msg.code) : undefined;
      if (over && isKey(msg.key) && msg.key === over.studentKey) {
        // This lesson's student came back to its finished screen (a refresh or a dropped
        // connection): say it is over, and keep them ready to go back in.
        if (ws.room) leaveRoom(ws);
        wait(ws, msg.code);
        return send(ws, { t: 'closed', reason: 'ended' });
      }
      if (!room) {
        recordMiss(ws.ip);
        return send(ws, { t: 'error', reason: 'no-room' });
      }
      const returning = isKey(msg.key) && msg.key === room.studentKey;
      if (room.student && room.student !== ws && !returning) return send(ws, { t: 'error', reason: 'room-full' });
      if (!room.studentCounted) { room.studentCounted = true; tell('student-joined'); } // once per lesson
      if (ws.room !== room) leaveRoom(ws);
      stopWaiting(ws);
      replace(room, room.student, ws);
      room.student = ws;
      ws.bingoVersion = msg.bingoVersion;
      ws.ladderVersion = msg.ladderVersion;
      room.studentKey = returning ? msg.key : randomBytes(16).toString('hex');
      ws.room = room;
      send(ws, { t: 'room', role: 'student', code: room.code, key: room.studentKey, restoring: room.restoring, ...pageHeader(room) });
      sendPresence(room);
      send(ws, boardMessage(room, 'sync', 'student'));
      if (room.sheet && room.pictures.has(room.sheet.pic)) {
        send(ws, { t: 'pic:add', pic: sharedPicture(room.pictures.get(room.sheet.pic)) });
        send(ws, { t: 'sheet', sheet: room.sheet });
      }
      if (room.ink?.size) send(ws, { t: 'ink:all', ink: inkFor(room) });
      if (room.pointers.tutor) send(ws, { t: 'p', ...room.pointers.tutor });
      if (returning && room.pointers.student) {
        const { x, y, l } = room.pointers.student;
        send(ws, { t: 'moved', x, y, l });
      }
    },

    // Tutor only: the restore is complete, so everyone gets the board.
    restored(ws, msg) {
      const room = ws.room;
      if (!room || room.tutor !== ws || !room.restoring) return;
      const transaction = room.restoreTransaction;
      if (transaction) {
        if (transaction.tutor !== ws || transaction.id !== msg.restoreId || !transaction.pages.has(msg.activePageId) || transaction.initialized.size !== transaction.pages.size) return;
        room.pages = transaction.pages;
        room.pageId = msg.activePageId;
        room.board = room.pages.get(room.pageId);
        room.pageEpoch++;
        room.pictureGeneration++;
        room.restoreTransaction = null;
        room.restoring = false;
        room.tools = Boolean(msg.tools);
        restoreWithheld(room, msg.withheld);
        broadcastBoard(room, 'page');
        return;
      }
      if (msg.restoreId !== undefined) return;
      room.restoring = false;
      room.tools = Boolean(msg.tools);
      restoreWithheld(room, msg.withheld);
      room.strip = cleanStrip(msg.strip);
      room.boxFrame = cleanBoxFrame(msg.boxFrame);
      Object.assign(room, cleanSoundBoxState(msg));
      room.lines = isLineSize(msg.lines) ? msg.lines : DEFAULT_LINES;
      broadcastBoard(room, 'restore');
    },

    // Zoom and pan stay on each screen. The student's screen tells the tutor's which part of the
    // board it shows, and the tutor can bring the student's screen to a part of the board.
    view(ws, msg) {
      const rect = viewRect(msg);
      if (roleOf(ws) !== 'student' || !rect || !allow(ws, 'view', 12)) return;
      send(otherSide(ws.room, 'student'), { t: 'view', ...rect });
    },
    // The picture library, shared as awareness, never control: the student's screen says whether
    // the slide-out is open and which picture they're on; the tutor can point at a picture.
    browse(ws, msg) {
      if (roleOf(ws) !== 'student' || !allow(ws, 'view', 12)) return;
      const pic = isPictureId(msg.pic) && pagePictureIds(ws.room.board).has(msg.pic) && ws.room.pictures.has(msg.pic) ? msg.pic : null;
      send(otherSide(ws.room, 'student'), { t: 'browse', open: msg.open === true, pic });
    },
    guide(ws, msg) {
      if (!isTutor(ws) || !allow(ws, 'view', 12)) return;
      const pic = isPictureId(msg.pic) && ws.room.pictures.has(msg.pic) ? msg.pic : null;
      if (pic) rememberPicture(ws.room, pic);
      send(otherSide(ws.room, 'tutor'), { t: 'guide', pic });
    },
    // A worksheet page the tutor shares: beside the board ('side') or instead of it ('full').
    // The tutor owns it: the divider's share, where the page is scrolled to, and whether the
    // student may scroll on their own. The student's screen follows; a late joiner gets it too.
    sheet(ws, msg) {
      if (!isTutor(ws) || !allow(ws, 'sheet', 30)) return;
      const sheet = cleanSheet(msg.sheet, ws.room);
      if (sheet) rememberPicture(ws.room, sheet.pic);
      ws.room.sheet = sheet;
      send(otherSide(ws.room, 'tutor'), { t: 'sheet', sheet });
    },
    focus(ws, msg) {
      const rect = viewRect(msg);
      if (!isTutor(ws) || !rect || !allow(ws, 'view', 12)) return;
      send(otherSide(ws.room, 'tutor'), { t: 'focus', ...rect, ...(msg.reading === true ? { reading: true } : {}) });
    },

    end(ws) {
      if (ws.room && ws.room.tutor === ws) closeRoom(ws.room, 'ended');
    },

    leave(ws) {
      stopWaiting(ws);
      leaveRoom(ws);
    },
  };

  wss.on('connection', (ws, req) => {
    ws.ip = clientIp(req);
    ws.isAlive = true;
    ws.room = null;
    ws.openStroke = null;
    ws.budget = {};
    ws.cookie = req.headers.cookie || '';
    ws.on('pong', () => {
      ws.isAlive = true;
    });
    ws.on('message', (data, isBinary) => {
      if (isBinary) return;
      let msg;
      try {
        msg = JSON.parse(data.toString());
      } catch {
        return;
      }
      if (!msg || typeof msg.t !== 'string' || !Object.hasOwn(handlers, msg.t)) return;
      const room = ws.room;
      if (room && msg.pageId !== undefined && msg.pageEpoch !== undefined) ws.pageScoped = true;
      if (PAGE_MUTATIONS.has(msg.t) || PAGE_COMMANDS.has(msg.t)) {
        if (!room || !matchesPageScope(msg, room.pageId, room.pageEpoch, room.pages.size)) {
          if (room && PAGE_COMMANDS.has(msg.t)) pageError(ws, 'page-stale');
          return;
        }
        if (room.restoreTransaction) return;
      }
      if (RESTORE_PACKETS.has(msg.t)) {
        const transaction = room?.restoreTransaction;
        if (transaction) {
          if (transaction.tutor !== ws || msg.restoreId !== transaction.id || msg.pageId !== transaction.targetId) return;
          const target = transaction.pages.get(msg.pageId);
          if (!target) return;
          const active = room.board;
          room.board = target;
          try { handlers[msg.t](ws, msg); } finally { room.board = active; }
          return;
        }
        if (!room || msg.restoreId !== undefined || room.pages.size !== 1 || room.pageEpoch !== 0 || (msg.pageId !== undefined && msg.pageId !== room.pageId)) return;
      }
      handlers[msg.t](ws, msg);
    });
    ws.on('close', () => { stopWaiting(ws); leaveRoom(ws); });
  });

  // Only this site may open a socket, and only on /ws.
  server.on('upgrade', (req, socket, head) => {
    let pathname;
    try {
      pathname = new URL(req.url, 'http://localhost').pathname;
    } catch {
      // A malformed request target is rejected like any other invalid upgrade.
    }
    if (pathname !== '/ws' || !allowOrigin(req.headers.origin, req.headers.host)) {
      socket.write('HTTP/1.1 403 Forbidden\r\n\r\n');
      socket.destroy();
      return;
    }
    wss.handleUpgrade(req, socket, head, (ws) => wss.emit('connection', ws, req));
  });

  // Drop connections that stopped answering, and forget old join attempts.
  const heartbeat = setInterval(() => {
    for (const ws of wss.clients) {
      if (!ws.isAlive) {
        ws.terminate();
        continue;
      }
      ws.isAlive = false;
      ws.ping();
    }
    const cutoff = Date.now() - joinWindowMs;
    for (const [ip, times] of joinAttempts) if (times.every((t) => t < cutoff)) joinAttempts.delete(ip);
  }, heartbeatMs);
  heartbeat.unref();

  // On shutdown (a deploy), close sockets with 1012 so clients reconnect to the new version.
  const close = () => {
    clearInterval(heartbeat);
    for (const code of [...ended.keys()]) forgetEnded(code);
    for (const room of rooms.values()) {
      clearTimeout(room.closeTimer);
      for (const side of HAND_SIDES) letGo(room.hands[side]);
    }
    for (const ws of wss.clients) ws.close(1012, 'restarting');
    wss.close();
  };

  // Picture uploads arrive over HTTP (see index.js), from the room's tutor only.
  const pictures = {
    // Capture before awaiting Blob storage or reading an upload body. These tickets never
    // leave the server; a clear, tutor reconnect, or reused room code makes them stale.
    beginWrite(code, key, scope = {}) {
      const room = isRoomCode(code) ? rooms.get(code) : undefined;
      if (!room || !isKey(key) || room.key !== key || !matchesPageScope(scope || {}, room.pageId, room.pageEpoch, room.pages.size)) return null;
      const ticket = {};
      pictureWrites.set(ticket, { room, tutor: room.tutor, generation: room.pictureGeneration, pageId: room.pageId, pageEpoch: room.pageEpoch });
      return ticket;
    },
    add({ code, key, id, w, h, type, bytes, load, size, regions, library, title, material, writeToken }) {
      const room = isRoomCode(code) ? rooms.get(code) : undefined;
      if (writeToken !== undefined) {
        const pending = pictureWrites.get(writeToken);
        pictureWrites.delete(writeToken);
        if (!pending || room !== pending.room || room.tutor !== pending.tutor || room.pictureGeneration !== pending.generation || room.pageId !== pending.pageId || room.pageEpoch !== pending.pageEpoch) return { status: 409 };
      }
      if (!room || !isKey(key) || room.key !== key) return { status: 403 };
      const sideOk = (n) => Number.isInteger(n) && n >= 1 && n <= MAX_PICTURE_SIDE;
      if (!isPictureId(id) || !sideOk(w) || !sideOk(h)) return { status: 400 };
      if (room.pictures.has(id)) { rememberPicture(room, id); return { status: 200 }; } // retry, restore, or another page
      // Uploads and library cards have separate limits (library cards are first-party).
      const card = typeof library === 'string' && /^[A-Za-z0-9_-]{1,64}$/.test(library) ? library : null;
      // Library cards, worksheet pages and other uploads each have their own allowance.
      // A library card may be a worksheet page (the starter worksheets); nothing else.
      const metadata = cleanPictureMetadata({ title, material: card && material !== 'worksheet' ? undefined : material });
      const kind = uploadKind({ library: card, material: metadata.material });
      const alike = [...room.pictures.values()].filter((p) => uploadKind(p) === kind).length;
      if (alike >= (card ? MAX_LIBRARY_PICTURES : uploadLimit(kind === 'worksheet'))) return { status: 409 };
      // Bytes kept here count against the memory budget; a picture from My uploads stays in
      // Blob Storage and is read on request (load), so it costs no memory.
      const held = Buffer.isBuffer(bytes) ? bytes : null;
      if (!held && typeof load !== 'function') return { status: 400 };
      if (held && pictureBytes + held.length > maxPictureBytes) return { status: 503 };
      const known = cleanRegions(regions, w, h);
      const picture = held ? { id, w, h, type, bytes: held, regions: known, library: card, ...metadata } : { id, w, h, type, load, size, regions: known, library: card, ...metadata };
      room.pictures.set(id, picture);
      pictureBytes += held?.length || 0;
      room.pictureIds.add(id);
      // A worksheet reaches the student only when the tutor gives it (or shares it on screen).
      if (picture.material === 'worksheet') {
        room.withheld.add(id);
        broadcast(room, { t: 'withheld', ids: [...room.withheld] });
      }
      broadcast(room, { t: 'pic:add', pic: sharedPicture(picture) });
      return { status: 201 };
    },
    get(code, id) {
      const room = isRoomCode(code) ? rooms.get(code) : undefined;
      return (room && isPictureId(id) && room.pictures.get(id)) || null;
    },
    // Whether this is the tutor of a live room (their room key matches).
    isTutor(code, key) {
      const room = isRoomCode(code) ? rooms.get(code) : undefined;
      return Boolean(room && isKey(key) && room.key === key);
    },
  };

  return { rooms, close, pictures };
}
