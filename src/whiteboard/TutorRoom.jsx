import { TutorLessonControls } from './controls/TutorLessonControls.jsx';
import LessonHelper, { HelperTabLabel, useLessonHelperAvailable, useLessonHelperChat } from './controls/LessonHelper.jsx';
import { usePictureLibrary } from './materials/usePictureLibrary.js';
import LessonPanel from '../lessons/LessonPanel.jsx';
import { lessonAssetUrl } from '../lessons/api.js';
import { partsForTeachingImage, selectionPartsForTeachingImage } from '../lessons/teachingPieceParts.js';
import TutorGuide from '../lessons/TutorGuide.jsx';
import { useLessonRunner } from '../lessons/useLessonRunner.js';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BookOpen, ChevronRight, Columns, Eraser, FileText, Gamepad2, Highlighter, Image as ImageIcon, LayoutGrid, Maximize2, MousePointer2, Pencil, Smile, Stamp, Trash2, Undo2, Upload, Volume2, X } from 'lucide-react';
import { bridgeActivity } from '../bridge/BridgeControls.jsx';
import TutorGamesPanel, { GAMES } from './controls/TutorGamesPanel.jsx';
import MaterialsWorkspace from './materials/MaterialsWorkspace.jsx';
import SoundShelf from './materials/SoundShelf.jsx';
import { placeLibraryCard, placeSessionPicture } from './materials/placeLibraryCard.js';
import { findInDock } from './materials/dockFinder.js';
import DockResults from './materials/DockResults.jsx';
import TileSoundCard from './materials/TileSoundCard.jsx';
import RemoveAllPictures from './materials/RemoveAllPictures.jsx';

// The dock's one search box is built but kept out of sight until tutors are ready for it.
const SHOW_DOCK_SEARCH = false;
import { SHELF_EVENT, loadLessonShelf } from './materials/libraryCatalog.js';
import { tileKind } from '../../shared/tiles.js';
import { isSoundCard, mouthCardFor } from './materials/soundShelf.js';
import { lessonGameStart, starterWorksheetPages } from './materials/lessonTools.js';
import WorksheetView from './materials/WorksheetView.jsx';
import { useSheetInk } from './materials/useSheetInk.js';
import { documentPages, pageOf } from './materials/worksheetPages.js';
import SessionImageActions from './materials/SessionImageActions.jsx';
import { popActivity } from '../phoneme-pop/components/PopControls.jsx';
import { usePhonemeTutor } from '../phoneme-pop/game/usePhonemeTutor.js';
import { useTutorBridge } from '../bridge/useTutorBridge.js';
import { useTutorLadder } from '../ladder/useTutorLadder.js';
import TutorGame from './controls/TutorGame.jsx';
import { bingoActivity } from '../bingo/BingoControls.jsx';
import BingoSetup from '../bingo/BingoSetup.jsx';
import { useTutorBingo } from '../bingo/useTutorBingo.js';
import { BINGO_VERSION, LADDER_VERSION } from '../../shared/games.js';
import { useWordAudio } from '../useWordAudio.js';
import { usePopAudio } from '../phoneme-pop/game/usePopAudio.js';
import { popWords } from '../../shared/popWords.js';
import { ladderActivity, LadderSetup } from '../ladder/LadderControls.jsx';
import { navigate } from '../router.jsx';
import { useRealtime } from './useRealtime.js';
import { useFrameState } from './useFrameState.js';
import { useWhiteboard } from './useWhiteboard.js';
import Stage from './stage/Stage.jsx';
import BoardPages from './controls/BoardPages.jsx';
import { HIGHLIGHT, INK } from './stage/board.js';
import { STAGE } from '../../shared/whiteboard.js';
import { useHands } from './stage/useHands.js';
import WhiteboardLayout from './layout/WhiteboardLayout.jsx';
import AlphabetBar from './stage/AlphabetBar.jsx';
import { ClearButton, HandsTool, PopoverTool, ToolButton, ToolRail } from './controls/Toolbar.jsx';
import { isLineSize } from '../../shared/lines.js';
import TileBar from './materials/TileBar.jsx';
import PicturesPanel from './materials/PicturesPanel.jsx';
import { MaterialDialog } from './materials/MaterialDialog.jsx';
import TeachingMarks from './materials/TeachingMarks.jsx';
import { newPictureId, pictureUrl } from './materials/pictures.js';
import { cleanPictureLibraryView, emptyPictureLibraryView, loadPictureLibraryView, savePictureLibraryView } from './materials/libraryCatalog.js';
import { LessonGate } from '../account/TeachGate.jsx';
import { useVideoCall } from './video/useVideoCall.js';
import { PopupVideo } from './video/VideoPanel.jsx';
import { CopyButton, MessageScreen, StatusPill, TopBar } from './ui.jsx';
import { clearStudentJoinHistory, StudentJoinHint, StudentJoinInstructions, useStudentJoinHelp } from './controls/StudentJoinHelp.jsx';
import { loadTeachingSession, saveTeachingSession, TEACHING_SESSION_KEY } from './teachingSession.js';
import { lessonStartedAt, lessonStudent, rememberLessonStudent, saveLessonSummary, clearLessonSummary, LESSON_START_KEY } from './lessonSummary.js';

const SAVED = TEACHING_SESSION_KEY;
const round4 = (n) => Math.round(n * 10000) / 10000;
const ACTIVITY = { pen: 'Student is writing', eraser: 'Student is erasing' };

function loadSaved() {
  return loadTeachingSession(sessionStorage, window.location.search);
}

const LINES_KEY = 'mpt.writingLines';
const rememberedLines = () => {
  try {
    const size = window.localStorage.getItem(LINES_KEY);
    return isLineSize(size) ? size : null;
  } catch {
    return null;
  }
};

export default function TutorRoom() {
  const [room, setRoom] = useState(loadSaved); // { code, key } once the server hands them out
  const [bingoReady, setBingoReady] = useState(false);
  const [setup, setSetup] = useState(null);
  const [ladderReady, setLadderReady] = useState(false);
  const [studentHere, setStudentHere] = useState(false);
  const [studentTools, setStudentTools] = useState(false);
  const [tool, setTool] = useState('none');
  const [busy, setBusy] = useState(false);
  const [gated, setGated] = useState(null); // why the server won't start a lesson ('sign-in', 'plan')
  const [selectedTileId, setSelectedTileId] = useState(null); // clicked, ready to change
  const [{ visiblePanel, shortLandscape, dockable }, setPanelState] = useState({ visiblePanel: null });
  // A short landscape sheet covers the footer, so keep launchers in the sheet.
  const activePanel = shortLandscape ? null : visiblePanel;
  const [shortcutSlot, setShortcutSlot] = useState(null);
  const layout = useRef(null); // the shared layout: open a panel, focus mode
  // Zoom and pan are each screen's own. This outlines what the student's screen shows, and
  // 'Show my view to student' brings their screen to the part of the board shown here.
  const [studentView, setStudentView] = useState(null);
  const [showStudentView, setShowStudentView] = useState(true);
  const myView = useRef(null);
  const stageApi = useRef(null);
  const barApi = useRef(null); // the phone alphabet bar, for hands dragged between it and the board
  const [browsing, setBrowsing] = useState(null); // picture, worksheet, or marks
  const [worksheetView, setWorksheetView] = useState(emptyPictureLibraryView);
  const [recent, setRecent] = useState([]);
  const worksheets = browsing === 'worksheet';
  const marksOpen = browsing === 'marks';
  const rememberMaterial = id => {
    if (id) setRecent(previous => [id, ...previous.filter(item => item !== id)].slice(0, 32));
  };
  const browse = material => {
    clearPreparedMaterial();
    setPictureOpenRequest(null);
    setPicturePreviewOpen(false);
    setBrowsing(material);
  };
  const [picturePreviewOpen, setPicturePreviewOpen] = useState(false);
  const [pictureOpenRequest, setPictureOpenRequest] = useState(null);
  const [preparedMaterial, setPreparedMaterial] = useState(null);
  const preparedMaterialRef = useRef(null), materialRequest = useRef(0);
  const clearPreparedMaterial = () => { materialRequest.current++; preparedMaterialRef.current = null; setPreparedMaterial(null); };
  const [gamesOpen, setGamesOpen] = useState(false);
  const [lessonOpen, setLessonOpen] = useState(() => Boolean(new URLSearchParams(window.location.search).get('lesson')));
  const guideTrigger = useRef(null);
  const plansTrigger = useRef(null);
  const closeGuide = () => {
    setLessonOpen(false);
    // The footer launcher returns after the docked guide releases its space.
    if (!guideTrigger.current) requestAnimationFrame(() => plansTrigger.current?.focus({ preventScroll: true }));
  };
  // Which viewer opens: the caller says when it knows (a worksheet list, a starter that was just
  // added and isn't in this render's pictures yet); otherwise the picture's own material decides.
  const openPicture = ({ material, ...request }) => {
    clearPreparedMaterial();
    setPictureOpenRequest({ ...request, n: Date.now() });
    const kind = material || wb.pictures.find(p => p.id === request.id)?.material;
    setBrowsing(kind === 'worksheet' ? 'worksheet' : 'picture');
  };
  const [pictureLibraryView, setPictureLibraryView] = useState(loadPictureLibraryView);
  // The Materials shelf switch shows icons beside its words only when each part has room for both.
  const [shelfRoomy, setShelfRoomy] = useState(true);
  const shelfObserver = useRef(null);
  const shelfSwitch = useCallback((node) => {
    shelfObserver.current?.disconnect();
    shelfObserver.current = null;
    if (!node || typeof ResizeObserver === 'undefined') return;
    shelfObserver.current = new ResizeObserver(([entry]) => setShelfRoomy(entry.contentRect.width >= 300));
    shelfObserver.current.observe(node);
  }, []);
  const updatePictureLibraryView = useCallback((patch) => setPictureLibraryView((current) => {
    const next = cleanPictureLibraryView({ ...current, ...patch });
    return Object.keys(next).every((key) => next[key] === current[key]) ? current : next;
  }), []);
  useEffect(() => { savePictureLibraryView(pictureLibraryView); }, [pictureLibraryView]);
  const catalog = worksheets ? worksheetView : pictureLibraryView;
  const updateCatalog = worksheets ? patch => setWorksheetView(current => cleanPictureLibraryView({ ...current, ...patch })) : updatePictureLibraryView;
  const closePictureLibrary = () => { clearPreparedMaterial(); setBrowsing(null); setPicturePreviewOpen(false); setPictureOpenRequest(null); };
  const [studentBrowse, setStudentBrowse] = useState({ open: false, pic: null }); // where the student is browsing
  const [guidePic, setGuidePic] = useState(null); // the picture this tutor is pointing at
  // A worksheet page shared with the student: beside the board or instead of it (see WorksheetView).
  const [sheet, setSheet] = useState(null);
  const sheetRef = useRef(null);
  const sheetSend = useRef({ timer: null, last: 0 });
  const [paneOpenPic, setPaneOpenPic] = useState(null);
  const sheetInk = useSheetInk(useCallback(msg => sendRef.current(msg), []));
  // Drop a PDF or picture anywhere on the lesson, or paste a PDF: it opens in the library
  // and uploads, with no Upload button or file window in between.
  const [incomingFile, setIncomingFile] = useState(null);
  const [dropping, setDropping] = useState(false);
  const isPdf = file => file.type === 'application/pdf' || /\.pdf$/i.test(file.name || '');
  // A worksheet dropped on the lesson, or chosen with the header's Worksheet button, goes
  // straight to Side by side for both of you as soon as page 1 is in. Uploading from inside
  // the library keeps it private (Only me) until the tutor shares it.
  const [backgroundImport, setBackgroundImport] = useState(null);
  const worksheetInput = useRef(null);
  const takeFile = (file, share = true, asWorksheet = false) => {
    if (!file || !(isPdf(file) || file.type.startsWith('image/'))) return false;
    const material = asWorksheet || isPdf(file) || browsing === 'worksheet' ? 'worksheet' : 'picture';
    // Shared straight away: a hidden library uploads it, and the lesson shows page 1.
    if (share && material === 'worksheet') { setBackgroundImport({ file, n: Date.now() }); return true; }
    if (browsing !== material) browse(material);
    setIncomingFile({ file, n: Date.now() });
    return true;
  };
  const takeFileRef = useRef(takeFile);
  takeFileRef.current = takeFile;
  useEffect(() => {
    const files = event => [...(event.dataTransfer?.items || [])].some(item => item.kind === 'file');
    let depth = 0;
    const enter = event => { if (!files(event)) return; depth++; setDropping(true); };
    const leave = () => { depth = Math.max(0, depth - 1); if (!depth) setDropping(false); };
    const over = event => { if (files(event)) event.preventDefault(); };
    const drop = event => {
      depth = 0; setDropping(false);
      const file = [...(event.dataTransfer?.files || [])][0];
      if (!file) return;
      event.preventDefault();
      takeFileRef.current(file);
    };
    const paste = event => {
      const file = [...(event.clipboardData?.files || [])].find(isPdf);
      if (file && takeFileRef.current(file)) event.preventDefault();
    };
    window.addEventListener('dragenter', enter);
    window.addEventListener('dragleave', leave);
    window.addEventListener('dragover', over);
    window.addEventListener('drop', drop);
    window.addEventListener('paste', paste);
    return () => {
      window.removeEventListener('dragenter', enter);
      window.removeEventListener('dragleave', leave);
      window.removeEventListener('dragover', over);
      window.removeEventListener('drop', drop);
      window.removeEventListener('paste', paste);
    };
  }, []);
  // Saved room credentials are not authorized until this connection's room reply.
  const [confirmedRoom, setConfirmedRoom] = useState(null);
  const [studentMarker, setStudentMarker] = useFrameState(null);
  const [myMarker, setMyMarker] = useFrameState(null);
  const roomRef = useRef(room);
  const studentToolsRef = useRef(studentTools);
  const sendRef = useRef(() => {});
  const lastPoint = useRef(null);
  roomRef.current = room;
  studentToolsRef.current = studentTools;

  const wb = useWhiteboard('tutor', (msg) => sendRef.current(msg));
  const pageScope = wb.pageScope();
  const pageSend = (message, origin = pageScope) => wb.sendPageMessage(message, origin);
  const pendingLines = useRef(null);
  const pendingHands = useRef(null);
  const currentPageContext = (origin) => Boolean(wb.scopeMessage({ t: 'game', game: null }, origin));
  const chooseLines = (size) => {
    wb.setLines(size);
    try {
      window.localStorage.setItem(LINES_KEY, size);
    } catch {
      // storage blocked: the choice lasts for this lesson
    }
  };
  const hands = useHands({ me: 'tutor', send: pageSend, sendThrottled: wb.sendThrottled, cancelThrottled: wb.cancelThrottled });
  const call = useVideoCall('tutor', (msg) => sendRef.current(msg));
  const bridge = useTutorBridge(pageSend, { context: pageScope, isCurrentContext: currentPageContext });
  const phoneme = usePhonemeTutor(pageSend, { context: pageScope, isCurrentContext: currentPageContext });
  const ladder = useTutorLadder(pageSend, {
    context: pageScope, isCurrentContext: currentPageContext,
    blocked: ladderReady ? null : studentHere
      ? 'Ask your student to refresh the lesson before playing Word Ladder.'
      : 'Waiting for Word Ladder support from the lesson server.',
  });
  const bingo = useTutorBingo(pageSend, {
    context: pageScope, isCurrentContext: currentPageContext,
    blocked: bingoReady ? null : studentHere
      ? 'Ask your student to refresh the lesson before playing Sound Bingo.'
      : 'Waiting for Sound Bingo support from the lesson server.',
  });
  const popAudio = usePopAudio(phoneme.active ? phoneme.state : null, phoneme.active ? popWords[phoneme.state.word.word] : null, true);
  const ladderAudio = useWordAudio(ladder.board?.cue);
  const activeView = bridge.game ? bridgeActivity(bridge)
    : ladder.game ? ladderActivity(ladder, ladderAudio)
    : phoneme.active ? popActivity(phoneme, popAudio)
    : bingo.game ? bingoActivity(bingo) : null;
  // Ending or switching a game takes one tap, so for a few seconds it can be undone instead of
  // asking first. The undo belongs to the page it happened on.
  const [gameUndo, setGameUndo] = useState(null);
  const hooks = { bridge, ladder, phoneme, bingo };
  const savedGame = () => bridge.game ? { id: 'bridge', game: bridge.game }
    : ladder.game ? { id: 'ladder', game: ladder.game }
    : phoneme.active ? { id: 'phoneme', game: phoneme.state }
    : bingo.game ? { id: 'bingo', game: bingo.game } : null;
  const stopGames = (keep) => {
    if (keep !== 'bridge' && bridge.game) bridge.stop();
    if (keep !== 'phoneme' && phoneme.active) phoneme.stop();
    if (keep !== 'bingo' && bingo.game) bingo.stop();
    if (keep !== 'ladder' && ladder.game) ladder.stop();
  };
  const nameOf = id => GAMES.find(game => game.id === id)?.name ?? 'the game';
  const offerUndo = (saved, text) => setGameUndo(saved && { ...saved, text, name: nameOf(saved.id), page: wb.pageId, at: Date.now() });
  const endGame = () => {
    const saved = savedGame();
    stopGames();
    offerUndo(saved, `${nameOf(saved?.id)} ended`);
  };
  const undoGame = () => {
    const saved = gameUndo;
    setGameUndo(null);
    if (!saved || saved.page !== wb.pageId) return;
    stopGames(saved.id);
    hooks[saved.id].resume(saved.game);
  };
  useEffect(() => {
    if (!gameUndo) return undefined;
    const timer = setTimeout(() => setGameUndo(null), GAME_UNDO_MS);
    return () => clearTimeout(timer);
  }, [gameUndo]);
  useEffect(() => setGameUndo(null), [wb.pageId]);
  const gameView = activeView && { ...activeView, stop: endGame };
  const undoToast = gameUndo && <GameUndoToast key={gameUndo.at} text={gameUndo.text} name={gameUndo.name} inline={Boolean(activeView)} onUndo={undoGame} onDismiss={() => setGameUndo(null)} />;
  const gameOn = Boolean(gameView);
  const gameName = GAMES.find(game => game.id === gameView?.id)?.name;
  // The tutor's private lesson helper, and what it is told about the lesson on screen.
  const helperAvailable = useLessonHelperAvailable();
  const [helperStudent, setHelperStudent] = useState(() => lessonStudent(sessionStorage));
  const helperContext = () => {
    const onPage = new Set((wb.pieces || []).map(piece => piece.pic));
    return {
      lessonTitle: lessonRunner.lesson?.title || '',
      steps: (lessonRunner.lesson?.activities || []).map(activity => ({ title: activity.title, directions: activity.directions, targets: activity.targets })),
      step: lessonRunner.lesson && lessonRunner.index >= 0 ? lessonRunner.index : null,
      letters: (wb.tiles || []).map(tile => tile.text).join(' '),
      boxes: wb.boxes || 0,
      pictures: [...new Set((wb.pictures || []).filter(picture => onPage.has(picture.id)).map(picture => picture.title).filter(Boolean))],
      game: gameName || '',
      score: typeof gameView?.score === 'string' ? gameView.score : '',
    };
  };
  const helperChat = useLessonHelperChat({ context: helperContext });
  // For the wrap-up after End lesson: which games this lesson played.
  const gamesPlayed = useRef([]);
  useEffect(() => {
    if (gameName && !gamesPlayed.current.includes(gameName)) gamesPlayed.current = [...gamesPlayed.current, gameName];
  }, [gameName]);
  const startedAt = useRef(null);

  const { status, send } = useRealtime({
    // Asking for the saved code again lets a refresh or a deploy keep the same room.
    hello: () => ({ t: 'create', code: roomRef.current.code, key: roomRef.current.key, pageProtocol: 1, bingoVersion: BINGO_VERSION, ladderVersion: LADDER_VERSION }),
    onMessage: (msg) => {
      if (call.handle(msg)) return;
      const before = wb.pageScope();
      if (!wb.acceptMessage(msg)) return;
      if (msg.t === 'board') {
        const changed = msg.pageId && (before?.pageId !== msg.pageId || before?.pageEpoch !== msg.pageEpoch);
        if (changed) {
          stageApi.current?.cancelInteractions('authority');
          setSelectedTileId(null); setStudentMarker(null); setMyMarker(null);
          setStudentView(null); myView.current = null;
          setGuidePic(null); setPictureOpenRequest(null); setPicturePreviewOpen(false); setBrowsing(null);
          clearPreparedMaterial();
          setTool('none');
        }
        wb.handle(msg);
        wb.retainPictures?.(roomRef.current);
        hands.handle(msg);
        bridge.handle(msg);
        phoneme.handle(msg);
        ladder.handle(msg);
        bingo.handle(msg);
        setStudentTools(Boolean(msg.tools));
        if (pendingLines.current) {
          wb.sendPageMessage({ t: 'lines:set', size: pendingLines.current }, { pageId: msg.pageId, pageEpoch: msg.pageEpoch });
          pendingLines.current = null;
        }
        if (pendingHands.current) {
          wb.sendPageMessage({ t: 'hands', ...pendingHands.current }, { pageId: msg.pageId, pageEpoch: msg.pageEpoch });
          pendingHands.current = null;
        }
        return;
      }
      bridge.handle(msg);
      phoneme.handle(msg);
      ladder.handle(msg);
      bingo.handle(msg);
      if (sheetInk.handle(msg)) return;
      if (hands.handle(msg)) return;
      if (wb.handle(msg)) return;
      if (msg.t === 'browse') return setStudentBrowse({ open: msg.open === true, pic: msg.pic || null });
      if (msg.t === 'sheet') { sheetRef.current = msg.sheet || null; return setSheet(msg.sheet || null); }
      if (msg.t === 'view') return setStudentView({ x: msg.x, y: msg.y, w: msg.w, h: msg.h });
      if (msg.t === 'room') {
        const isNew = !roomRef.current.code;
        const saved = saveTeachingSession(sessionStorage, { code: msg.code, key: msg.key }, window.location.search);
        roomRef.current = saved;
        setRoom(saved);
        setConfirmedRoom(saved);
        startedAt.current = lessonStartedAt(sessionStorage, saved.code);
        // The server restarted and forgot this room: hand it our copy of the board.
        if (isNew) pendingLines.current = rememberedLines();
        if (msg.fresh) {
          pendingHands.current = { handSize: hands.size, r: hands.hands.r.on, l: hands.hands.l.on, at: Object.fromEntries(['l', 'r'].map((side) => [side, { x: round4(hands.hands[side].x / STAGE.width), y: round4(hands.hands[side].y / STAGE.height), letter: hands.hands[side].letter }])) };
          if (msg.restoring === true || msg.restoring === undefined) wb.restore(studentToolsRef.current, saved);
        }
      } else if (msg.t === 'tools') {
        setStudentTools(Boolean(msg.on));
      } else if (msg.t === 'presence') {
        if (!msg.student) {
          setStudentMarker(null);
          call.peerGone();
        }
        setStudentHere(msg.student);
        setBingoReady(msg.bingoReady === true);
        setLadderReady(msg.ladderReady === true);
      } else if (msg.t === 'p') {
        setStudentMarker(
          msg.m === 'none'
            ? null
            : { kind: msg.m, by: 'student', x: msg.x * STAGE.width, y: msg.y * STAGE.height, smooth: true },
        );
      } else if (msg.t === 'error' && msg.reason === 'busy') {
        setBusy(true);
      } else if (msg.t === 'error' && ['sign-in', 'plan', 'unavailable'].includes(msg.reason)) {
        // The server won't start a new lesson for this tutor yet: say what's missing.
        sessionStorage.removeItem(SAVED);
        setGated(msg.reason);
      }
    },
  });
  sendRef.current = send;
  const joinHelp = useStudentJoinHelp({ code: room.code, roomKey: room.key, ready: status === 'open' && Boolean(confirmedRoom) && !gated && !busy, studentHere });
  const lessonRunner = useLessonRunner(wb, room, status === 'open' && Boolean(confirmedRoom), {
    onLessonOpen: () => setLessonOpen(true),
  });
  const materialContext = useRef(null);
  materialContext.current = { wb, room, ready: status === 'open' && Boolean(confirmedRoom) && wb.pageReady && !wb.pagePending, lesson: lessonRunner.lesson };
  const materialPreviews = useMemo(() => new Map(), [room.code, room.key, lessonRunner.lesson?.id]);
  useEffect(() => () => {
    materialRequest.current++;
    for (const source of materialPreviews.values()) { source.controller.abort(); if (source.src) URL.revokeObjectURL(source.src); }
    materialPreviews.clear();
  }, [materialPreviews]);

  const materialDestinationCurrent = (source) => {
    const context = materialContext.current;
    return context.ready && context.room.code === source.room.code && context.room.key === source.room.key && context.wb.pictureWriteContext === source.writeContext && context.lesson?.id === source.lessonId;
  };
  const openLessonMaterial = async (request) => {
    const context = materialContext.current;
    const activity = context.lesson?.activities[request.activityIndex];
    if (!context.ready || activity?.id !== request.activityId) throw new Error('Wait for this activity to be ready, then choose its pieces.');
    clearPreparedMaterial();
    const ticket = materialRequest.current;
    if (request.kind === 'library') { openPicture({ id: request.cardId, library: true }); return; }
    if (activity.type !== 'read' || !activity.assetIds.includes(request.assetId)) throw new Error('This material is not part of the selected activity.');
    const asset = context.lesson.assets?.find(item => item.id === request.assetId);
    if (!asset) throw new Error('This lesson material is missing. Reopen the saved preparation.');
    const destination = { room: context.room, writeContext: context.wb.pictureWriteContext, lessonId: context.lesson.id };
    let source = materialPreviews.get(asset.id);
    if (!source) {
      source = { id: newPictureId(), controller: new AbortController(), src: null };
      source.promise = fetch(lessonAssetUrl(context.lesson.id, asset.id), { cache: 'no-store', signal: source.controller.signal }).then(async response => {
        if (!response.ok) throw new Error('This lesson material could not be opened. Please try again.');
        source.blob = await response.blob();
        if (source.controller.signal.aborted) throw new Error('The lesson changed. Open its materials again.');
        const digest = await crypto.subtle.digest('SHA-256', await source.blob.arrayBuffer());
        const imageHash = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
        source.parts = partsForTeachingImage(imageHash, asset.w, asset.h);
        source.selectionParts = selectionPartsForTeachingImage(imageHash, asset.w, asset.h);
        source.src = URL.createObjectURL(source.blob);
        return source;
      }).catch(error => { if (materialPreviews.get(asset.id) === source) materialPreviews.delete(asset.id); throw error; });
      materialPreviews.set(asset.id, source);
    }
    await source.promise;
    if (ticket !== materialRequest.current || !materialDestinationCurrent(destination)) throw new Error('The board changed. Choose the material again.');
    const prepared = { ...destination, id: source.id, w: asset.w, h: asset.h, src: source.src, blob: source.blob, parts: source.parts, selectionParts: source.selectionParts, title: 'Lesson material' };
    preparedMaterialRef.current = prepared;
    setPreparedMaterial(prepared); setPictureOpenRequest(null); setPicturePreviewOpen(true); setBrowsing('picture');
  };
  const addPreparedSource = async (source) => {
    if (preparedMaterialRef.current !== source || !materialDestinationCurrent(source)) return { error: 'The board changed. Choose the material again.' };
    const result = await materialContext.current.wb.addPreparedPicture({ blob: source.blob, w: source.w, h: source.h }, source.room, { id: source.id, material: 'lesson-source', title: 'Lesson material' });
    if (preparedMaterialRef.current !== source || !materialDestinationCurrent(source)) return { error: 'The board changed. Choose the material again.' };
    return result;
  };
  const addPreparedLetter = (letter, source, options) => {
    if (preparedMaterialRef.current !== source || !materialDestinationCurrent(source)) return { added: 0, cancelled: true };
    return materialContext.current.wb.addTiles(letter, options);
  };
  const addPreparedBoxes = (count, source) => {
    if (preparedMaterialRef.current !== source || !materialDestinationCurrent(source)) return false;
    return materialContext.current.wb.setBoxes(count);
  };
  useEffect(() => {
    if (status !== 'open') { hands.disconnect(); wb.disconnect(); }
  }, [status, hands.disconnect, wb.disconnect]);

  // Message screens keep this room mounted, so unmount cleanup alone cannot
  // release a camera or a pending permission request when the seat is replaced.
  const callEnded = status === 'replaced' || Boolean(gated) || busy;
  useEffect(() => {
    if (callEnded) call.stop();
  }, [callEnded]);

  useEffect(() => {
    if (status !== 'open') {
      setConfirmedRoom(null);
      wb.cancelPictureWrites();
    }
  }, [status, wb.cancelPictureWrites]);

  const { library, libraryState, retryLibrary, loadLibraryImage } = usePictureLibrary(room, confirmedRoom, status);

  useEffect(() => {
    const onKey = (event) => {
      if (event.target.closest?.('input, textarea, select, [contenteditable="true"]')) return; // leave typing alone
      if ((event.metaKey || event.ctrlKey) && !event.shiftKey && event.key.toLowerCase() === 'z') {
        event.preventDefault();
        wb.undo();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [wb.undo]);

  if (status === 'replaced') {
    return <MessageScreen title='Open somewhere else'>This session is now running in another tab or window.</MessageScreen>;
  }
  if (gated) return <LessonGate reason={gated} />;
  if (busy) {
    return <MessageScreen title='The whiteboard is busy'>Too many sessions are open right now. Try again in a minute.</MessageScreen>;
  }

  const endSession = () => {
    const lesson = lessonRunner.lesson;
    saveLessonSummary(sessionStorage, {
      id: crypto.randomUUID(),
      code: room.code,
      key: room.key,
      startedAt: startedAt.current,
      endedAt: Date.now(),
      student: lessonStudent(sessionStorage),
      lesson: lesson ? { title: lesson.title, reached: Math.max(0, lessonRunner.index + 1), total: lesson.activities?.length || 0 } : null,
      games: gamesPlayed.current,
      pictures: wb.pictures.length,
    });
    // Ask the dirty-note guard first. Cancelling must leave the live room open.
    if (!navigate('/whiteboard/done')) {
      clearLessonSummary(sessionStorage);
      return;
    }
    send({ t: 'end' });
    sessionStorage.removeItem(SAVED);
    sessionStorage.removeItem(LESSON_START_KEY);
    clearStudentJoinHistory();
  };

  // Shows your pointer here and on the student's screen.
  const share = (p, mode) => {
    lastPoint.current = p;
    setMyMarker({ kind: mode, by: 'tutor', x: p.x, y: p.y });
    wb.sendPointer({ t: 'p', x: round4(p.x / STAGE.width), y: round4(p.y / STAGE.height), m: mode });
  };

  const chooseTool = (next) => {
    setTool(next);
    if (next === 'none') {
      setMyMarker(null);
      wb.sendPointer({ t: 'p', m: 'none' });
      return;
    }
    const p = lastPoint.current;
    if (p) share(p, next);
  };

  const onPoint = (p) => share(p, tool);

  const onLeave = () => {
    setMyMarker(null);
    wb.sendPointer({ t: 'p', m: 'none' });
  };

  // One game at a time: starting one puts any other away
  const startGame = (id, option) => {
    if (id === 'bingo' && bingo.blocked) return;
    if (id === 'ladder' && ladder.blocked) return;
    const saved = savedGame();
    stopGames(id);
    offerUndo(saved && saved.id !== id ? saved : null, `Switched to ${nameOf(id)}`);
    if (id === 'bridge') bridge.start();
    else if (id === 'phoneme') phoneme.start();
    else if (id === 'bingo') bingo.start(option);
    else if (id === 'ladder') ladder.start(option);
    setSetup(null);
    layout.current?.closeSheet();
  };

  let pill = <StatusPill tone='wait'>Waiting for student</StatusPill>;
  if (status !== 'open') pill = <StatusPill tone='bad'>Reconnecting…</StatusPill>;
  else if (studentHere && ((ladder.game && ladder.blocked) || (bingo.game && bingo.blocked))) pill = <StatusPill tone='wait'>Student needs to refresh</StatusPill>;
  else if (studentHere) pill = <StatusPill tone='good'>Student connected</StatusPill>;

  const pointing = hands.letters.join(' ') || null; // the letters under the two hands
  const activity = studentMarker && ACTIVITY[studentMarker.kind];
  const markers = [studentMarker && { key: 'student', ...studentMarker }, myMarker && { key: 'me', ...myMarker }].filter(Boolean);

  // The Pictures panel's settings, shared by the side column (or sheet) and the slide-out.
  const marksDisabled = status !== 'open' || !wb.pageReady || wb.pagePending || gameOn;
  const addTeachingMark = (mark) => {
    if (marksDisabled) return null;
    const surface = stageApi.current;
    const id = wb.pieceActions.addMark(mark, { bounds: surface?.bounds(), centre: surface?.centre() });
    if (id) {
      chooseTool('none'); setSelectedTileId(null);
      surface?.selectPiece(id, { preserveView: true });
      surface?.reportPlacement(wb.pieceActions.placementStatus());
    }
    return id;
  };
  const popupVideo = call.remoteStream && <PopupVideo stream={call.remoteStream} peer="student" onExpand={() => layout.current?.expandVideo()} />;
  // Deleting an upload waits a few seconds behind Undo, then the server removes it and
  // everything made from it. Until then it is only hidden here.
  const [removing, setRemoving] = useState(null); // { ids, title, timer }
  const removingRef = useRef(null);
  removingRef.current = removing;
  const finishRemoving = (pending = removingRef.current) => {
    if (!pending) return;
    clearTimeout(pending.timer);
    wb.removePicture(pending.ids.length === 1 ? pending.ids[0] : pending.ids);
    setRemoving(current => current === pending ? null : current);
  };
  // One picture, or every page of a worksheet: gone at once, with one Undo.
  const removeUpload = (target) => {
    finishRemoving();
    const list = Array.isArray(target) ? target : [target];
    const ids = list.map((picture) => picture.id);
    if (ids.includes(sheetRef.current?.pic)) pushSheet(null);
    if (ids.includes(pictureOpenRequest?.id) || ids.includes(paneOpenPic)) setPictureOpenRequest(null);
    const pending = { ids, title: list.length > 1 ? pageOf(list[0].title).doc || 'Worksheet' : list[0]?.title || 'Picture' };
    pending.timer = setTimeout(() => finishRemoving(pending), 6000);
    setRemoving(pending);
  };
  useEffect(() => () => finishRemoving(), []);
  const shownPictures = removing ? wb.pictures.filter(p => !removing.ids.includes(p.id)) : wb.pictures;
  const pictureProps = {
    popupVideo,
    pictures: shownPictures,
    onRemove: removeUpload,
    srcFor: (id) => pictureUrl(room.code, id),
    canAdd: true,
    uploadsReady: status === 'open' && Boolean(confirmedRoom),
    onAddFile: (file, options) => wb.addPicture(file, status === 'open' ? confirmedRoom : null, options),
    onAddPreparedPicture: (image, options) => wb.addPreparedPicture(image, status === 'open' ? confirmedRoom : null, options),
    pdfWriteContext: status === 'open' && confirmedRoom ? wb.pictureWriteContext : null,
    library,
    libraryState,
    onRetryLibrary: retryLibrary,
    loadLibraryImage,
    onAddFromLibrary: (card) => wb.addLibraryCard(card, room),
    // My uploads: a picture goes on the board (or to the student); a PDF opens as a worksheet.
    myUploads: {
      onAdd: async (item) => {
        const picture = await wb.addUpload(item, status === 'open' ? confirmedRoom : null);
        if (picture?.error) return picture;
        const result = placeSessionPicture({ picture, place: wb.pieceActions.add, stageApi });
        if (result.placed?.length) rememberMaterial(picture.id);
        return result.error ? { error: result.error } : {};
      },
      onGive: async (item) => {
        const picture = await wb.addUpload(item, status === 'open' ? confirmedRoom : null);
        if (picture?.error) return picture;
        if (wb.withheld.includes(picture.id)) wb.pictureAccess.giveBack([picture.id]);
        return {};
      },
      onOpenPdf: async (file) => (takeFile(file, false, true) ? {} : { error: 'That PDF couldn’t be opened.' }),
    },
    onGiveAll: async (cards) => {
      // Giving cards again also gives back any the tutor had taken back.
      const ids = new Set(cards.map((card) => card.id));
      const back = wb.pictures.filter((p) => p.library && ids.has(p.library) && wb.withheld.includes(p.id)).map((p) => p.id);
      if (back.length) wb.pictureAccess.giveBack(back);
      const result = await wb.addLibraryCards(cards, room);
      return back.length && !result?.error ? { ...result, added: (result?.added || 0) + back.length } : result;
    },
    withheld: wb.withheld,
    onTakeBack: (ids) => {
      if (!wb.pictureAccess.takeBack(ids)) return;
      if (ids.includes(guidePic)) { setGuidePic(null); pageSend({ t: 'guide', pic: null }); }
    },
    onGiveBack: wb.pictureAccess.giveBack,
    offers: wb.offers,
    onOffer: wb.offerActions.give,
    onWithdraw: wb.offerActions.withdraw,
    onReset: wb.offerActions.reset,
    onPlace: wb.pieceActions.add,
    stageApi,
    guidePic,
    onGuide: (pic) => {
      setGuidePic(pic);
      pageSend({ t: 'guide', pic });
    },
    peerPic: studentHere && studentBrowse.open ? studentBrowse.pic : null,
  };
  // This lesson: the open plan's steps (and the current step's cards), then the tutor's starred cards.
  const [shelf, setShelf] = useState(() => loadLessonShelf());
  useEffect(() => {
    const sync = (event) => setShelf(event.detail);
    window.addEventListener(SHELF_EVENT, sync);
    return () => window.removeEventListener(SHELF_EVENT, sync);
  }, []);
  const [rowNote, setRowNote] = useState(null);
  const [tileCard, setTileCard] = useState(null);
  const placeCard = async (card, placeAs = 'card') => {
    const result = await placeLibraryCard({ card, placeAs, pictures: wb.pictures, addFromLibrary: (item) => wb.addLibraryCard(item, room), place: wb.pieceActions.add, stageApi });
    if (result.placed?.length) rememberMaterial(wb.pictures.find((p) => p.library === card.id)?.id);
    setRowNote(result.error || null);
    return result;
  };
  // A lesson step's starter worksheet opens in the worksheet pane (its pages join the lesson once),
  // and its game starts in one tap, with the step's ladder chain or bingo deck when it names one.
  const openLessonWorksheet = async (pages) => {
    let first = null;
    for (const page of pages) {
      const result = wb.pictures.find((item) => item.library === page.id) || await wb.addLibraryCard(page, room);
      if (result?.error || !result?.id) { setRowNote(result?.error || 'That worksheet could not be opened. Please try again.'); return; }
      first ??= result.id;
    }
    setRowNote(null);
    openPicture({ id: first, material: 'worksheet' });
  };
  const playLessonGame = (value) => {
    const start = lessonGameStart(value);
    if (!start) return;
    if (start.setup) setSetup(start.id); else startGame(start.id, start.option);
  };
  const lessonToolItems = (step) => {
    const pages = starterWorksheetPages(library, step.worksheet);
    const start = lessonGameStart(step.game);
    const name = start && GAMES.find((game) => game.id === start.id)?.name;
    const sheetName = pages.length ? pageOf(pages[0].title).doc : '';
    return [
      ...(pages.length ? [{ key: `sheet-${step.id}`, kind: 'worksheet', card: pages[0], label: sheetName, aria: `Open the worksheet ${sheetName}`, disabled: status !== 'open', onClick: () => { void openLessonWorksheet(pages); } }] : []),
      ...(name ? [{ key: `game-${step.id}`, kind: 'game', detail: name, label: `Play ${name}`, aria: `Start ${name}`, disabled: status !== 'open', onClick: () => playLessonGame(step.game) }] : []),
    ];
  };
  const plan = lessonRunner.lesson;
  const STEP_NAMES = { review: 'Review', build: 'Build words', dictation: 'Dictation', read: 'Read' };
  const cardById = (id) => library.find((card) => card.id === id);
  const lessonItems = [
    ...(plan ? plan.activities.flatMap((step, index) => {
      const current = index === lessonRunner.index;
      const item = { key: `step-${step.id}`, kind: 'step', number: index + 1, detail: STEP_NAMES[step.type], done: lessonRunner.index > index, current, label: step.title || STEP_NAMES[step.type],
        aria: `${current ? 'Current step' : 'Start step'} ${index + 1}: ${step.title || STEP_NAMES[step.type]}`, disabled: !lessonRunner.ready || lessonRunner.busy,
        onClick: () => { void lessonRunner.activate(index); } };
      if (!current) return [item];
      const tiles = (step.letters || '').split(/\s+/).filter(Boolean);
      return [item,
        ...(tiles.length ? [{ key: `tiles-${step.id}`, kind: 'tiles', label: `Tiles: ${tiles.join(' ')}`, aria: `Add tiles ${tiles.join(' ')}`, tiles: tiles.map((text) => ({ text, tone: tileKind(text) })), onClick: () => wb.addTiles(tiles.join(' ')) }] : []),
        ...[...new Set((step.sounds || []).map((id) => mouthCardFor(library, id)).filter(Boolean))].map((card) => ({ key: `mouth-${step.id}-${card.id}`, kind: 'mouth', card, label: card.title, aria: `Add the mouth card ${card.title}`, onClick: () => { void placeCard(card); } })),
        ...step.cardIds.map(cardById).filter(Boolean).map((card) => ({ key: `card-${step.id}-${card.id}`, kind: 'card', card, label: card.title, aria: `Add ${card.title}`, onClick: () => { void placeCard(card); } })),
        ...lessonToolItems(step)];
    }) : []),
    ...shelf.map(cardById).filter(Boolean).map((card) => ({ key: `star-${card.id}`, kind: 'card', starred: true, card, label: card.title, aria: `Add ${card.title}`, onClick: () => { void placeCard(card); } })),
  ];
  const pinned = { items: lessonItems, title: plan?.title, planOpen: Boolean(plan), onClosePlan: plan ? () => { setLessonOpen(false); lessonRunner.close(); } : null, progress: plan && lessonRunner.index >= 0 ? `${lessonRunner.index + 1} of ${plan.activities.length}` : null, loadImage: loadLibraryImage, note: rowNote };

  // The dock's one search box: tiles, sounds with their mouth cards, pictures, worksheets and games.
  const finder = {
    placeholder: 'Search, or type a word like ship',
    render: (query) => <DockResults query={query} found={findInDock(query, { library, pictures: wb.pictures, games: GAMES })} loadImage={loadLibraryImage}
      srcFor={(id) => pictureUrl(room.code, id)} disabled={status !== 'open'} note={rowNote}
      onAddTiles={(tiles) => wb.addTiles(tiles.join(' '))}
      onPlaceCard={(card) => { void placeCard(card); }}
      onPlacePicture={(picture) => { const result = placeSessionPicture({ picture, place: wb.pieceActions.add, stageApi }); if (result.placed?.length) rememberMaterial(picture.id); setRowNote(result.error || null); }}
      onOpenSheet={(sheet) => openPicture({ id: sheet.id })}
      onOpenGame={(game) => { if (game.id === 'ladder' || game.id === 'bingo') setSetup(game.id); else startGame(game.id); }} />,
  };

  const libraryTab = (material, label) => ({
    id: material + 's', label, browse: () => browse(material),
    actions: <SessionImageActions popupVideo={popupVideo} key={`${wb.pageId}:${wb.pageEpoch}:${material}`}
      count={wb.pictures.length} onClear={wb.clearPictures} label={material === 'worksheet' ? 'Worksheet options' : 'Picture options'}
      disabled={!pictureProps.uploadsReady} />,
    content: () => <PicturesPanel {...pictureProps} embedded material={material} recent={recent}
      browseOnly={Boolean(browsing) || gamesOpen || lessonOpen} onViewPicture={openPicture}
      onShow={() => layout.current?.show('materials')}
      onPlaced={({ id }) => { rememberMaterial(id); layout.current?.closeSheet(); }} />,
  });
  // In the dock one Library holds sounds, pictures and worksheets, switched by a row of chips.
  const [shelfView, setShelfView] = useState(() => { try { return ['sounds', 'pictures', 'worksheets'].includes(sessionStorage.getItem('mpt.teacher.library')) ? sessionStorage.getItem('mpt.teacher.library') : 'sounds'; } catch { return 'sounds'; } });
  const shelfUpload = useRef(null);
  const showShelf = (value) => { setShelfView(value); try { sessionStorage.setItem('mpt.teacher.library', value); } catch { /* still works */ } };
  const shelfMaterial = shelfView === 'worksheets' ? 'worksheet' : 'picture';
  const SHELVES = [['sounds', 'Sounds', Volume2], ['pictures', 'Pictures', ImageIcon], ['worksheets', 'Sheets', FileText]];
  const libraryShelf = {
    id: 'library', label: 'Materials', dockOnly: true, search: false, heading: 'Materials',
    content: () => <div data-library-shelf={shelfView}>
      {/* A segmented bar: three equal parts across the panel, the chosen one lifted out in white. */}
      <div role='radiogroup' aria-label='Materials shelf' data-shelf-switch ref={shelfSwitch} data-roomy={shelfRoomy || undefined} className='grid grid-cols-3 gap-1 rounded-xl bg-slate-100 p-1'
        onKeyDown={(event) => {
          const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key];
          if (!step) return;
          event.preventDefault();
          const order = SHELVES.map(([value]) => value);
          const next = order[(order.indexOf(shelfView) + step + order.length) % order.length];
          showShelf(next);
          event.currentTarget.querySelector(`[data-shelf="${next}"]`)?.focus();
        }}>
        {SHELVES.map(([value, label, Icon]) => <button key={value} type='button' role='radio' data-shelf={value} aria-checked={shelfView === value} tabIndex={shelfView === value ? 0 : -1} onClick={() => showShelf(value)}
          className={`flex min-h-11 min-w-0 items-center justify-center gap-1.5 rounded-lg px-1 text-sm font-bold transition-[background-color,color,box-shadow] duration-150 motion-reduce:transition-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-violet-500 ${shelfView === value ? 'bg-white text-violet-700 shadow-sm ring-1 ring-slate-200' : 'text-slate-600 hover:bg-white/60 hover:text-slate-900'}`}>
          <Icon className='hidden h-4 w-4 shrink-0 [[data-roomy]_&]:block' aria-hidden='true' /><span className='truncate'>{label}</span></button>)}
      </div>
      {shelfView === 'sounds' ? <div className='mb-3' /> : <div className='mb-2 mt-1 flex min-h-9 items-center justify-end'>
        <button type='button' data-browse-all aria-haspopup='dialog' onClick={() => browse(shelfMaterial)} aria-label={`Browse all ${shelfView}`}
          className='inline-flex min-h-9 items-center gap-0.5 rounded-lg px-2 text-xs font-bold text-violet-700 hover:bg-violet-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-violet-600'>See all<ChevronRight className='h-3.5 w-3.5' aria-hidden='true' /></button>
      </div>}
      {shelfView !== 'sounds' && <>
        <button type='button' data-shelf-upload disabled={!pictureProps.uploadsReady} onClick={() => shelfUpload.current?.click()}
          className='mb-3 flex w-full items-center gap-3 rounded-xl border-2 border-dashed border-violet-300 bg-violet-50/60 px-3 py-3 text-left hover:border-violet-500 hover:bg-violet-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-violet-500 disabled:cursor-not-allowed disabled:opacity-50'>
          <span className='flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-violet-600 text-white'><Upload className='h-5 w-5' aria-hidden='true' /></span>
          <span className='min-w-0'>
            <span className='block text-sm font-bold text-violet-900'>{shelfView === 'worksheets' ? 'Upload worksheet' : 'Upload picture'}</span>
            <span className='block text-xs text-slate-600'>{shelfView === 'worksheets' ? 'A PDF or a picture. You can also drop it on the board.' : 'A photo or picture from your device.'}</span>
          </span>
        </button>
        <input ref={shelfUpload} type='file' aria-label={shelfView === 'worksheets' ? 'Choose a worksheet to upload' : 'Choose a picture to upload'} accept={shelfView === 'worksheets' ? 'application/pdf,.pdf,image/*' : 'image/*'} className='hidden'
          onChange={(event) => { const file = event.target.files?.[0]; event.target.value = ''; if (file) takeFile(file, false, shelfView === 'worksheets'); }} />
      </>}
      {shelfView === 'sounds' ? <SoundShelf query=''
        renderCards={(match, empty) => <PicturesPanel {...pictureProps} embedded showLibrary browseOnly searchQuery='' dockFilter={match} dockEmptyText={empty}
          onViewPicture={openPicture} onPlaced={({ id }) => rememberMaterial(id)} />}
        renderSearch={(text) => <PicturesPanel {...pictureProps} embedded showLibrary browseOnly searchQuery={text} dockFilter={isSoundCard}
          onViewPicture={openPicture} onPlaced={({ id }) => rememberMaterial(id)} />} />
        : <>{libraryTab(shelfMaterial, '').content()}
          {wb.pictures.length > 0 && <RemoveAllPictures count={wb.pictures.length} onRemove={wb.clearPictures} disabled={!pictureProps.uploadsReady} />}
          {/* Every library card, mouth pictures included, right in the dock: no extra window. */}
          {shelfView === 'pictures' && <div data-shelf-library className='mt-4 border-t border-slate-200 pt-3'>
            <h3 className='mb-2 text-xs font-bold uppercase tracking-wide text-slate-500'>Picture library</h3>
            <PicturesPanel {...pictureProps} embedded showLibrary browseOnly searchQuery='' onViewPicture={openPicture} onPlaced={({ id }) => rememberMaterial(id)} />
          </div>}</>}
    </div>,
  };

  const studentPicTitle = wb.pictures.find((p) => p.id === studentBrowse.pic)?.title;
  const studentBrowsing = studentHere && studentBrowse.open;
  const browseText = studentPicTitle ? `Your student is looking at ${studentPicTitle}.` : 'Your student opened the picture library.';

  const pageControls = <BoardPages popupVideo={popupVideo} pages={wb.pages} pageId={wb.pageId} actions={wb.pageActions} ready={wb.pageReady} pending={wb.pagePending} error={wb.pageError} onRetry={() => wb.restore(studentToolsRef.current, roomRef.current)} />;

  const pictureLibraryShortcut = (compact = false) => (
    <button
      type='button'
      aria-label='Picture library'
      title='Open picture library'
      aria-haspopup='dialog'
      aria-expanded={browsing === 'picture'}
      aria-controls='tutor-picture-library'
      onClick={() => browse('picture')}
      className={`inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-xl border border-violet-200 bg-violet-50 text-sm font-bold text-violet-800 hover:border-violet-400 hover:bg-violet-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-500 ${compact ? 'gap-1.5 px-2' : 'gap-2 px-3'}`}
    >
      <LayoutGrid className='h-5 w-5' aria-hidden='true' />
      <span className={compact ? lessonRunner.lesson ? 'hidden xl:inline' : 'hidden md:inline' : ''}>Pictures</span>
    </button>
  );

  const worksheetShortcut = (compact = false) => <>
    <button type='button' data-share-worksheet aria-label='Upload a worksheet' title='Upload a worksheet (PDF or picture) and read it together with your student' onClick={() => worksheetInput.current?.click()}
      className={`inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-xl border border-violet-200 bg-violet-50 text-sm font-bold text-violet-800 hover:border-violet-400 hover:bg-violet-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-500 ${compact ? 'gap-1.5 px-2' : 'gap-2 px-3'}`}>
      <Upload className='h-5 w-5' aria-hidden='true' />
      <span className={compact ? lessonRunner.lesson ? 'hidden xl:inline' : 'hidden md:inline' : ''}>Upload worksheet</span>
    </button>
    <input ref={worksheetInput} type='file' aria-label='Choose a worksheet to share' accept='application/pdf,.pdf,image/*' className='hidden'
      onChange={event => { const file = event.target.files?.[0]; event.target.value = ''; if (file) takeFile(file, true, true); }} />
  </>;

  const guideShortcut = () => lessonRunner.lesson && <button ref={guideTrigger} type='button' aria-label='Tutor guide' aria-expanded={lessonOpen} aria-controls='tutor-guide' onClick={() => setLessonOpen(open => !open)} className='inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center gap-1.5 rounded-xl border border-violet-200 bg-violet-50 px-2 text-sm font-bold text-violet-800 hover:bg-violet-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-500'><BookOpen className='hidden h-4 w-4 xl:block' aria-hidden='true' /><span className='xl:hidden'>Guide</span><span className='hidden xl:inline'>Tutor guide</span></button>;

  // On wide screens a worksheet opens beside the board, for the tutor only, instead of in a
  // window over it: the board shrinks, the video stays visible, and parts can be pulled out
  // one after another. Smaller screens keep the window.
  const worksheetDocked = worksheets && !marksOpen && Boolean(dockable);
  // Where the tutor has the Sounds tab (every layout but a phone's), mouth cards live there, not in the picture library.
  const libraryPanel = <PicturesPanel
        {...pictureProps}
        openPictureRequest={pictureOpenRequest}
        preparedPicture={preparedMaterial}
        onAddPreparedSource={addPreparedSource}
        onAddPreparedLetter={addPreparedLetter}
        onAddPreparedBoxes={addPreparedBoxes}
        onClosePreparedPicture={closePictureLibrary}
        onCropPiece={wb.pieceActions.crop}
        onCancelCrop={() => setPictureOpenRequest(null)}
        layout='drawer'
        onOpenChange={setPaneOpenPic}
        incomingFile={incomingFile}
        onIncomingTaken={taken => setIncomingFile(current => current === taken ? null : current)}
        docked={worksheetDocked}
        material={worksheets ? 'worksheet' : 'picture'}
        browseOnly={Boolean(preparedMaterial)}
        catalogView={catalog}
        onCatalogViewChange={updateCatalog}
        onViewerChange={setPicturePreviewOpen}
        showLibrary
        notice={studentBrowsing ? { text: browseText, tone: 'violet' } : null}
        onPlaced={({ keepOpen, id }) => {
          if (!preparedMaterial) rememberMaterial(id);
          if (!keepOpen && !worksheetDocked) {
            closePictureLibrary();
            layout.current?.closeSheet();
          }
        }}
      />;
  const worksheetPages = documentPages(wb.pictures, sheet?.pic); // page turns stay inside one PDF
  // Scrolling and the divider change often: send the newest state at most every 60ms.
  const pushSheet = (next) => {
    sheetRef.current = next;
    setSheet(next);
    const state = sheetSend.current;
    const flush = () => { state.timer = null; state.last = Date.now(); sendRef.current?.({ t: 'sheet', sheet: sheetRef.current }); };
    clearTimeout(state.timer);
    const wait = 60 - (Date.now() - state.last);
    if (wait <= 0) flush(); else state.timer = setTimeout(flush, wait);
  };
  const changeSheet = (partial) => { if (sheetRef.current) pushSheet({ ...sheetRef.current, ...partial }); };
  const shareSheet = (pic, mode, { keepLibrary = false } = {}) => {
    const was = sheetRef.current;
    pushSheet({ pic, mode, share: was?.share ?? 0.4, y: was?.pic === pic ? was.y : 0, free: was?.free ?? false, n: (was?.n || 0) + 1 });
    if (!keepLibrary) closePictureLibrary();
  };
  const sharePic = worksheets && paneOpenPic && wb.pictures.find(p => p.id === paneOpenPic)?.material === 'worksheet' ? paneOpenPic : null;
  const shareBar = sharePic && <div data-worksheet-share className='flex shrink-0 flex-wrap items-center gap-2 rounded-xl bg-violet-50 p-1.5'>
    <span className='min-w-0 flex-1 basis-24 pl-1 text-xs font-semibold text-violet-900'>Read it together:</span>
    <button type='button' onClick={() => shareSheet(sharePic, 'side')} className='inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-white px-3 text-sm font-semibold text-violet-800 shadow-sm ring-1 ring-violet-200 hover:bg-violet-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-violet-600'><Columns className='h-4 w-4' aria-hidden='true' />Side by side</button>
    <button type='button' onClick={() => shareSheet(sharePic, 'full')} className='inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-white px-3 text-sm font-semibold text-violet-800 shadow-sm ring-1 ring-violet-200 hover:bg-violet-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-violet-600'><Maximize2 className='h-4 w-4' aria-hidden='true' />Full view</button>
  </div>;
  // With a page open, the page shrinks to fit so its tools and Add to board are always in view;
  // only the list of worksheets scrolls.
  // (One shape either way, so opening a page never remounts the library.)
  const libraryBody = <div className={sharePic ? 'flex h-full min-h-0 flex-col gap-2' : 'contents'}>
    {shareBar}<div className={sharePic ? 'min-h-0 flex-1' : 'contents'}>{libraryPanel}</div>
  </div>;
  const sheetPicture = sheet && wb.pictures.find(p => p.id === sheet.pic);
  const sharedWorksheet = sheet && sheetPicture && !gameOn ? {
    mode: sheet.mode,
    share: sheet.share,
    onShare: (share) => changeSheet({ share }),
    node: <WorksheetView tutor sheet={sheet} src={pictureUrl(room.code, sheet.pic)} title={sheetPicture.title}
      pages={worksheetPages} onChange={changeSheet} onClose={() => pushSheet(null)}
      onMagicSelect={() => openPicture({ id: sheet.pic })}
      ink={{ strokes: [...(sheetInk.ink.get(sheet.pic)?.values() || [])], canWrite: true, tool, aspect: sheetPicture.h / sheetPicture.w,
        onDraw: (stroke, done) => sheetInk.draw(sheet.pic, stroke, done), onErase: id => sheetInk.erase(sheet.pic, id), onClear: () => sheetInk.clear(sheet.pic) }} />,
  } : null;
  const worksheetShown = Boolean(guidePic) && guidePic === pictureOpenRequest?.id;
  const worksheetPane = worksheetDocked && <section data-worksheet-pane aria-label='Worksheet' tabIndex={-1}
    onKeyDown={event => { if (event.key === 'Escape' && !event.defaultPrevented) { event.preventDefault(); closePictureLibrary(); } }}
    className='flex min-h-0 flex-1 flex-col overflow-hidden rounded-2xl bg-white shadow outline-none'>
    <header className='flex shrink-0 items-center gap-2 border-b border-slate-200 px-3 py-2'>
      <FileText className='h-5 w-5 shrink-0 text-violet-600' aria-hidden='true' />
      <h2 className='min-w-0 flex-1 truncate text-sm font-extrabold text-slate-900'>{preparedMaterial ? 'Choose teaching pieces' : 'Worksheet'}</h2>
      <span data-worksheet-privacy className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-bold ${worksheetShown ? 'bg-sky-100 text-sky-800' : 'bg-amber-100 text-amber-800'}`}>{worksheetShown ? 'Student can see' : 'Only you see this'}</span>
      <button type='button' onClick={closePictureLibrary} aria-label='Close worksheet' className='inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-xl text-slate-600 hover:bg-slate-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-violet-600'><X className='h-5 w-5' aria-hidden='true' /></button>
    </header>
    <div data-worksheet-pane-body className={`min-h-0 flex-1 p-3 ${sharePic ? 'overflow-hidden' : 'overflow-y-auto'}`}>{libraryBody}</div>
  </section>;
  return (
    <>
    <WhiteboardLayout
      renderActivity={gameOn && (({ video, panel }) => (
        <TutorGame key={wb.pageId} activity={gameView} name={gameName} video={video} panel={panel} pages={pageControls} notice={undoToast}
          openPanel={games => { setGamesOpen(games); layout.current?.show('materials'); }}
          closePanel={() => layout.current?.closeSheet()} />
      ))}
      guideOpen={lessonOpen}
      sidebarTakeover={worksheetPane || null}
      worksheet={sharedWorksheet}
      persistentControls={<>{worksheetShortcut()}{pictureLibraryShortcut()}{guideShortcut()}</>}
      header={
        <div data-tutor-header>
        <TopBar
          popupVideo={popupVideo}
          title='Lesson'
          menuSummary={<span className={`rounded-md px-2 py-1 text-xs font-semibold ${studentTools ? 'bg-violet-50 text-violet-700' : 'bg-slate-100 text-slate-600'}`}>Student tools {studentTools ? 'on' : 'off'}</span>}
          menu={<TutorLessonControls
            studentTools={studentTools}
            onStudentTools={(on) => send({ t: 'tools', on })}
            lines={wb.lines}
            onLines={chooseLines}
            strip={wb.strip}
            onStrip={wb.setStrip}
            showStudentView={showStudentView}
            onStudentView={() => setShowStudentView((was) => !was)}
            studentHere={studentHere}
            onShareView={() => myView.current && pageSend({ t: 'focus', ...myView.current })}
            onFocus={() => layout.current?.setFocus(true)}
            joinHelp={joinHelp.helpVisible && <StudentJoinInstructions code={room.code} site={window.location.host} />}
          />}
          end={<EndLesson studentHere={studentHere} onEnd={endSession} />}
        >
          <div className='flex shrink-0 items-center gap-2'>
            <span title='Room code' className='rounded-lg bg-violet-600 px-2 py-1 font-mono text-xl font-bold tracking-wider text-white sm:px-3 sm:text-2xl sm:tracking-widest'>
              {room.code || '····'}
            </span>
            {room.code && <span className={lessonRunner.lesson ? 'max-[359px]:hidden' : ''}><CopyButton compact text={`${window.location.origin}/whiteboard/${room.code}`} label='Copy lesson link' /></span>}
          </div>
          <span className={lessonRunner.lesson ? 'max-md:sr-only' : 'contents'}>{pill}</span>
          {worksheetShortcut(true)}
          {(!activePanel || gamesOpen || lessonOpen) && pictureLibraryShortcut(true)}
          {guideShortcut()}
        </TopBar>
        {joinHelp.hintVisible && <StudentJoinHint code={room.code} site={window.location.host} onDismiss={joinHelp.dismissHint} />}
        </div>
      }
      tools={!gameOn && (
        <ToolRail label='Your tools'>
          <ToolButton icon={MousePointer2} label='Select' pressed={tool === 'none'} onClick={() => chooseTool('none')} />
          <HandsTool hands={hands} popupVideo={popupVideo}>
            {(activity || pointing) && <p role='status' aria-live='off' className='mt-2 text-xs leading-5 text-slate-600'>
              {activity || <>Pointing at <strong className='text-violet-700'>{pointing}</strong></>}
            </p>}
          </HandsTool>
          <ToolButton
            icon={Pencil}
            label='Draw'
            swatch={INK.tutor}
            pressed={tool === 'pen'}
            onClick={() => chooseTool(tool === 'pen' ? 'none' : 'pen')}
          />
          <ToolButton
            icon={Highlighter}
            label='Highlight'
            swatch={HIGHLIGHT}
            pressed={tool === 'highlighter'}
            onClick={() => chooseTool(tool === 'highlighter' ? 'none' : 'highlighter')}
          />
          {/* Marks sit with the drawing tools: one tap from the board, on every screen. */}
          <PopoverTool icon={Stamp} label='Marks' dialogLabel='Teaching marks' width={304}>
            {(close) => <>
              <p className='mb-2 text-sm font-semibold text-slate-700'>Teaching marks</p>
              <TeachingMarks disabled={marksDisabled} onAdd={(mark) => { const id = addTeachingMark(mark); if (id) close(); return id; }} />
            </>}
          </PopoverTool>
          <ToolButton
            icon={Eraser}
            label='Erase'
            pressed={tool === 'eraser'}
            onClick={() => chooseTool(tool === 'eraser' ? 'none' : 'eraser')}
          />
          <ToolButton icon={Undo2} label='Undo' disabled={!wb.canUndo} onClick={wb.undo} />
          <ClearButton icon={Trash2} onClear={() => pageSend({ t: 'clear' })} />
        </ToolRail>
      )}
      board={
        <>
          <Stage
            key={`${wb.pageId}:${wb.pageEpoch}`}
            pageControls={pageControls}
            shortcutSlot={<div ref={setShortcutSlot} className='flex min-w-0 flex-1 justify-center overflow-clip' />}
            popupVideo={popupVideo}
            board={wb.board}
            me='tutor'
            strip={wb.strip}
            boxes={wb.boxes}
            boxTaps={wb.boxTaps}
            boxEpoch={wb.boxEpoch}
            boxFrame={wb.boxFrame}
            onBoxFrame={gameOn ? null : wb.setBoxFrame}
            onToggleSoundBox={wb.toggleSoundBox}
            canTapSoundBoxes
            lines={wb.lines}
            tiles={wb.tiles}
            selectedTile={selectedTileId}
            onTileInfo={(tile) => setTileCard(tile.text)}
            canManageTiles
            tileActions={{ ...wb.tileActions, select: (id) => { setSelectedTileId(id); if (id) chooseTool('none'); } }}
            pieces={wb.pieces}
            pictures={wb.pictures}
            pictureSrc={(id) => pictureUrl(room.code, id)}
            pieceActions={wb.pieceActions}
            canEditPieces
            canDeletePieces
            canDuplicatePieces
            onCropPiece={(piece) => openPicture({ id: piece.pic, pieceId: piece.id, crop: piece.crop })}
            onSelectPiece={() => setTool('none')}
            onView={(rect) => {
              myView.current = rect;
            }}
            peerView={showStudentView && studentHere ? studentView : null}
            stageApi={stageApi}
            letters={hands.letters}
            tool={tool}
            markers={markers}
            hands={hands.visible}
            handActions={hands}
            canHoldHands // a press on a glove holds it, whatever the tool
            barApi={barApi}
            onPoint={onPoint}
            onLeave={onLeave}
            onStroke={{ start: (p) => wb.stroke.start(tool, p), move: wb.stroke.move, end: wb.stroke.end }}
          />
        </>
      }
      call={call}
      peerName='your student'
      alphabet={wb.strip && !gameOn ? <AlphabetBar strip={wb.strip} hands={hands.visible} me='tutor' canHold handActions={hands} api={barApi} stageApi={stageApi} /> : null}
      controls={layout}
      onPanelChange={setPanelState}
      panels={[{
        id: 'materials', label: gamesOpen ? 'Games' : 'Materials', icon: LayoutGrid,
        content: <MaterialsWorkspace pinned={pinned} finder={SHOW_DOCK_SEARCH ? finder : null} shortcutSlot={activePanel && !lessonOpen ? shortcutSlot : null} key={`tutor-${room.code || 'new'}-${room.key || 'pending'}`} scope={`tutor-${room.code || 'new'}-${room.key || 'pending'}`} tabs={[
          { id: 'letters', label: 'Letters', content: (query) => <TileBar embedded query={query} count={wb.tiles.length} selected={wb.tiles.find((tile) => tile.id === selectedTileId) || null} onAdd={wb.addTiles} onEdit={(text) => { const ok = wb.editTile(selectedTileId, text); if (ok) setSelectedTileId(null); return ok; }} onCancelEdit={() => setSelectedTileId(null)} onReset={wb.resetTiles} onClear={wb.clearTiles} boxes={wb.boxes} onBoxes={wb.setBoxes} boxTaps={wb.boxTaps} onResetSoundBoxes={wb.resetSoundBoxes} onShowSoundBoxes={!gameOn ? () => stageApi.current?.showSoundBoxes() : null} /> },
          libraryShelf,
          { ...libraryTab('picture', 'Pictures'), dockHidden: true },
          { ...libraryTab('worksheet', 'Worksheets'), dockHidden: true },
          ...(helperAvailable ? [{ id: 'helper', label: 'Helper', dockLabel: <HelperTabLabel />, heading: 'Lesson helper', search: false, fill: true, last: true,
            content: () => <LessonHelper chat={helperChat} student={helperStudent} context={helperContext} wordsDisabled={status !== 'open'}
              onStudent={(name) => { rememberLessonStudent(sessionStorage, name); setHelperStudent(lessonStudent(sessionStorage)); }}
              onWord={(tiles) => { wb.clearTiles(); wb.addTiles(tiles.join(' ')); layout.current?.closeSheet(); }} /> }] : []),
        ]} lesson={{ trigger: plansTrigger, open: false, onOpen: () => setLessonOpen(true), title: lessonRunner.lesson ? 'Tutor guide' : 'Lesson plans', detail: lessonRunner.lesson ? `${lessonRunner.lesson.title}${lessonRunner.index >= 0 ? ` · ${lessonRunner.index + 1}/${lessonRunner.lesson.activities.length}` : ''}` : null, content: null }} activity={{
          open: gamesOpen,
          onOpen: () => setGamesOpen(true),
          onClose: () => setGamesOpen(false),
          current: gameName,
          detail: gameView?.score,
          content: <TutorGamesPanel active={gameView?.id} lastReport={phoneme.lastReport} onSetup={setSetup}
            onResume={() => layout.current?.closeSheet()} start={startGame} visible={gamesOpen} />,
        }} />,
      }]}

    />
    {tileCard && <MaterialDialog centered compact open id='tile-sound' title={`Sound for ${tileCard}`} icon={Smile} popupVideo={popupVideo} onClose={() => setTileCard(null)}>
      <TileSoundCard key={tileCard} text={tileCard} library={library} disabled={status !== 'open'}
        onPlace={async (card, placeAs) => { const result = await placeCard(card, placeAs); if (result.placed?.length) setTileCard(null); }}
        onBuildWord={(tiles, boxes) => { if (boxes) wb.setBoxes(tiles.length); wb.addTiles(tiles.join(' ')); setTileCard(null); }} />
    </MaterialDialog>}
    {setup && <MaterialDialog centered compact open id={`${setup}-start`} title={GAMES.find(game => game.id === setup).name} icon={Gamepad2}
      popupVideo={popupVideo} onClose={() => setSetup(null)}>
      {setup === 'bingo'
        ? <BingoSetup classroom blocked={bingo.blocked} start={options => startGame('bingo', options)} />
        : <LadderSetup ladder={ladder} onStart={chain => startGame('ladder', chain)} />}
    </MaterialDialog>}
    <TutorGuide popupVideo={popupVideo} title={lessonRunner.lesson ? 'Tutor guide' : 'Lesson plans'} open={lessonOpen} onClose={closeGuide} returnFocusRef={guideTrigger} actions={room.code && lessonRunner.lesson ? <span className='min-[360px]:hidden'><CopyButton compact text={`${window.location.origin}/whiteboard/${room.code}`} label='Copy lesson link' /></span> : null}>
      <LessonPanel runner={lessonRunner} library={library} loadLibraryImage={loadLibraryImage} onOpenMaterial={openLessonMaterial} toolsFor={lessonToolItems} onAddMark={addTeachingMark} marksDisabled={status !== 'open' || gameOn} />
    </TutorGuide>
    <MaterialDialog centered compact={marksOpen} popupVideo={popupVideo} id="tutor-picture-library" icon={worksheets ? FileText : LayoutGrid}
      title={marksOpen ? 'Teaching marks' : preparedMaterial ? 'Choose teaching pieces' : worksheets ? 'Worksheet library' : 'Picture library'}
      open={Boolean(browsing) && !worksheetDocked} onClose={closePictureLibrary} previewOpen={picturePreviewOpen}
      catalogReady={marksOpen || worksheets || libraryState.status === 'ready'} catalogScrollTop={marksOpen ? 0 : catalog.scrollTop}
      onCatalogScroll={marksOpen ? undefined : scrollTop => updateCatalog({ scrollTop })}>
      {marksOpen ? <>
        <p className="mb-3 text-sm text-slate-600">Choose a mark to add it to the board.</p>
        <TeachingMarks disabled={marksDisabled} onAdd={mark => {
          const id = addTeachingMark(mark);
          if (id) {
            closePictureLibrary();
            layout.current?.closeSheet();
          }
          return id;
        }} />
      </> : libraryBody}
    </MaterialDialog>
    {gameUndo && !gameOn && undoToast}
    {/* No size: only its progress bar (fixed) and, for a long PDF, its page picker show. */}
    {backgroundImport && <div data-background-import className='h-0 w-0 overflow-hidden'>
      <PicturesPanel {...pictureProps} material='worksheet' embedded layout='drawer' incomingFile={backgroundImport}
        onWorksheetReady={id => shareSheet(id, sheetRef.current?.mode || 'side', { keepLibrary: true })}
        onImportDone={() => setBackgroundImport(null)} />
    </div>}
    {removing && <div role='status' data-remove-undo className='fixed inset-x-0 bottom-4 z-[60] flex justify-center px-3 pointer-events-none'>
      <div className='pointer-events-auto flex max-w-full items-center gap-1 rounded-2xl bg-slate-900 py-1 pl-4 pr-1 text-sm font-semibold text-white shadow-xl'>
        <span className='min-w-0 truncate'>Deleted {removing.title}</span>
        <button type='button' onClick={() => { clearTimeout(removing.timer); setRemoving(null); }} className='inline-flex min-h-11 items-center gap-1.5 rounded-xl px-3 font-bold text-violet-200 hover:bg-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-violet-300'>
          <Undo2 className='h-4 w-4' aria-hidden='true' />Undo
        </button>
      </div>
    </div>}
    {dropping && <div data-drop-hint aria-hidden='true' className='pointer-events-none fixed inset-3 z-[70] flex items-center justify-center rounded-3xl border-4 border-dashed border-violet-500 bg-violet-50/80'>
      <p className='rounded-2xl bg-white px-6 py-4 text-lg font-extrabold text-violet-800 shadow-lg'>Drop a PDF or picture to open it</p>
    </div>}
    </>
  );
}

const GAME_UNDO_MS = 8000;

// After a switch it sits over the top of the new game's board, where nothing needs a tap yet;
// after End game it floats near the top of the whiteboard, clear of the toolbars and sheets.
function GameUndoToast({ text, name, inline, onUndo, onDismiss }) {
  return (
    <div role='status' data-game-undo className={inline ? 'tb-notice' : 'fixed inset-x-0 top-[calc(4.25rem+env(safe-area-inset-top))] z-[60] flex justify-center px-3 pointer-events-none'}>
      <div className='pointer-events-auto flex max-w-full items-center gap-1 rounded-2xl bg-slate-900 py-1 pl-4 pr-1 text-sm font-semibold text-white shadow-xl'>
        <span className='min-w-0 truncate'>{text}</span>
        <button type='button' aria-label={`Undo: bring back ${name}`} onClick={onUndo} className='inline-flex min-h-11 items-center gap-1.5 rounded-xl px-3 font-bold text-violet-200 hover:bg-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-violet-300'>
          <Undo2 className='h-4 w-4' aria-hidden='true' />Undo
        </button>
        <button type='button' aria-label='Dismiss' onClick={onDismiss} className='inline-flex h-11 w-11 items-center justify-center rounded-xl text-slate-300 hover:bg-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-violet-300'>
          <X className='h-4 w-4' aria-hidden='true' />
        </button>
      </div>
    </div>
  );
}


// End lesson asks first, so a stray tap can't end the lesson for both screens.
function EndLesson({ studentHere, onEnd }) {
  const dialog = useRef(null);
  const close = () => dialog.current?.close();
  return (
    <>
      <button type='button' aria-haspopup='dialog' onClick={() => dialog.current.showModal()}
        className='shrink-0 rounded-full bg-slate-800 px-3 py-2 text-sm font-bold text-white hover:bg-slate-900 sm:px-4'>
        End lesson
      </button>
      <dialog ref={dialog} aria-labelledby='end-lesson-title' aria-describedby='end-lesson-description'
        onKeyDown={event => event.stopPropagation()}
        onClick={event => { if (event.target === event.currentTarget) close(); }}
        className='m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-sm overflow-y-auto rounded-2xl bg-white p-0 text-slate-900 shadow-xl backdrop:bg-slate-950/40'>
        <div className='p-5 sm:p-6'>
          <h2 id='end-lesson-title' className='text-lg font-bold'>End this lesson?</h2>
          <p id='end-lesson-description' className='mt-2 text-sm leading-6 text-slate-600'>
            {studentHere ? 'Your student sees a “Lesson finished” screen.' : 'The board closes.'} You can start again with the same code from the next screen.
          </p>
          <div className='mt-5 grid grid-cols-2 gap-3 text-sm font-semibold'>
            <button type='button' onClick={close}
              className='min-h-11 rounded-xl border border-slate-300 px-2 text-slate-700 hover:bg-slate-50 focus-visible:outline-violet-600'>Keep teaching</button>
            <button type='button' onClick={() => { close(); onEnd(); }}
              className='min-h-11 rounded-xl bg-slate-800 px-2 text-white hover:bg-slate-900 focus-visible:outline-offset-2 focus-visible:outline-violet-600'>End lesson</button>
          </div>
        </div>
      </dialog>
    </>
  );
}
