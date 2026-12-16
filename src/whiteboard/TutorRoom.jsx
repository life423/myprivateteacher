import LessonPanel from '../lessons/LessonPanel.jsx';
import { lessonAssetUrl } from '../lessons/api.js';
import { partsForTeachingImage, selectionPartsForTeachingImage } from '../lessons/teachingPieceParts.js';
import TutorGuide from '../lessons/TutorGuide.jsx';
import { useLessonRunner } from '../lessons/useLessonRunner.js';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BookOpen, Crosshair, Eraser, Eye, EyeOff, FileText, LayoutGrid, MousePointer2, Pencil, Trash2, Undo2 } from 'lucide-react';
import BridgeBoard from '../bridge/BridgeBoard.jsx';
import TutorGamesPanel from './TutorGamesPanel.jsx';
import MaterialsWorkspace from './MaterialsWorkspace.jsx';
import SessionImageActions from './SessionImageActions.jsx';
import PhonemeBoard from '../phoneme-pop/components/PhonemeBoard.jsx';
import { usePhonemeTutor } from '../phoneme-pop/game/usePhonemeTutor.js';
import { useTutorBridge } from '../bridge/useTutorBridge.js';
import { navigate } from '../router.jsx';
import { useRealtime } from './useRealtime.js';
import { useFrameState, useWhiteboard } from './useWhiteboard.js';
import Stage from './Stage.jsx';
import BoardPages from './BoardPages.jsx';
import { INK } from './board.js';
import { STAGE } from './stage.js';
import { useHands } from './useHands.js';
import WhiteboardLayout from './WhiteboardLayout.jsx';
import AlphabetBar from './AlphabetBar.jsx';
import { ClearButton, HandsTool, LinesButton, Switch, ToolButton, ToolRail } from './Toolbar.jsx';
import { isLineSize } from '../../shared/lines.js';
import TileBar from './TileBar.jsx';
import PicturesPanel, { MaterialDialog } from './PicturesPanel.jsx';
import TeachingMarks from './TeachingMarks.jsx';
import { newPictureId, pictureUrl } from './pictures.js';
import { cleanPictureLibraryView, emptyPictureLibraryView, loadPictureLibraryView, savePictureLibraryView } from './pictureLibraryView.js';
import { LessonGate } from '../account/TeachGate.jsx';
import { useVideoCall } from './useVideoCall.js';
import { PopupVideo } from './VideoPanel.jsx';
import { CopyButton, FocusButton, MessageScreen, StatusPill, TopBar } from './ui.jsx';
import { clearStudentJoinHistory, StudentJoinHint, StudentJoinInstructions, useStudentJoinHelp } from './StudentJoinHelp.jsx';
import { loadTeachingSession, saveTeachingSession, TEACHING_SESSION_KEY } from './teachingSession.js';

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

// The controls are grouped by the tutor's task, with current states in plain text.
// All settings remain in the room; this component only presents the existing actions.
export function TutorLessonControls({ studentTools, onStudentTools, lines, onLines, strip, onStrip, showStudentView, onStudentView, studentHere, onShareView, onFocus, joinHelp }) {
  const switchRow = 'flex min-h-11 items-center justify-between gap-2 [&>button]:min-h-11 [&>button]:min-w-0 [&>button]:flex-1 [&>button]:rounded-lg';
  return (
    <div className='w-full space-y-4'>
      <section aria-label='Student participation'>
        <h3 className='mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500'>Student participation</h3>
        <div className={switchRow}>
          <Switch checked={studentTools} onChange={onStudentTools} label='Student tools' />
          <span aria-hidden='true' className={`shrink-0 rounded-md px-2 py-1 text-xs font-semibold ${studentTools ? 'bg-violet-50 text-violet-700' : 'bg-slate-100 text-slate-600'}`}>{studentTools ? 'On' : 'Off'}</span>
        </div>
      </section>
      <section aria-label='Board appearance'>
        <h3 className='mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500'>Board appearance</h3>
        <div className='space-y-2'>
          <div className='py-1'>
            <LinesButton inline size={lines} onChoose={onLines} />
          </div>
          <div className={switchRow}>
            <Switch checked={strip} onChange={onStrip} label='Alphabet strip' />
            <span aria-hidden='true' className='shrink-0 rounded-md bg-slate-100 px-2 py-1 text-xs font-semibold text-slate-600'>{strip ? 'On' : 'Off'}</span>
          </div>
        </div>
      </section>
      <section aria-label='View together'>
        <h3 className='mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500'>View together</h3>
        <div className='space-y-2'>
          <button
            type='button'
            aria-pressed={showStudentView}
            aria-label='Outline what the student can see'
            title={showStudentView ? 'Hide the outline of what the student can see' : 'Outline what the student can see'}
            onClick={onStudentView}
            className={`flex min-h-11 w-full items-center gap-2 rounded-lg border px-3 py-2 text-left text-sm font-semibold transition-colors duration-150 motion-reduce:transition-none ${showStudentView ? 'border-violet-200 bg-violet-50 text-violet-800' : 'border-slate-200 text-slate-700 hover:bg-slate-50'}`}
          >
            {showStudentView ? <Eye className='h-4 w-4 shrink-0' aria-hidden='true' /> : <EyeOff className='h-4 w-4 shrink-0' aria-hidden='true' />}
            <span className='min-w-0 flex-1'>Student view outline</span>
            <span aria-hidden='true' className='text-xs'>{showStudentView ? 'On' : 'Off'}</span>
          </button>
          <div>
            <button
              type='button'
              disabled={!studentHere}
              aria-label='Show my view to student'
              aria-describedby={!studentHere ? 'student-view-sharing-help' : undefined}
              title={studentHere ? 'Bring student to my view' : 'Connect a student to share your view'}
              onClick={onShareView}
              className='flex min-h-11 w-full items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-left text-sm font-semibold text-slate-700 transition-colors duration-150 hover:bg-violet-50 disabled:cursor-not-allowed disabled:text-slate-400 motion-reduce:transition-none'
            >
              <Crosshair className='h-4 w-4 shrink-0' aria-hidden='true' />
              Bring student to my view
            </button>
            {!studentHere && <p id='student-view-sharing-help' className='mt-1 px-3 text-xs leading-5 text-slate-500'>Connect a student to share your view</p>}
          </div>
          <div className='[&>button]:min-h-11 [&>button]:w-full [&>button]:justify-start [&>button]:gap-2 [&>button]:rounded-lg [&>button]:border-slate-200 [&>button]:px-3 [&>button]:py-2'>
            <FocusButton onClick={onFocus} />
          </div>
        </div>
      </section>
      {joinHelp}
    </div>
  );
}

export default function TutorRoom() {
  const [room, setRoom] = useState(loadSaved); // { code, key } once the server hands them out
  const [studentHere, setStudentHere] = useState(false);
  const [studentTools, setStudentTools] = useState(false);
  const [tool, setTool] = useState('none');
  const [busy, setBusy] = useState(false);
  const [gated, setGated] = useState(null); // why the server won't start a lesson ('sign-in', 'plan')
  const [selectedTileId, setSelectedTileId] = useState(null); // clicked, ready to change
  const [activePanel, setActivePanel] = useState(null);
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
  const openPicture = (request) => { clearPreparedMaterial(); setPictureOpenRequest({ ...request, n: Date.now() }); setBrowsing(wb.pictures.find(p => p.id === request.id)?.material === 'worksheet' ? 'worksheet' : 'picture'); };
  const [pictureLibraryView, setPictureLibraryView] = useState(loadPictureLibraryView);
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
  // The picture library, which this tutor's live room can draw from.
  const [library, setLibrary] = useState([]);
  const [libraryState, setLibraryState] = useState({ status: 'waiting' });
  // Saved room credentials are not authorized until this connection's room reply.
  const [confirmedRoom, setConfirmedRoom] = useState(null);
  const [libraryAttempt, setLibraryAttempt] = useState(0);
  const retryLibrary = useCallback(() => setLibraryAttempt((attempt) => attempt + 1), []);
  // One private object URL per image per room, shared by the panel and drawer.
  // Lazy thumbnail components request an image only when it approaches the viewport.
  const libraryPreviews = useMemo(() => new Map(), [room.code, room.key]);
  useEffect(() => () => {
    for (const preview of libraryPreviews.values()) {
      preview.cancelled = true;
      preview.controller.abort();
      if (preview.url) URL.revokeObjectURL(preview.url);
    }
    libraryPreviews.clear();
  }, [libraryPreviews]);
  const loadLibraryImage = useCallback((id) => {
    if (!room.code || !room.key) return Promise.reject(new Error('The lesson is reconnecting.'));
    if (libraryPreviews.has(id)) return libraryPreviews.get(id).promise;
    const preview = { controller: new AbortController(), cancelled: false, url: null };
    preview.promise = fetch(`/api/rooms/${room.code}/library/${encodeURIComponent(id)}/image`, {
      headers: { 'X-Room-Key': room.key }, signal: preview.controller.signal,
    }).then(async (response) => {
      if (!response.ok) throw new Error('The picture could not be loaded.');
      const blob = await response.blob();
      if (preview.cancelled) throw new Error('The lesson changed.');
      preview.url = URL.createObjectURL(blob);
      return preview.url;
    }).catch((error) => {
      if (libraryPreviews.get(id) === preview) libraryPreviews.delete(id);
      throw error;
    });
    libraryPreviews.set(id, preview);
    return preview.promise;
  }, [libraryPreviews, room.code, room.key]);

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

  const { status, send } = useRealtime({
    // Asking for the saved code again lets a refresh or a deploy keep the same room.
    hello: () => ({ t: 'create', code: roomRef.current.code, key: roomRef.current.key, pageProtocol: 1 }),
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
      if (hands.handle(msg)) return;
      if (wb.handle(msg)) return;
      if (msg.t === 'browse') return setStudentBrowse({ open: msg.open === true, pic: msg.pic || null });
      if (msg.t === 'view') return setStudentView({ x: msg.x, y: msg.y, w: msg.w, h: msg.h });
      if (msg.t === 'room') {
        const isNew = !roomRef.current.code;
        const saved = saveTeachingSession(sessionStorage, { code: msg.code, key: msg.key }, window.location.search);
        roomRef.current = saved;
        setRoom(saved);
        setConfirmedRoom(saved);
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

  // A WebSocket opening is not enough: wait for the server to confirm the room.
  // Rejoining after a restart gets a new confirmation and reloads the catalog.
  useEffect(() => {
    if (status !== 'open' || !confirmedRoom?.code || !confirmedRoom?.key) {
      setLibraryState({ status: 'waiting' });
      return undefined;
    }
    const controller = new AbortController();
    let live = true;
    let timedOut = false;
    setLibraryState({ status: 'loading' });
    const timeout = setTimeout(() => { timedOut = true; controller.abort(); }, 50000);
    fetch(`/api/rooms/${confirmedRoom.code}/library`, {
      headers: { 'X-Room-Key': confirmedRoom.key }, signal: controller.signal,
    }).then(async (response) => {
      if (!response.ok) throw new Error('The picture library could not be loaded.');
      const data = await response.json();
      if (!Array.isArray(data.cards)) throw new Error('The picture library could not be loaded.');
      if (live) {
        setLibrary(data.cards);
        setLibraryState({ status: 'ready' });
      }
    }).catch(() => {
      if (live) setLibraryState({ status: 'error', message: timedOut
        ? 'The picture library is taking too long to respond. Please try again.'
        : 'The picture library could not be loaded. Please try again.' });
    }).finally(() => clearTimeout(timeout));
    return () => {
      live = false;
      clearTimeout(timeout);
      controller.abort();
    };
  }, [confirmedRoom, status, libraryAttempt]);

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
    // Ask the dirty-note guard first. Cancelling must leave the live room open.
    if (!navigate('/whiteboard')) return;
    send({ t: 'end' });
    sessionStorage.removeItem(SAVED);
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

  // One game at a time: starting one puts the other away
  const startBridge = () => {
    if (phoneme.active) phoneme.stop();
    bridge.start();
  };
  const startPhoneme = () => {
    if (bridge.game) bridge.stop();
    phoneme.start();
  };

  let pill = <StatusPill tone='wait'>Waiting for student</StatusPill>;
  if (status !== 'open') pill = <StatusPill tone='bad'>Reconnecting…</StatusPill>;
  else if (studentHere) pill = <StatusPill tone='good'>Student connected</StatusPill>;

  const pointing = hands.letters.join(' ') || null; // the letters under the two hands
  const activity = studentMarker && ACTIVITY[studentMarker.kind];
  const markers = [studentMarker && { key: 'student', ...studentMarker }, myMarker && { key: 'me', ...myMarker }].filter(Boolean);

  // The Pictures panel's settings, shared by the side column (or sheet) and the slide-out.
  const marksDisabled = status !== 'open' || !wb.pageReady || wb.pagePending || Boolean(bridge.game) || phoneme.active;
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
  const pictureProps = {
    popupVideo,
    pictures: wb.pictures,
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
    onGiveAll: (cards) => wb.addLibraryCards(cards, room),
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

  const guideShortcut = () => lessonRunner.lesson && <button ref={guideTrigger} type='button' aria-label='Tutor guide' aria-expanded={lessonOpen} aria-controls='tutor-guide' onClick={() => setLessonOpen(open => !open)} className='inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center gap-1.5 rounded-xl border border-violet-200 bg-violet-50 px-2 text-sm font-bold text-violet-800 hover:bg-violet-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-500'><BookOpen className='hidden h-4 w-4 xl:block' aria-hidden='true' /><span className='xl:hidden'>Guide</span><span className='hidden xl:inline'>Tutor guide</span></button>;

  return (
    <>
    <WhiteboardLayout
      guideOpen={lessonOpen}
      persistentControls={<>{pictureLibraryShortcut()}{guideShortcut()}</>}
      header={
        <div data-tutor-header>
        <TopBar
          popupVideo={popupVideo}
          title='Alphabet Whiteboard'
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
          end={
            <button
              type='button'
              onClick={endSession}
              className='shrink-0 rounded-full bg-slate-800 px-3 py-2 text-sm font-bold text-white hover:bg-slate-900 sm:px-4'
            >
              End session
            </button>
          }
        >
          <div className='flex shrink-0 items-center gap-2'>
            <span title='Room code' className='rounded-lg bg-violet-600 px-2 py-1 font-mono text-xl font-bold tracking-wider text-white sm:px-3 sm:text-2xl sm:tracking-widest'>
              {room.code || '····'}
            </span>
            {room.code && <span className={lessonRunner.lesson ? 'max-[359px]:hidden' : ''}><CopyButton compact text={`${window.location.origin}/whiteboard/${room.code}`} label='Copy lesson link' /></span>}
          </div>
          <span className={lessonRunner.lesson ? 'max-md:sr-only' : 'contents'}>{pill}</span>
          {(!activePanel || gamesOpen || lessonOpen) && pictureLibraryShortcut(true)}
          {guideShortcut()}
        </TopBar>
        {joinHelp.hintVisible && <StudentJoinHint code={room.code} site={window.location.host} onDismiss={joinHelp.dismissHint} />}
        </div>
      }
      tools={!(bridge.game || phoneme.active) && (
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
        bridge.game ? (
          <div className='flex h-full min-h-0 flex-col'><div className='flex min-h-0 flex-1 items-center justify-center overflow-auto p-2'>
            <BridgeBoard game={bridge.game} selected={bridge.selected} onSelect={bridge.setSelected} onPlace={bridge.place} />
          </div><div className='flex h-11 shrink-0 items-center border-t border-slate-200 bg-slate-50 px-1'>{pageControls}</div></div>
        ) : phoneme.active ? (
          <div className='flex h-full min-h-0 flex-col'><div className='min-h-0 flex-1'>
            <PhonemeBoard state={phoneme.state} total={phoneme.bank.words[phoneme.state.level]?.length ?? 0} onIntent={phoneme.act} />
          </div><div className='flex h-11 shrink-0 items-center border-t border-slate-200 bg-slate-50 px-1'>{pageControls}</div></div>
        ) : (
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
            onToggleSoundBox={wb.toggleSoundBox}
            canTapSoundBoxes
            lines={wb.lines}
            tiles={wb.tiles}
            selectedTile={selectedTileId}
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
        )
      }
      call={call}
      peerName='your student'
      alphabet={wb.strip ? <AlphabetBar hands={hands.visible} me='tutor' canHold handActions={hands} api={barApi} stageApi={stageApi} /> : null}
      controls={layout}
      onPanelChange={setActivePanel}
      panels={[{
        id: 'materials', label: gamesOpen ? 'Games' : 'Materials', icon: LayoutGrid,
        content: <MaterialsWorkspace shortcutSlot={activePanel && !lessonOpen ? shortcutSlot : null} key={`tutor-${room.code || 'new'}-${room.key || 'pending'}`} scope={`tutor-${room.code || 'new'}-${room.key || 'pending'}`} tabs={[
          { id: 'letters', label: 'Letters', content: (query) => <TileBar embedded query={query} count={wb.tiles.length} selected={wb.tiles.find((tile) => tile.id === selectedTileId) || null} onAdd={wb.addTiles} onAddMark={addTeachingMark} onBrowseMarks={() => browse('marks')} marksDisabled={marksDisabled} onEdit={(text) => { const ok = wb.editTile(selectedTileId, text); if (ok) setSelectedTileId(null); return ok; }} onCancelEdit={() => setSelectedTileId(null)} onReset={wb.resetTiles} onClear={wb.clearTiles} boxes={wb.boxes} onBoxes={wb.setBoxes} boxTaps={wb.boxTaps} onResetSoundBoxes={wb.resetSoundBoxes} onShowSoundBoxes={!bridge.game && !phoneme.active ? () => stageApi.current?.showSoundBoxes() : null} /> },
          libraryTab('picture', 'Pictures'),
          libraryTab('worksheet', 'Worksheets'),
        ]} lesson={{ trigger: plansTrigger, open: false, onOpen: () => setLessonOpen(true), title: lessonRunner.lesson ? 'Tutor guide' : 'Lesson plans', detail: lessonRunner.lesson ? `${lessonRunner.lesson.title}${lessonRunner.index >= 0 ? ` · ${lessonRunner.index + 1}/${lessonRunner.lesson.activities.length}` : ''}` : null, content: null }} activity={{
          open: gamesOpen,
          onOpen: () => setGamesOpen(true),
          onClose: () => setGamesOpen(false),
          current: phoneme.active ? 'Phoneme Pop' : bridge.game ? 'Alphabet Bridge' : null,
          detail: phoneme.active ? `Level ${phoneme.state.level}` : bridge.game ? `${bridge.settings.length} letters` : null,
          content: <TutorGamesPanel bridge={bridge} phoneme={phoneme} startBridge={startBridge} startPhoneme={startPhoneme} visible={gamesOpen} />,
          quickAction: phoneme.active ? <button type='button' onClick={() => phoneme.act({ type: 'showNext' })} disabled={phoneme.state.phase !== 'tiles'} className='mt-1 min-h-11 w-full rounded-lg bg-violet-50 px-3 text-sm font-semibold text-violet-800 hover:bg-violet-100 disabled:opacity-40'>Next sound</button> : bridge.game ? <button type='button' onClick={bridge.showNext} className='mt-1 min-h-11 w-full rounded-lg bg-violet-50 px-3 text-sm font-semibold text-violet-800 hover:bg-violet-100'>Next gap</button> : null,
        }} />,
      }]}

    />
    <TutorGuide popupVideo={popupVideo} title={lessonRunner.lesson ? 'Tutor guide' : 'Lesson plans'} open={lessonOpen} onClose={closeGuide} returnFocusRef={guideTrigger} actions={room.code && lessonRunner.lesson ? <span className='min-[360px]:hidden'><CopyButton compact text={`${window.location.origin}/whiteboard/${room.code}`} label='Copy lesson link' /></span> : null}>
      <LessonPanel runner={lessonRunner} library={library} loadLibraryImage={loadLibraryImage} onOpenMaterial={openLessonMaterial} onAddMark={addTeachingMark} marksDisabled={status !== 'open' || Boolean(bridge.game) || phoneme.active} />
    </TutorGuide>
    <MaterialDialog centered compact={marksOpen} popupVideo={popupVideo} id="tutor-picture-library" icon={worksheets ? FileText : LayoutGrid}
      title={marksOpen ? 'Teaching marks' : preparedMaterial ? 'Choose teaching pieces' : worksheets ? 'Worksheet library' : 'Picture library'}
      open={Boolean(browsing)} onClose={closePictureLibrary} previewOpen={picturePreviewOpen}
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
      </> : <PicturesPanel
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
        material={worksheets ? 'worksheet' : 'picture'}
        browseOnly={Boolean(preparedMaterial)}
        catalogView={catalog}
        onCatalogViewChange={updateCatalog}
        onViewerChange={setPicturePreviewOpen}
        showLibrary
        notice={studentBrowsing ? { text: browseText, tone: 'violet' } : null}
        onPlaced={({ keepOpen, id }) => {
          if (!preparedMaterial) rememberMaterial(id);
          if (!keepOpen) {
            closePictureLibrary();
            layout.current?.closeSheet();
          }
        }}
      />}
    </MaterialDialog>
    </>
  );
}
