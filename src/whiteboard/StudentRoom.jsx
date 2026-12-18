import { settleReadingFrame } from './stage/readingFocus.js';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Eraser, Highlighter, LayoutGrid, MousePointer2, Pencil, Undo2 } from 'lucide-react';
import { navigate } from '../router.jsx';
import { useRealtime } from './useRealtime.js';
import { useFrameState } from './useFrameState.js';
import { useWhiteboard } from './useWhiteboard.js';
import Stage from './stage/Stage.jsx';
import { BoardPageIndicator } from './controls/BoardPages.jsx';
import { HIGHLIGHT, INK } from './stage/board.js';
import { STAGE } from '../../shared/whiteboard.js';
import { useHands } from './stage/useHands.js';
import WhiteboardLayout from './layout/WhiteboardLayout.jsx';
import MaterialsWorkspace from './materials/MaterialsWorkspace.jsx';
import TileBar from './materials/TileBar.jsx';
import AlphabetBar from './stage/AlphabetBar.jsx';
import { HandsTool, ToolButton, ToolRail } from './controls/Toolbar.jsx';
import PicturesPanel from './materials/PicturesPanel.jsx';
import { MaterialDialog } from './materials/MaterialDialog.jsx';
import { pictureUrl } from './materials/pictures.js';
import WorksheetView from './materials/WorksheetView.jsx';
import { useSheetInk } from './materials/useSheetInk.js';
import { useVideoCall } from './video/useVideoCall.js';
import { PopupVideo } from './video/VideoPanel.jsx';
import { MessageScreen, StageNotice, StatusPill, TopBar } from './ui.jsx';
import LessonFinished from './LessonFinished.jsx';
import BridgeBoard from '../bridge/BridgeBoard.jsx';
import PhonemeBoard from '../phoneme-pop/components/PhonemeBoard.jsx';
import { fromWire } from '../../shared/phoneme.js';
import BingoBoard from '../bingo/BingoBoard.jsx';
import { gameKind, BINGO_VERSION, LADDER_VERSION } from '../../shared/games.js';
import LadderBoard from '../ladder/LadderBoard.jsx';
import { useWordAudio } from '../useWordAudio.js';
import { usePopAudio } from '../phoneme-pop/game/usePopAudio.js';

const round4 = (n) => Math.round(n * 10000) / 10000;

const ENDINGS = {
  'no-room': ['We can’t find that room', 'Check the 4-digit code with your tutor and try again.'],
  'room-full': ['That room already has a student', 'Check the code with your tutor.'],
  'slow-down': ['Too many tries', 'Too many wrong codes from this network. Wait a few minutes, then try again.'],
  closed: ['The session is over', 'Your tutor ended the session. Great work!'],
  replaced: ['Open somewhere else', 'This session is now running in another tab or window.'],
};

function LeaveLesson({ code, onLeave }) {
  const dialog = useRef(null);
  return (
    <>
      <button type='button' aria-haspopup='dialog' onClick={() => dialog.current.showModal()}
        className='min-h-11 rounded-full border border-slate-300 px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50 focus-visible:outline-violet-600'>
        Leave
      </button>
      <dialog ref={dialog} aria-labelledby='leave-title' aria-describedby='leave-description'
        onKeyDown={event => event.stopPropagation()}
        onClick={event => { if (event.target === event.currentTarget) dialog.current.close(); }}
        className='m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-sm overflow-y-auto rounded-2xl bg-white p-0 text-slate-900 shadow-xl backdrop:bg-slate-950/40'>
        <div className='p-5 sm:p-6'>
          <h2 id='leave-title' className='text-lg font-bold'>Leave this lesson?</h2>
          <p id='leave-description' className='mt-2 text-sm leading-6 text-slate-600'>
            You can rejoin with code <strong className='text-slate-900'>{code}</strong> while the lesson is open.
          </p>
          <div className='mt-5 grid grid-cols-2 gap-3 text-sm font-semibold'>
            <button type='button' onClick={() => dialog.current.close()}
              className='min-h-11 rounded-xl bg-violet-600 px-2 text-white hover:bg-violet-700 focus-visible:outline-offset-2 focus-visible:outline-violet-600'>Stay</button>
            <button type='button' onClick={onLeave}
              className='min-h-11 rounded-xl border border-slate-300 px-2 text-slate-700 hover:bg-slate-50 focus-visible:outline-violet-600'>Leave lesson</button>
          </div>
        </div>
      </dialog>
    </>
  );
}

export default function StudentRoom({ code }) {
  const storageKey = `wb-student-${code}`;
  const [phase, setPhase] = useState('joining'); // joining | in | rejoining | a key of ENDINGS
  const [closedReason, setClosedReason] = useState(null); // why the lesson closed: 'ended' by the tutor, or 'tutor-left'
  const [tutorHere, setTutorHere] = useState(true);
  const [toolsOn, setToolsOn] = useState(false);
  const [tool, setTool] = useState('none'); // Select mode moves board objects without drawing.
  const [game, setGame] = useState(null); // the game the tutor has on (see shared/games.js), or null
  const [gamePrompt, setGamePrompt] = useState(null);
  const [selected, setSelected] = useState(null); // the letter picked from the bridge's tray
  const stageApi = useRef(null);
  const readingFocus = useRef(0);
  const barApi = useRef(null); // the phone alphabet bar, for hands dragged between it and the board
  const [browsing, setBrowsing] = useState(false); // the picture library slide-out
  const [pictureOpenRequest, setPictureOpenRequest] = useState(null);
  const [viewingPic, setViewingPic] = useState(null); // the picture open in the slide-out
  const [guidePic, setGuidePic] = useState(null); // the picture the tutor is pointing at
  const [sheet, setSheet] = useState(null); // a worksheet page the tutor shares (WorksheetView)
  const sheetInk = useSheetInk(useCallback(msg => sendRef.current(msg), []));
  const layout = useRef(null); // the shared layout: open a panel, focus mode
  // Zoom and pan are this screen's own. The tutor sees which part of the board it shows, and
  // can bring it to the part they're teaching (follow tutor).
  const [follow, setFollow] = useState(null);
  const lastView = useRef(null);
  const viewTimer = useRef(null);
  const sendView = (rect) => {
    lastView.current = { rect, scope: pageScope };
    if (viewTimer.current) return;
    viewTimer.current = setTimeout(() => {
      viewTimer.current = null;
      const pending = lastView.current;
      if (pending) wb.sendPageMessage({ t: 'view', ...pending.rect }, pending.scope);
    }, 200);
  };
  const [notice, setNotice] = useState(null);
  const [myMarker, setMyMarker] = useFrameState(null);
  const [tutorMarker, setTutorMarker] = useFrameState(null);
  const keyRef = useRef(sessionStorage.getItem(storageKey));
  const firstBoard = useRef(!keyRef.current);
  const joined = useRef(false);
  const retries = useRef(0);
  const retryTimer = useRef(null);
  const lastPoint = useRef(null);
  const sendRef = useRef(() => {});

  const wb = useWhiteboard('student', (msg) => sendRef.current(msg));
  const currentBoard = useRef(wb); currentBoard.current = wb;
  const pageScope = wb.pageScope();
  const pageSend = (message, origin = pageScope) => wb.sendPageMessage(message, origin);
  const hands = useHands({ me: 'student', send: pageSend, sendThrottled: wb.sendThrottled, cancelThrottled: wb.cancelThrottled });
  const call = useVideoCall('student', (msg) => sendRef.current(msg));
  const joinMessage = () => ({ t: 'join', code, bingoVersion: BINGO_VERSION, ladderVersion: LADDER_VERSION, key: keyRef.current || undefined });

  // The tutor decides whether the toolbar is available.
  const applyTools = (on, announce) => {
    setToolsOn(on);
    if (!on) setTool('none');
    if (announce) setNotice(on ? 'Your tutor turned on your tools ✏️' : 'Your tutor turned off the tools');
  };

  const { status, send } = useRealtime({
    hello: joinMessage,
    onMessage: (msg) => {
      if (call.handle(msg)) return;
      const before = wb.pageScope();
      if (!wb.acceptMessage(msg)) return;
      if (msg.t === 'board') {
        if (msg.pageId && (before?.pageId !== msg.pageId || before?.pageEpoch !== msg.pageEpoch)) {
          stageApi.current?.cancelInteractions('authority');
          clearTimeout(viewTimer.current); viewTimer.current = null; lastView.current = null;
          setSelected(null); setTool('none'); setMyMarker(null); setTutorMarker(null); setFollow(null);
          setBrowsing(false); setPictureOpenRequest(null); setViewingPic(null); setGuidePic(null);
        }
        wb.handle(msg);
        hands.handle(msg);
        setSelected(null);
        // A student joining after Start still needs the current word. Don't
        // repeat it on a page restore, reconnect, or already-solved step.
        const arriving = firstBoard.current && (
          (msg.game?.kind === 'ladder' && !msg.game.check?.solved) ||
          (msg.game?.kind === 'bingo' && !msg.game.hit && !msg.game.winner)
        );
        setGamePrompt(arriving ? { cue: msg.game.cue } : null);
        firstBoard.current = false;
        setGame(msg.game || null);
        applyTools(Boolean(msg.tools), false);
        return;
      }
      if (msg.t === 'game') {
        if (msg.announce && msg.game?.cue) setGamePrompt({ cue: msg.game.cue });
        else if (!['ladder', 'bingo'].includes(msg.game?.kind)) setGamePrompt(null);
        if (!msg.game || gameKind(msg.game) !== 'bridge' || !msg.game.tray?.includes(selected)) setSelected(null);
        setGame(msg.game || null);
      }
      if (sheetInk.handle(msg)) return;
      if (hands.handle(msg)) return;
      if (wb.handle(msg)) return;
      if (msg.t === 'sheet') { setSheet(msg.sheet || null); return; }
      if (msg.t === 'guide') {
        setGuidePic(msg.pic || null);
        if (msg.pic) setBrowsing(true); // the tutor is showing them a picture: open the library
        return;
      }
      if (msg.t === 'focus') {
        const request = ++readingFocus.current;
        const rect = { x: msg.x, y: msg.y, w: msg.w, h: msg.h };
        if (!msg.reading) return setFollow({ ...rect, n: Date.now() });
        const origin = wb.pageScope(), generation = wb.pictureWriteContext;
        const current = () => request === readingFocus.current && currentBoard.current.pageReady && currentBoard.current.pictureWriteContext === generation && currentBoard.current.pageScope()?.pageId === origin?.pageId && currentBoard.current.pageScope()?.pageEpoch === origin?.pageEpoch;
        setFollow(null); setBrowsing(false); layout.current?.closeSheet();
        void settleReadingFrame(stageApi, current).then(ready => { if (ready && current()) stageApi.current?.showRect(rect); });
        return;
      }
      if (msg.t === 'tools') {
        applyTools(Boolean(msg.on), true);
      } else if (msg.t === 'room') {
        keyRef.current = msg.key;
        sessionStorage.setItem(storageKey, msg.key);
        joined.current = true;
        retries.current = 0;
        setPhase('in');
      } else if (msg.t === 'presence') {
        setTutorHere(msg.tutor);
        if (!msg.tutor) {
          setTutorMarker(null);
          call.peerGone();
        }
      } else if (msg.t === 'p') {
        setTutorMarker(
          msg.m === 'none'
            ? null
            : { kind: msg.m, by: 'tutor', x: msg.x * STAGE.width, y: msg.y * STAGE.height, smooth: true },
        );
      } else if (msg.t === 'closed') {
        // The tutor may teach again on this code: keep the seat's key so this screen goes back in.
        if (msg.reason !== 'ended') {
          sessionStorage.removeItem(storageKey);
          keyRef.current = null;
        }
        clearTimeout(retryTimer.current);
        setClosedReason(msg.reason || null);
        setPhase('closed');
      } else if (msg.t === 'reopened' && msg.code === code) {
        firstBoard.current = true;
        retries.current = 0;
        setPhase('joining');
        sendRef.current(joinMessage());
      } else if (msg.t === 'error') {
        // After a deploy the room comes back once the tutor reconnects, so keep trying for about a
        // minute, less often as it goes: each miss counts toward the server's limit on wrong codes.
        if (msg.reason === 'no-room' && joined.current && retries.current < 8) {
          const wait = Math.min(12_000, 2000 * 1.5 ** retries.current);
          retries.current += 1;
          setPhase('rejoining');
          clearTimeout(retryTimer.current);
          retryTimer.current = setTimeout(() => sendRef.current(joinMessage()), wait);
        } else {
          setPhase(msg.reason);
        }
      }
    },
  });
  sendRef.current = send;
  useEffect(() => {
    if (status !== 'open') { hands.disconnect(); wb.disconnect(); }
  }, [status, hands.disconnect, wb.disconnect]);

  // Ending/replacement screens do not unmount the room. Stop local tracks and
  // cancel pending camera startup before leaving video hidden behind that screen.
  const callEnded = status === 'replaced' || Object.hasOwn(ENDINGS, phase);
  // The responsive layout can remount the board on rotation. Keep the
  // voice here so that moving the board neither interrupts nor repeats it.
  const pop = !callEnded && game?.kind === 'phoneme' ? game : null;
  const popAudio = usePopAudio(pop, pop?.cue);
  const bingo = game?.kind === 'bingo';
  const spokenGame = bingo || game?.kind === 'ladder';
  const gameAudio = useWordAudio(!callEnded && spokenGame ? game.cue : null, gamePrompt, bingo ? game.round + game.turn : undefined);
  useEffect(() => {
    if (callEnded) call.stop();
  }, [callEnded]);

  useEffect(() => () => clearTimeout(retryTimer.current), []);
  useEffect(() => () => clearTimeout(viewTimer.current), []);
  // When the tutor arrives (or comes back), tell them what this screen shows.
  useEffect(() => {
    if (tutorHere && lastView.current) wb.sendPageMessage({ t: 'view', ...lastView.current.rect }, lastView.current.scope);
  }, [tutorHere]);
  // The tutor sees whether the picture library is open here and which picture is open.
  useEffect(() => {
    pageSend({ t: 'browse', open: browsing, pic: browsing ? viewingPic : null });
  }, [browsing, viewingPic, tutorHere, wb.pageId, wb.pageEpoch]);

  useEffect(() => {
    if (!notice) return undefined;
    const timer = setTimeout(() => setNotice(null), 3000);
    return () => clearTimeout(timer);
  }, [notice]);

  useEffect(() => {
    if (!toolsOn) return undefined;
    const onKey = (event) => {
      if ((event.metaKey || event.ctrlKey) && !event.shiftKey && event.key.toLowerCase() === 'z') {
        event.preventDefault();
        wb.undo();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [toolsOn, wb.undo]);

  // Shows this pointer locally and shares it with the tutor.
  const share = (p, mode) => {
    lastPoint.current = p;
    if (mode === 'none') return; // nothing to show: the two hands are shared and held, not worn
    setMyMarker({ kind: mode, by: 'student', x: p.x, y: p.y });
    wb.sendPointer({ t: 'p', x: round4(p.x / STAGE.width), y: round4(p.y / STAGE.height), m: mode });
  };

  const chooseTool = (next) => {
    if (toolsOn) setNotice(null);
    setTool(next);
    if (next === 'none') {
      setMyMarker(null);
      wb.sendPointer({ t: 'p', m: 'none' });
    }
    const p = lastPoint.current;
    if (p) share(p, next);
  };

  // The tutor applies the tap and sends the game back, so the screen shows it once it's there
  const placeLetter = (slot, letter) => pageSend({ t: 'game:act', act: { a: 'place', slot, letter } });
  const ladderAct = (act) => {
    if (act.a === 'put') setSelected(null);
    pageSend({ t: 'game:act', act });
  };

  const finish = () => {
    send({ t: 'leave' });
    sessionStorage.removeItem(storageKey);
    navigate('/');
  };
  if (status !== 'replaced' && phase === 'closed') return <LessonFinished waiting={closedReason === 'ended'} onDone={finish} />;
  const ending = ENDINGS[status === 'replaced' ? 'replaced' : phase];
  if (ending) return <MessageScreen title={ending[0]}>{ending[1]}</MessageScreen>;

  const leave = () => {
    send({ t: 'leave' });
    sessionStorage.removeItem(storageKey);
    navigate('/whiteboard');
  };

  let pill = <StatusPill tone='good' compactLabel='Connected'>Connected to your tutor</StatusPill>;
  if (status !== 'open' || phase === 'rejoining') {
    const connection = joined.current ? 'Reconnecting…' : 'Connecting…';
    pill = <StatusPill tone={joined.current ? 'bad' : 'wait'} compactLabel={connection}>{connection}</StatusPill>;
  } else if (phase === 'joining') {
    pill = <StatusPill tone='wait' compactLabel='Joining…'>Joining…</StatusPill>;
  } else if (!tutorHere) {
    pill = <StatusPill tone='wait' compactLabel='Waiting'>Waiting for your tutor</StatusPill>;
  }

  const markers = [tutorMarker && { key: 'tutor', ...tutorMarker }, myMarker && { key: 'me', ...myMarker }].filter(Boolean);
  const holdActions = hands;

  // The Pictures panel's settings, shared by the side column (or sheet) and the slide-out.
  const pictureProps = {
    pictures: wb.pictures,
    offers: wb.offers,
    withheld: wb.withheld,
    canTake: toolsOn,
    guidePic,
    srcFor: (id) => pictureUrl(code, id),
    onPlace: wb.pieceActions.add,
    stageApi,
  };

  const sheetPicture = sheet && wb.pictures.find(p => p.id === sheet.pic);
  const sharedWorksheet = sheet && !game ? {
    mode: sheet.mode,
    share: sheet.share,
    node: <WorksheetView sheet={sheet} src={pictureUrl(code, sheet.pic)} title={sheetPicture?.title}
      ink={{ strokes: [...(sheetInk.ink.get(sheet.pic)?.values() || [])], canWrite: toolsOn, tool, aspect: sheetPicture ? sheetPicture.h / sheetPicture.w : 11 / 8.5,
        onDraw: (stroke, done) => sheetInk.draw(sheet.pic, stroke, done), onErase: id => sheetInk.erase(sheet.pic, id) }} />,
  } : null;
  return (
    <>
    <WhiteboardLayout
      worksheet={sharedWorksheet}
      ladderActive={spokenGame}
      header={
        <TopBar
          title='Your lesson'
          end={<LeaveLesson code={code} onLeave={leave} />}
        >
          <span className='shrink-0 text-base font-semibold text-slate-700'>Room {code}</span>
          {pill}
        </TopBar>
      }
      tools={
        toolsOn && !game && (
          <ToolRail label='Your tools'>
            <ToolButton icon={MousePointer2} label='Select' description='Select and move pictures and tiles' pressed={tool === 'none'} onClick={() => chooseTool('none')} />
            <HandsTool hands={hands} />
            <ToolButton icon={Pencil} label='Draw' swatch={INK.student} pressed={tool === 'pen'} onClick={() => chooseTool(tool === 'pen' ? 'none' : 'pen')} />
            <ToolButton icon={Highlighter} label='Highlight' swatch={HIGHLIGHT} pressed={tool === 'highlighter'} onClick={() => chooseTool(tool === 'highlighter' ? 'none' : 'highlighter')} />
            <ToolButton icon={Eraser} label='Erase' pressed={tool === 'eraser'} onClick={() => chooseTool(tool === 'eraser' ? 'none' : 'eraser')} />
            <ToolButton icon={Undo2} label='Undo' disabled={!wb.canUndo} onClick={wb.undo} />
          </ToolRail>
        )
      }
      renderBoard={focusControl =>
        game ? (
          <div className='flex h-full min-h-0 flex-col'>
            {gameKind(game) === 'phoneme' ? (
              <div className='min-h-0 flex-1'>
                <PhonemeBoard audio={popAudio} state={fromWire(game)} total={game.total} onIntent={(intent) => pageSend({ t: 'game:act', act: intent })} />
              </div>
            ) : bingo ? (
              <BingoBoard view={game} audio={gameAudio} onMark={cell => pageSend({
                t: 'game:act', act: { a: 'mark', cell, round: game.round, turn: game.turn },
              })} />
            ) : gameKind(game) === 'ladder' ? (
              <LadderBoard game={game} audio={gameAudio} selected={selected} onSelect={setSelected} onAct={ladderAct} />
            ) : gameKind(game) === 'bridge' ? (
              <div className='flex min-h-0 flex-1 items-center justify-center overflow-auto p-2'>
                <BridgeBoard game={game} selected={selected} onSelect={setSelected} onPlace={placeLetter} />
              </div>
            ) : (
              <p role="status" className="m-auto p-4">Please refresh the lesson to see this game.</p>
            )}
            <div data-board-footer className='flex h-11 shrink-0 items-center justify-between border-t border-slate-200 bg-slate-50 px-1'>
              <BoardPageIndicator pages={wb.pages} pageId={wb.pageId} />
              {focusControl}
            </div>
          </div>
        ) : (
        <>
          <Stage
            key={`${wb.pageId}:${wb.pageEpoch}`}
            pageControls={<BoardPageIndicator pages={wb.pages} pageId={wb.pageId} />}
            focusControl={focusControl}
            board={wb.board}
            me='student'
            strip={wb.strip}
            boxes={wb.boxes}
            boxTaps={wb.boxTaps}
            boxEpoch={wb.boxEpoch}
            onToggleSoundBox={wb.toggleSoundBox}
            canTapSoundBoxes={toolsOn}
            lines={wb.lines}
            tiles={wb.tiles}
            tileActions={wb.tileActions}
            pieces={wb.pieces}
            pictures={wb.pictures}
            pictureSrc={(id) => pictureUrl(code, id)}
            pieceActions={wb.pieceActions}
            canEditPieces={toolsOn}
            onSelectPiece={() => chooseTool('none')}
            onView={sendView}
            focus={follow}
            stageApi={stageApi}
            letters={hands.letters}
            hands={hands.visible}
            handActions={holdActions}
            canHoldHands={toolsOn} // with tools on, a press on a glove holds it, whatever the tool
            barApi={barApi}
            tool={tool}
            markers={markers}
            onPoint={(p) => share(p, tool)}
            onLeave={() => {
              setMyMarker(null);
              wb.sendPointer({ t: 'p', m: 'none' });
            }}
            onStroke={{ start: (p) => wb.stroke.start(tool, p), move: wb.stroke.move, end: wb.stroke.end }}
          />
          {phase === 'in' && notice && <StageNotice>{notice}</StageNotice>}
          {phase === 'in' && !notice && !tutorHere && <StageNotice>Waiting for your tutor…</StageNotice>}
        </>
        )
      }
      call={call}
      peerName='your tutor'
      alphabet={wb.strip && !spokenGame ? <AlphabetBar hands={hands.visible} me='student' canHold={toolsOn} handActions={holdActions} api={barApi} stageApi={stageApi} /> : null}
      controls={layout}
      // Games keep the whole board; materials only contain this lesson's shared images.
      panels={game ? [] : [{ id: 'materials', label: 'Materials', icon: LayoutGrid, content: <MaterialsWorkspace key={`student-${code}-${keyRef.current || 'pending'}`} scope={`student-${code}-${keyRef.current || 'pending'}`} tabs={[
        { id: 'letters', label: 'Letters', content: (query) => <TileBar canAdd={false} toolsOn={toolsOn} query={query} tiles={wb.tiles} boxes={wb.boxes} onShowSoundBoxes={!game ? () => stageApi.current?.showSoundBoxes() : null} /> },
        { id: 'pictures', label: 'Pictures', content: (query) => <PicturesPanel {...pictureProps} embedded searchQuery={query} onBrowse={() => setBrowsing(true)} onViewPicture={(request) => { setPictureOpenRequest({ ...request, n: Date.now() }); setBrowsing(true); }} onPlaced={() => layout.current?.closeSheet()} /> },
        { id: 'worksheets', label: 'Worksheets', content: (query) => <PicturesPanel {...pictureProps} embedded material='worksheet' searchQuery={query} onViewPicture={(request) => { setPictureOpenRequest({ ...request, n: Date.now() }); setBrowsing(true); }} onPlaced={() => layout.current?.closeSheet()} /> },
      ]} /> }]}

    />
    <MaterialDialog
      popupVideo={call.remoteStream && <PopupVideo stream={call.remoteStream} peer="tutor" />}
      dismissOnEmptyBackground
      open={browsing}
      onClose={() => {
        setBrowsing(false);
        setViewingPic(null);
        setPictureOpenRequest(null);
      }}
    >
      <PicturesPanel
        {...pictureProps}
        openPictureRequest={pictureOpenRequest}
        layout='drawer'
        browseOnly
        onOpenChange={setViewingPic}
        notice={guidePic ? { text: 'Your tutor picked a picture for you. Look for the blue glow.', tone: 'sky' } : null}
        onPlaced={() => {
          setBrowsing(false);
          setViewingPic(null);
          setPictureOpenRequest(null);
        }}
      />
    </MaterialDialog>
    </>
  );
}
