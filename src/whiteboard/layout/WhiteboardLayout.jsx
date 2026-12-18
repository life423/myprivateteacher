import { PanelSheet, shortLandscapePanelWidth, TABLET_SHARE } from './PanelSheet.jsx';
import { FloatingTools, FloatingVideo } from './FloatingTools.jsx';
import SidebarResize, { useSidebarWidth } from './SidebarResize.jsx';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Maximize2, Minimize2 } from 'lucide-react';
import { BOARD_SHAPE } from '../../../shared/whiteboard.js';
import VideoPanel, { FaceToFace, SelfPreview } from '../video/VideoPanel.jsx';
import { BoardFit } from '../stage/viewport.js';
import { DOCK, chooseArrangement, dockPlacement } from './arrangement.js';
import { TeachingDock } from './dock.js';
import { TUTOR_GUIDE_WIDTH, canDockTutorGuide } from '../../lessons/guideLayout.js';

const SIDE = { fill: false, bar: false, align: 'center', tutorGuideFit: false };
const SIDE_GUIDE = { ...SIDE, tutorGuideFit: true };

const FILL = { fill: true, bar: false };
const FILL_WITH_BAR = { fill: true, bar: true };
// Upright tablets fill the board like phones do, and keep it filled as the sheet slides.
const STACKED = { fill: true, bar: false, align: 'end', sticky: true };
const STACKED_WITH_BAR = { fill: true, bar: true, align: 'end', sticky: true };

// The one layout the tutor's and the student's screens share. Which arrangement a screen gets
// is worked out from the space it has (see arrangement.js), never from what the device is.
//  - Wide screens (1024px and up): tools | board | side column (video, then the panels).
//  - Narrower screens (tablets, phones): the board fills the space (upright phones start zoomed
//    to its height; pinch to zoom, two fingers to pan), with the tools behind a
//    floating pencil button, the video in a small window you can drag or shrink, and the
//    panels (letter tiles, pictures) in a sheet that slides up from a bar at the bottom.
//  - Focus mode, on any screen: just the board, the rest tucked away.
// The board is always the same 1600 x 1000 stage, scaled to fit, so both people see the
// same thing whatever their screens. `controls` lets a room open a panel or start focus mode.
function useArrangement() {
  const pick = () => ({
    arrangement: chooseArrangement(window.innerWidth, window.innerHeight),
    dock: dockPlacement(window.innerWidth, window.innerHeight),
    shortLandscape: window.innerHeight < 500 && window.innerWidth > window.innerHeight && window.innerWidth >= 568,
    viewportWidth: window.innerWidth,
    viewportHeight: window.innerHeight,
  });
  const [arrangement, setArrangement] = useState(pick);
  useEffect(() => {
    const update = () => setArrangement(pick());
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, []);
  return arrangement;
}



function BoardFocusButton({ active, onClick }) {
  const Icon = active ? Minimize2 : Maximize2;
  return (
    <button type='button' data-board-focus={active ? 'exit' : 'enter'} onClick={onClick}
      aria-label={active ? 'Exit focus' : 'Focus mode'}
      title={active ? 'Exit focus' : 'Focus on the board'}
      className={`inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center gap-1 rounded-lg px-2 text-xs font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-violet-600 ${active ? 'bg-violet-100 text-violet-800 hover:bg-violet-200' : 'text-slate-600 hover:bg-violet-100'}`}>
      <Icon className='h-4 w-4' aria-hidden='true' />
      {active ? 'Exit focus' : 'Focus'}
    </button>
  );
}

function ExitFocus({ onClick, inline = false }) {
  return (
    <button
      type='button'
      onClick={onClick}
      className={`${inline ? 'inline-flex min-h-11' : 'absolute left-1/2 top-3 z-30 flex -translate-x-1/2'} items-center gap-1.5 rounded-full bg-slate-900/80 px-3 py-1.5 text-sm font-semibold text-white shadow-lg hover:bg-slate-900`}
    >
      <Minimize2 className='h-4 w-4' aria-hidden='true' />
      Exit focus
    </button>
  );
}

// The divider between the board and a shared worksheet. Only the tutor gets a handle; the
// student's screen draws a plain line and follows the tutor's share of the space.
const clampShare = (n) => Math.min(0.75, Math.max(0.25, n));
function SheetDivider({ vertical, share, onShare }) {
  const drag = useRef(null);
  if (!onShare) return <div data-sheet-divider='follow' aria-hidden='true' className={vertical ? 'h-px w-full shrink-0 bg-slate-300' : 'h-full w-px shrink-0 bg-slate-300'} />;
  const at = (event) => {
    const area = drag.current?.area;
    if (!area) return share;
    const box = area.getBoundingClientRect();
    return clampShare(vertical ? (box.bottom - event.clientY) / box.height : (box.right - event.clientX) / box.width);
  };
  return <div role='separator' tabIndex={0} data-sheet-divider='tutor' aria-label='Worksheet size' aria-orientation={vertical ? 'horizontal' : 'vertical'}
    aria-valuemin={25} aria-valuemax={75} aria-valuenow={Math.round(share * 100)} aria-valuetext={`Worksheet takes ${Math.round(share * 100)}%`}
    title='Drag to change how much room the worksheet takes. The student’s screen follows.'
    className={`group flex shrink-0 touch-none select-none items-center justify-center rounded-lg outline-none focus-visible:bg-violet-100 ${vertical ? 'h-5 w-full cursor-row-resize' : 'h-full w-5 cursor-col-resize'}`}
    onKeyDown={(event) => {
      const step = { ArrowLeft: 0.05, ArrowUp: 0.05, ArrowRight: -0.05, ArrowDown: -0.05 }[event.key];
      if (step === undefined) return;
      event.preventDefault();
      onShare(clampShare(share + step));
    }}
    onPointerDown={(event) => {
      if (!event.isPrimary || event.button !== 0) return;
      drag.current = { id: event.pointerId, area: event.currentTarget.closest('[data-sheet-area]') };
      event.currentTarget.setPointerCapture(event.pointerId);
    }}
    onPointerMove={(event) => { if (drag.current?.id === event.pointerId) onShare(at(event)); }}
    onPointerUp={() => { drag.current = null; }} onPointerCancel={() => { drag.current = null; }}>
    <span className={`rounded-full bg-violet-500 group-hover:bg-violet-700 ${vertical ? 'h-1.5 w-16' : 'h-16 w-1.5'}`} />
  </div>;
}

// The board and a shared worksheet in one space. Side by side: the board takes what the
// worksheet leaves (stacked on upright screens). Full view: the worksheet covers the board,
// which stays measured underneath so nothing on it moves.
function SheetArea({ worksheet, vertical, board, className = '' }) {
  const full = worksheet.mode === 'full';
  return <div data-sheet-area={worksheet.mode} className={`relative flex min-h-0 min-w-0 ${vertical ? 'flex-col' : ''} ${className}`}>
    <div data-sheet-board inert={full ? '' : undefined} className='relative flex min-h-0 min-w-0 items-center justify-center'
      style={{ containerType: 'size', flex: full ? '1 1 100%' : `1 1 ${(1 - worksheet.share) * 100}%` }}>{board}</div>
    {!full && <SheetDivider vertical={vertical} share={worksheet.share} onShare={worksheet.onShare} />}
    <div data-sheet-pane className={full ? 'absolute inset-0 z-10' : 'flex min-h-0 min-w-0'} style={full ? undefined : { flex: `1 1 ${worksheet.share * 100}%` }}>{worksheet.node}</div>
  </div>;
}

export function DesktopTools({ tools, open, onToggle }) {
  // Center the disclosure and rail as one group beside the board. Bound it to
  // the available workspace so a short screen scrolls tools instead of clipping.
  return <div data-desktop-tools data-state={open ? 'open' : 'closed'} className='flex min-h-0 max-h-full shrink-0 self-center flex-col items-center gap-2'>
    <button type='button' aria-label={open ? 'Hide tools' : 'Show tools'} title={open ? 'Hide tools' : 'Show tools'} aria-expanded={open} onClick={onToggle} className='flex min-h-11 w-14 shrink-0 flex-col items-center justify-center gap-1 rounded-xl bg-white px-1 py-2 text-[11px] font-semibold text-slate-700 ring-1 ring-inset ring-slate-200 transition-colors hover:bg-violet-50 motion-reduce:transition-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-violet-500'>
      {open ? <ChevronLeft className='h-5 w-5' aria-hidden='true' /> : <ChevronRight className='h-5 w-5' aria-hidden='true' />}<span>Tools</span>
    </button>
    <div hidden={!open} inert={!open ? '' : undefined} className={`${open ? '' : 'hidden'} min-h-0 overflow-y-auto rounded-2xl [&_nav]:gap-2`}>{tools}</div>
  </div>;
}

export default function WhiteboardLayout({ ladderActive, header, banner, tools, board: staticBoard, renderBoard, renderActivity, alphabet, call, peerName, panels = [], controls, onPanelChange, persistentControls, guideOpen, sidebarTakeover, worksheet }) {
  const view = useArrangement();
  const { shortLandscape, viewportWidth, viewportHeight } = view;
  // Dock only where the existing adaptive layout has room for a side column.
  // Opening the guide never switches branches or remounts Stage/an active call.
  const tutorDesktop = guideOpen !== undefined && canDockTutorGuide(viewportWidth, viewportHeight);
  const arrangement = view.arrangement;
  const teacher = guideOpen !== undefined;
  const sidebar = useSidebarWidth(teacher, viewportWidth);
  const resizable = teacher && sidebar.maximum > 280;
  // A tutor-only worksheet can take over the side column (below the video) on wide screens,
  // at the same width as everything else the column shows.
  const dockable = resizable && arrangement === 'side';
  // The lesson plans open over the side column at the same width (see guideLayout.js).
  const guideWidth = teacher && resizable && view.dock !== 'bottom' ? `${sidebar.width}px` : null;
  useLayoutEffect(() => {
    if (!guideWidth || typeof document === 'undefined') return undefined;
    document.documentElement.style.setProperty('--teacher-sidebar-width', guideWidth);
    return () => document.documentElement.style.removeProperty('--teacher-sidebar-width');
  }, [guideWidth]);
  const guideDocked = tutorDesktop && guideOpen;
  const [railOpen, setRailOpen] = useState(() => !guideOpen);
  const railBeforeGuide = useRef(guideOpen ? true : null);
  useLayoutEffect(() => {
    if (guideOpen === undefined) return;
    if (guideOpen) {
      if (railBeforeGuide.current === null) railBeforeGuide.current = railOpen;
      setRailOpen(false);
    } else if (railBeforeGuide.current !== null) {
      setRailOpen(railBeforeGuide.current); railBeforeGuide.current = null;
    }
  }, [guideOpen]);
  const landscapeWidth = shortLandscapePanelWidth(viewportWidth);
  const [active, setActive] = useState(panels[0]?.id);
  // The bottom sheet: closed, open or full. Upright tablets have room for it docked open.
  const [sheet, setSheet] = useState(() => (arrangement === 'stacked' ? 'open' : 'closed'));
  // A tablet normally starts with Materials open. A restored teacher game
  // should show its card first, just like a newly started round.
  const activityActive = teacher && Boolean(renderActivity);
  useLayoutEffect(() => {
    if (activityActive) setSheet('closed');
  }, [activityActive]);
  // Keep the tutor's open/closed choice when resizing or rotating the workspace.
  const [focus, setFocus] = useState(false);
  // Different screen arrangements mount different panels. Retain the call's
  // combined player across that switch and release it when the call ends.
  const callPlayer = useRef(null);
  useLayoutEffect(() => () => {
    if (callPlayer.current) callPlayer.current.srcObject = null;
    callPlayer.current = null;
  }, [call?.remoteStream]);
  const [localVideo, setLocalVideo] = useState(false);
  const expandVideo = () => teacher ? call.leadView(true) : setLocalVideo(true);
  const following = !teacher && call?.teacherView;
  useEffect(() => {
    // A teacher taking over an already enlarged student view also owns its exit.
    if (!call?.remoteStream || following) setLocalVideo(false);
  }, [call?.remoteStream, following]);
  const showVideo = teacher ? call?.teacherView && call.localStream : (following || localVideo) && call?.remoteStream;
  const [previewLeft, setPreviewLeft] = useState(false);
  const preview = call?.localStream && call.camOn && (
    <SelfPreview stream={call.localStream} left={previewLeft} onMove={teacher ? () => setPreviewLeft(left => !left) : undefined} />
  );
  const enlarged = showVideo && (
    <FaceToFace call={call} preview={preview} peerName={peerName} following={following} sizable={teacher}
      onReturn={teacher ? () => call.leadView(false) : () => setLocalVideo(false)} />
  );
  // A board with its own focus toggle keeps the exit in the same place, clear of the paper.
  const board = renderBoard
    ? renderBoard(<BoardFocusButton active={focus} onClick={() => setFocus(was => !was)} />)
    : staticBoard;
  const exitOverlay = focus && !renderBoard && !persistentControls && <ExitFocus onClick={() => setFocus(false)} />;
  const panelNodes = useRef({});
  const revealFrame = useRef(null);
  const current = panels.some((p) => p.id === active) ? active : panels[0]?.id;
  const takeover = dockable && !guideDocked && !focus && sidebarTakeover ? sidebarTakeover : null;
  // The tutor's teaching dock goes under the board, with the video in a slim column beside it,
  // on screens where that leaves the bigger board (see dockPlacement). Its height is fixed, so
  // nothing opened in it moves the board. Focus and the docked guide hide it but keep it mounted.
  const bottomDock = arrangement === 'side' && teacher && dockable && view.dock === 'bottom' && !takeover;
  const dockHidden = focus || guideDocked;
  const visiblePanel = !takeover && !activityActive && !guideDocked && !focus && (arrangement === 'side' || sheet !== 'closed') ? current : null;
  useLayoutEffect(() => {
    onPanelChange?.({ visiblePanel, shortLandscape, dockable });
  }, [onPanelChange, visiblePanel, shortLandscape, dockable]);
  useEffect(() => () => cancelAnimationFrame(revealFrame.current), []);
  const showPanel = (id) => {
    if (!panels.some((panel) => panel.id === id)) return;
    setFocus(false);
    setActive(id);
    setSheet((was) => (was === 'closed' ? (window.innerHeight < 500 ? 'full' : 'open') : was));
    // A chooser must become visible even when its column was scrolled or focus mode hid it.
    cancelAnimationFrame(revealFrame.current);
    revealFrame.current = requestAnimationFrame(() => {
      const panel = panelNodes.current[id];
      panel?.scrollIntoView({ block: 'start' });
      panel?.focus({ preventScroll: true });
    });
  };
  if (controls) {
    controls.current = {
      show: showPanel,
      expandVideo,
      closeSheet() {
        setSheet('closed');
      },
      setFocus,
    };
  }

  const toolsBesideVideo = shortLandscape && sheet !== 'closed' && !focus;
  const sheetFor = (shares) =>
    panels.length > 0 && (
      <PanelSheet
        // An upright tablet gets the same six teaching categories in its sheet (the tutor only).
        panels={teacher && arrangement === 'stacked' ? panels.map((panel) => ({ ...panel, content: <TeachingDock.Provider value='sheet'>{panel.content}</TeachingDock.Provider> })) : panels}
        active={current}
        state={sheet}
        shares={shares}
        reserveVideo={Boolean(call?.remoteStream)}
        landscape={shortLandscape}
        landscapeWidth={landscapeWidth}
        hidden={focus}
        panelNodes={panelNodes}
        onState={setSheet}
        onTab={(id) => {
          setActive(id);
          setSheet((was) => (was === 'closed' ? (window.innerHeight < 500 ? 'full' : 'open') : was));
        }}
      />
    );

  // The normal header holds the resource shortcut. In focus mode this compact
  // replacement keeps it and Exit focus available without adding a second row.
  const resourceBar = focus && persistentControls && (
    <div data-focus-resource-controls className='relative z-30 flex min-h-12 shrink-0 items-center justify-between gap-3 border-b border-slate-200 bg-white px-3 py-1 sm:px-4'>
      {persistentControls}
      <ExitFocus inline onClick={() => setFocus(false)} />
    </div>
  );

  // A teacher activity can reserve its own space for the existing call player.
  // Keep the same media element across game changes, rotations and focus mode.
  if (activityActive) {
    return (
      <div className="flex h-dvh flex-col bg-slate-200">
        {enlarged}
        {!focus && header}
        {resourceBar}
        {!focus && banner}
        <main className="flex min-h-0 flex-1">
          {renderActivity({
            video: <VideoPanel activityDock teacher {...{ call, peerName, preview }} player={callPlayer} onExpand={expandVideo} />,
            panel: sheet !== 'closed' && panels.find(p => p.id === current)?.content,
          })}
          {guideDocked && <div aria-hidden="true" className="shrink-0" style={{ width: TUTOR_GUIDE_WIDTH }} />}
        </main>
      </div>
    );
  }

  // Tablets held upright: the labelled tools beside the board, the alphabet in its own bar, the
  // board filling the room below it (pinch to zoom, two fingers to pan, like phones), the video
  // floating in its corner, and tiles and pictures docked open below.
  if (arrangement === 'stacked') {
    return (
      <div className='relative flex h-dvh flex-col overflow-hidden bg-slate-200'>
        {enlarged}
        {!focus && header}
        {resourceBar}
        <div className='relative flex min-h-0 flex-1 gap-3 p-3'>
          {tools && <div className='flex shrink-0 items-center'>{tools}</div>}
          <div className='flex min-w-0 flex-1 flex-col gap-2'>
            {/* Full view takes the whole whiteboard away, its alphabet bar included. */}
            {worksheet?.mode !== 'full' && alphabet}
            <div className="relative min-h-0 flex-1 [&:has([data-board-footer])]:[--board-footer-height:44px]">
              {(() => {
                const stackedBoard = <main className='relative isolate h-full w-full overflow-hidden rounded-2xl bg-slate-100 shadow'>
                  <BoardFit.Provider value={alphabet ? STACKED_WITH_BAR : STACKED}>{board}</BoardFit.Provider>
                </main>;
                return worksheet ? <SheetArea worksheet={worksheet} vertical board={stackedBoard} className='h-full w-full' /> : stackedBoard;
              })()}
              <FloatingVideo>
                <VideoPanel ladderActive={ladderActive} teacher={teacher} preview={showVideo ? null : preview} player={callPlayer} call={call} peerName={peerName} floating collapse={focus} onExpand={expandVideo} />
              </FloatingVideo>
              {exitOverlay}
            </div>
          </div>
        </div>
        {sheetFor(TABLET_SHARE)}
      </div>
    );
  }

  if (arrangement === 'side') {
    return (
      <div className='flex h-dvh flex-col bg-slate-200'>
        {enlarged}
        {!focus && header}
        {resourceBar}
        {!focus && banner}
        <div className='relative flex min-h-0 flex-1 items-start justify-center gap-4 p-4'>
          {tools && (tutorDesktop ? <DesktopTools tools={tools} open={railOpen} onToggle={() => setRailOpen(was => !was)} /> : tools)}
          {/* With the dock at the bottom these wrap the board and the dock in one column; otherwise
              they add no box, so the board keeps its place in the tree and never remounts. */}
          <div data-board-column={bottomDock ? '' : undefined} className={bottomDock ? 'flex h-full min-h-0 min-w-0 flex-1 flex-col gap-4' : 'contents'}>
            <div data-dock-board={bottomDock ? '' : undefined} className={bottomDock && !worksheet ? 'flex min-h-0 w-full flex-1 items-center justify-center' : 'contents'} style={bottomDock && !worksheet ? { containerType: 'size' } : undefined}>
              {(() => {
                const sideBoard = <main className={`wb-board relative isolate min-w-0 rounded-2xl bg-slate-100 shadow ${resizable && !focus && !guideDocked && !worksheet && !bottomDock ? 'mx-auto' : ''}`}
                  style={worksheet || bottomDock ? { ...BOARD_SHAPE, width: 'min(100cqw, 160cqh)', height: 'auto' } : BOARD_SHAPE}>
                  <BoardFit.Provider value={guideDocked ? SIDE_GUIDE : SIDE}>{board}</BoardFit.Provider>
                </main>;
                return worksheet ? <SheetArea worksheet={worksheet} board={sideBoard} className={bottomDock ? 'min-h-0 w-full flex-1' : 'h-full flex-1'} /> : sideBoard;
              })()}
            </div>
            {bottomDock && <section data-teaching-dock='bottom' aria-label='Teaching dock' hidden={dockHidden} inert={dockHidden ? '' : undefined}
              style={{ height: DOCK.height }} className={`${dockHidden ? 'hidden' : 'flex'} w-full shrink-0 flex-col`}>
              {panels.map(({ id, content }) => (
                <div key={id} id={`whiteboard-panel-${id}`} tabIndex={-1} ref={(node) => { panelNodes.current[id] = node; }} className={id === current ? 'flex h-full min-h-0 flex-col outline-none' : 'hidden'}>
                  <TeachingDock.Provider value='bottom'>{content}</TeachingDock.Provider>
                </div>
              ))}
            </section>}
          </div>
          {guideDocked && <div data-tutor-guide-reservation aria-hidden='true' style={{ width: TUTOR_GUIDE_WIDTH }} className='h-full shrink-0' />}
          <aside data-workspace-sidebar id="lesson-sidebar" aria-label='Lesson tools'
            data-sidebar-takeover={takeover ? '' : undefined} data-dock-video={bottomDock ? '' : undefined} style={bottomDock ? { width: DOCK.video } : resizable ? { width: sidebar.width } : undefined} hidden={guideDocked || focus} inert={guideDocked || focus ? '' : undefined} className={`flex h-full min-h-0 shrink-0 flex-col gap-2 ${resizable ? 'teacher-sidebar relative' : '-m-1 w-64 overflow-hidden p-1 xl:w-72'} ${focus || guideDocked ? 'hidden' : ''}`}>
            {resizable && !guideDocked && !focus && !bottomDock && <SidebarResize {...sidebar} label={takeover ? 'Resize worksheet' : undefined} />}
            <VideoPanel ladderActive={ladderActive} teacher={teacher} preview={showVideo ? null : preview} player={callPlayer} call={call} peerName={peerName} onExpand={expandVideo} />
            {takeover && <div data-sidebar-worksheet className='flex min-h-0 flex-1 flex-col'>{takeover}</div>}
            {!takeover && !bottomDock && panels.length > 1 && (
              <div role='tablist' aria-label='Things for the board' className='sticky top-0 z-10 grid shrink-0 grid-cols-2 gap-1 rounded-2xl bg-white p-1 shadow'>
                {panels.map(({ id, label }) => (
                  <button
                    key={id}
                    type='button'
                    role='tab'
                    aria-selected={current === id}
                    onClick={() => setActive(id)}
                    className={`${panels.length === 3 && id === 'pictures' ? 'col-span-2 ' : ''}rounded-xl px-3 py-2 text-sm font-bold ${current === id ? 'bg-violet-600 text-white' : 'text-slate-600 hover:bg-violet-50'}`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            )}
            {!takeover && !bottomDock && panels.map(({ id, label, content }) => (
              <div key={id} id={`whiteboard-panel-${id}`} data-teaching-dock={teacher && dockable ? 'side' : undefined} role={panels.length > 1 ? 'tabpanel' : undefined} aria-label={panels.length > 1 ? label : undefined} tabIndex={-1} ref={(node) => { panelNodes.current[id] = node; }} className={id === current ? `${panels.length === 1 ? 'flex min-h-0 flex-1 flex-col ' : ''}scroll-mt-24 outline-none` : 'hidden'}>
                <TeachingDock.Provider value={teacher && dockable ? 'side' : null}>{content}</TeachingDock.Provider>
              </div>
            ))}
          </aside>
          {exitOverlay}
        </div>
      </div>
    );
  }

  return (
    <div className='relative flex h-dvh flex-col overflow-hidden bg-slate-200'>
      {enlarged}
      {!focus && header}
      {resourceBar}
      {!focus && banner}
      <div className='relative min-h-0 flex-1 p-2'>
        {/* The floating tools and video live in the same space as the board, above the bottom bar. */}
        <div data-sheet-area={worksheet?.mode} className='relative flex h-full w-full flex-col gap-2'>
          {/* The board omits its own strip whenever this bar is present. Keep the bar visible
              in landscape too, with compact rows that leave room for the writing area. */}
          {alphabet && worksheet?.mode !== 'full' && <div data-external-alphabet className='shrink-0 [@media(max-height:500px)]:[&_[aria-label=Alphabet]]:gap-0.5 [@media(max-height:500px)]:[&_[aria-label=Alphabet]]:p-1 [@media(max-height:500px)]:[&_[data-letter]]:h-7 [@media(max-height:500px)]:[&_[data-letter]]:rounded-md [@media(max-height:500px)]:[&_[data-letter]]:text-base'>{alphabet}</div>}
          <main className={`relative isolate min-h-0 w-full flex-1 overflow-hidden rounded-2xl bg-slate-100 shadow [&:has([data-board-footer])]:[--board-footer-height:44px] ${worksheet?.mode === 'full' ? '[&_[data-board-footer]]:invisible' : ''}`}>
            <BoardFit.Provider value={alphabet ? FILL_WITH_BAR : FILL}>{board}</BoardFit.Provider>
            {worksheet?.mode === 'full' && <div data-sheet-pane className='absolute inset-0 z-10'>{worksheet.node}</div>}
            {/* Inside the board, so they never sit over the alphabet bar */}
            <div
              style={toolsBesideVideo ? { right: landscapeWidth + 4, top: 'clamp(0px, (100% - var(--board-footer-height,0px) - 60px) / 2, 12px)', bottom: 'calc(var(--board-footer-height,0px) + 0.75rem)' } : undefined}
              className={toolsBesideVideo ? 'pointer-events-none absolute left-3 top-3 z-40 flex items-start gap-3' : 'contents'}
            >
              {tools && <FloatingTools tools={tools} focus={focus} docked={toolsBesideVideo}
                onOpen={() => { if (call.remoteStream && !shortLandscape) setSheet('closed'); }} />}
              <FloatingVideo docked={toolsBesideVideo}>
                <VideoPanel ladderActive={ladderActive} teacher={teacher} preview={showVideo ? null : preview} player={callPlayer} call={call} peerName={peerName} floating pinned={toolsBesideVideo} collapse={focus} onExpand={expandVideo} />
              </FloatingVideo>
            </div>
          </main>
          {worksheet?.mode === 'side' && <>
            <SheetDivider vertical share={worksheet.share} onShare={worksheet.onShare} />
            <div data-sheet-pane className='flex min-h-0 min-w-0' style={{ flex: `0 0 ${worksheet.share * 100}%` }}>{worksheet.node}</div>
          </>}
            {exitOverlay}
        </div>
      </div>
      {sheetFor()}
    </div>
  );
}
