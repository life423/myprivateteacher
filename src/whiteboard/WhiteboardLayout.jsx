import SidebarResize, { useSidebarWidth } from './SidebarResize.jsx';
import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { ChevronDown, ChevronLeft, ChevronRight, ChevronUp, Maximize2, Minimize2, Pencil, X } from 'lucide-react';
import { BOARD_SHAPE } from './stage.js';
import VideoPanel, { FaceToFace, SelfPreview } from './VideoPanel.jsx';
import { BoardFit } from './viewport.js';
import { chooseArrangement } from './arrangement.js';
import { TUTOR_GUIDE_WIDTH, canDockTutorGuide } from '../lessons/guideLayout.js';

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

// The drawing tools on narrower screens: a labelled Tools button that opens the tool rail.
function FloatingTools({ tools, focus, docked = false, onOpen }) {
  // Open by default on tablets; closed on a phone held sideways, where it would cover the short board
  const [open, setOpen] = useState(() => window.innerWidth >= 640 && window.innerHeight >= 500);
  const trigger = useRef(null);
  const panel = useRef(null);
  const openedByUser = useRef(false);
  const id = useId();
  const close = () => {
    setOpen(false);
    requestAnimationFrame(() => trigger.current?.focus());
  };
  useEffect(() => {
    if (focus) setOpen(false);
  }, [focus]);
  useEffect(() => {
    if (!open) return undefined;
    const escape = (event) => {
      if (event.key === 'Escape' && !event.target.closest?.('dialog, [role="dialog"], [role="menu"]')) {
        event.preventDefault();
        close();
      }
    };
    if (openedByUser.current) panel.current?.querySelector('button')?.focus({ preventScroll: true });
    document.addEventListener('keydown', escape);
    return () => document.removeEventListener('keydown', escape);
  }, [open]);
  return (
    <div data-floating-tools style={docked ? { minWidth: 100 } : undefined} className={`pointer-events-none z-40 flex flex-col items-start gap-2 ${docked ? 'relative h-full min-w-0 flex-1' : 'absolute bottom-[calc(var(--board-footer-height,0px)+0.75rem)] left-3 max-h-[calc(100%-var(--board-footer-height,0px)-1.5rem)] max-w-[calc(100%-1.5rem)] landscape:bottom-auto landscape:top-3'}`}>
      <button
        ref={trigger}
        type='button'
        aria-expanded={open}
        aria-controls={id}
        aria-label='Show drawing tools'
        title='Show drawing tools'
        onClick={() => {
          openedByUser.current = true;
          onOpen?.();
          setOpen((was) => !was);
        }}
        className={`pointer-events-auto flex h-12 shrink-0 items-center gap-2 rounded-full bg-violet-600 px-4 text-sm font-bold text-white shadow-lg hover:bg-violet-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-500 ${open ? 'hidden' : ''}`}
      >
        <Pencil className='h-5 w-5' aria-hidden='true' />
        Tools
      </button>
      {/* Held upright, the tools sit in a grid that wraps, so every button stays on the screen */}
      {open && (
        <section data-floating-tool-panel ref={panel} id={id} aria-label='Drawing tools' className='pointer-events-auto flex w-full max-h-full max-w-full flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl portrait:w-56'>
          <header className='flex shrink-0 items-center justify-between gap-1 border-b border-slate-100 pl-2 pr-1'>
            <h2 className='min-w-0 truncate text-sm font-bold text-slate-800'>{docked ? 'Tools' : 'Drawing tools'}</h2>
            <button type='button' onClick={close} aria-label='Close drawing tools' className='inline-flex h-11 min-w-11 items-center justify-center rounded-xl text-slate-600 hover:bg-slate-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-violet-500'>
              <X className='h-5 w-5' aria-hidden='true' />
            </button>
          </header>
          <div className={`min-h-0 overflow-y-auto portrait:[&_nav]:grid portrait:[&_nav]:grid-cols-3 portrait:[&_nav]:gap-1 portrait:[&_nav>button]:w-full landscape:[&_nav]:flex-row landscape:[&_nav]:flex-wrap [&_nav]:w-full [&_nav]:rounded-none [&_nav]:shadow-none ${docked ? '[&_nav>button]:w-12' : ''}`}>
            {tools}
          </div>
        </section>
      )}
    </div>
  );
}

// The lane excludes the footer, Materials and the tool palette. Re-clamp a
// moved window whenever the available lane or the call controls change size.
function FloatingVideo({ children, docked = false }) {
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const box = useRef(null);
  const drag = useRef(null);
  const bounds = useRef(null);
  useLayoutEffect(() => {
    drag.current = null;
    const player = box.current;
    const lane = player.parentElement;
    const measure = () => {
      const minX = Math.min(0, player.offsetWidth - lane.clientWidth);
      const maxY = Math.max(0, lane.clientHeight - player.offsetHeight);
      bounds.current = (x, y) => ({
        x: Math.max(minX, Math.min(x, 0)),
        y: Math.min(maxY, Math.max(y, 0)),
      });
      setOffset(({ x, y }) => docked ? { x: 0, y: 0 } : bounds.current(x, y));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(lane);
    observer.observe(player);
    // A quick drag can be interpreted as a fling, consuming the next tap.
    // Claim touches on the draggable surface only. Buttons keep native taps.
    const claimDrag = event => {
      if (!docked && event.cancelable && !event.target.closest('button')) event.preventDefault();
    };
    player.addEventListener('touchstart', claimDrag, { passive: false });
    return () => {
      player.removeEventListener('touchstart', claimDrag);
      observer.disconnect();
    };
  }, [docked]);
  const onDown = (event) => {
    if (docked || event.target.closest('button')) return;
    drag.current = { id: event.pointerId, x: event.clientX - offset.x, y: event.clientY - offset.y };
    event.currentTarget.setPointerCapture(event.pointerId);
  };
  const onMove = (event) => {
    const d = drag.current;
    if (!d || d.id !== event.pointerId) return;
    setOffset(bounds.current(event.clientX - d.x, event.clientY - d.y));
  };
  const onUp = () => {
    drag.current = null;
  };
  return (
    <div data-video-boundary className={docked ? 'relative h-full w-48 shrink-0 sm:w-52' : 'video-lane absolute z-20 pointer-events-none'}>
      <div
        ref={box}
        style={{ transform: `translate(${offset.x}px, ${offset.y}px)` }}
        className="pointer-events-auto absolute right-0 top-0 w-48 max-w-full touch-none sm:w-52"
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
      >
        {children}
      </div>
    </div>
  );
}

// Narrow screens have a compact, labelled opener. The sheet remains modeless: tutors
// can keep using the board beside it. Native buttons provide the complete interaction;
// opening or closing never depends on finding a drag handle or making a precise gesture.
const SHARE = { open: 0.5, full: 0.88 };
const TABLET_SHARE = { open: 0.34, full: 0.88 };
// Leave a100px labelled Tools lane,208px video controls,12px gap and32px
// outer space exposed. Narrow landscape phones therefore get a smaller panel.
export const shortLandscapePanelWidth = (width) => Math.max(0, Math.min(320, width * 0.55, width - 352));
const GLIDE = 'transition-[height] duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none';

export function PanelSheet({ panels, active, state, onState, onTab, hidden, panelNodes, shares = SHARE, landscape = false, landscapeWidth = 320, reserveVideo = false }) {
  const slot = useRef(null);
  const bar = useRef(null);
  const trigger = useRef(null);
  const restoreFrame = useRef(null);
  const [barHeight, setBarHeight] = useState(56);
  const [landscapeTop, setLandscapeTop] = useState(0);
  const uid = useId();
  const open = state !== 'closed';
  const title = panels.length === 1 ? panels[0].label : 'Board materials';
  const bodyId = `${uid}-content`;
  const titleId = `${uid}-title`;
  useLayoutEffect(() => {
    const element = bar.current;
    if (!element) return undefined;
    const measure = () => { if (element.offsetHeight) setBarHeight(element.offsetHeight); };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  useLayoutEffect(() => {
    if (!landscape || !slot.current) return undefined;
    const element = slot.current;
    const room = element.previousElementSibling;
    const parent = element.parentElement;
    // Anchor below the actual header, rather than estimating its height. Keep
    // the collapsed bar's space reserved so the visible board does not resize.
    const measure = () => setLandscapeTop(Math.max(0, room.getBoundingClientRect().top - parent.getBoundingClientRect().top));
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(parent);
    observer.observe(room);
    return () => observer.disconnect();
  }, [landscape]);
  useEffect(() => () => cancelAnimationFrame(restoreFrame.current), []);
  const close = () => {
    onState('closed');
    cancelAnimationFrame(restoreFrame.current);
    restoreFrame.current = requestAnimationFrame(() => trigger.current?.focus({ preventScroll: true }));
  };
  const height = state === 'closed' ? `${barHeight}px` : `${shares[state] * 100}%`;
  return (
    <div ref={slot} data-panel-sheet-slot style={{
      height: landscape ? `${barHeight}px` : height,
      // Leave space for the header, alphabet, a compact call and the board footer.
      maxHeight: reserveVideo && !landscape ? 'max(8rem, calc(100dvh - 23rem))' : undefined,
    }} className={`shrink-0 ${landscape ? '' : GLIDE} ${hidden ? 'hidden' : ''}`}>
    <section
      data-panel-sheet
      aria-labelledby={titleId}
      style={landscape && open ? { top: landscapeTop, bottom: 0, width: landscapeWidth } : { height: '100%' }}
      onKeyDown={(event) => {
        if (!open || event.defaultPrevented || event.key !== 'Escape' || event.target.closest?.('dialog, [role="dialog"], [role="menu"]')) return;
        event.preventDefault();
        close();
      }}
      className={`${landscape && open ? 'absolute right-0 rounded-l-2xl border-l' : 'relative rounded-t-2xl'} z-30 flex max-w-full flex-col overflow-hidden border-t border-slate-200 bg-white shadow-[0_-4px_16px_rgba(15,23,42,0.08)]`}
    >
      <div ref={bar} className='shrink-0'>
        <div className='flex min-h-14 items-center justify-between gap-2 px-3 py-1.5'>
          <h2 id={titleId} className='min-w-0 flex-1 text-sm font-bold text-slate-800'>
            <button
              ref={trigger}
              type='button'
              aria-expanded={open}
              aria-controls={bodyId}
              onClick={() => open ? close() : onState(window.innerHeight < 500 ? 'full' : 'open')}
              className='inline-flex min-h-11 max-w-full items-center gap-2 rounded-lg px-2 text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-violet-500'
            >
              <span className='truncate'>{title}</span>
              {!open && <ChevronUp className='h-4 w-4 shrink-0 text-violet-600' aria-hidden='true' />}
            </button>
          </h2>
          {open && <>
            {!landscape && <button
              type='button'
              aria-label={`${state === 'full' ? 'Reduce' : 'Expand'} ${title} panel`}
              aria-controls={bodyId}
              title={`${state === 'full' ? 'Reduce' : 'Expand'} panel`}
              onClick={() => onState(state === 'full' ? 'open' : 'full')}
              className='inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-violet-500'
            >
              {state === 'full' ? <ChevronDown className='h-5 w-5' aria-hidden='true' /> : <ChevronUp className='h-5 w-5' aria-hidden='true' />}
            </button>}
            <button
              type='button'
              aria-label={`Close ${title}`}
              onClick={close}
              className='inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-lg border border-slate-200 px-3 text-sm font-semibold text-slate-700 hover:bg-slate-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-violet-500'
            >
              <X className='h-4 w-4' aria-hidden='true' />
              Close
            </button>
          </>}
        </div>
        {open && panels.length > 1 && <div
          role='tablist'
          aria-label='Things for the board'
          className='mx-3 mb-2 grid gap-1 rounded-xl bg-slate-100 p-1'
          style={{ gridTemplateColumns: `repeat(${panels.length}, minmax(0, 1fr))` }}
        >
          {panels.map(({ id, label }) => (
            <button
              key={id}
              id={`${uid}-${id}-tab`}
              type='button'
              role='tab'
              aria-selected={active === id}
              aria-controls={`whiteboard-panel-${id}`}
              onClick={() => onTab(id)}
              className={`min-h-11 rounded-lg px-2 text-sm font-bold focus-visible:outline focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-violet-500 ${active === id ? 'bg-violet-600 text-white' : 'text-slate-700 hover:bg-white'}`}
            >
              {label}
            </button>
          ))}
        </div>}
      </div>
      {/* MaterialsWorkspace owns its content scroller; the sheet adds no competing one. */}
      <div id={bodyId} aria-hidden={!open} inert={open ? undefined : ''} className={`min-h-0 flex-1 px-3 pb-3 ${panels.length === 1 ? 'overflow-hidden' : 'overflow-y-auto'} [&_[data-workspace-heading]]:sr-only`}>
        {panels.map(({ id, label, content }) => (
          <div key={id} id={`whiteboard-panel-${id}`} role={panels.length > 1 ? 'tabpanel' : undefined} aria-label={panels.length > 1 ? label : undefined} aria-labelledby={panels.length > 1 ? `${uid}-${id}-tab` : undefined} tabIndex={-1} ref={(node) => { panelNodes.current[id] = node; }} className={id === active ? `${panels.length === 1 ? 'flex h-full min-h-0 flex-col ' : ''}outline-none` : 'hidden'}>
            {content}
          </div>
        ))}
      </div>
    </section>
    </div>
  );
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

export default function WhiteboardLayout({ header, banner, tools, board: staticBoard, renderBoard, alphabet, call, peerName, panels = [], controls, onPanelChange, persistentControls, guideOpen }) {
  const view = useArrangement();
  const { shortLandscape, viewportWidth, viewportHeight } = view;
  // Dock only where the existing adaptive layout has room for a side column.
  // Opening the guide never switches branches or remounts Stage/an active call.
  const tutorDesktop = guideOpen !== undefined && canDockTutorGuide(viewportWidth, viewportHeight);
  const arrangement = view.arrangement;
  const teacher = guideOpen !== undefined;
  const sidebar = useSidebarWidth(teacher, viewportWidth);
  const resizable = teacher && sidebar.maximum > 280;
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
    <SelfPreview stream={call.localStream} left={previewLeft} onMove={() => setPreviewLeft(left => !left)} />
  );
  const enlarged = showVideo && (
    <FaceToFace call={call} preview={preview} peerName={peerName} following={following}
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
  const visiblePanel = !guideDocked && !focus && (arrangement === 'side' || sheet !== 'closed') ? current : null;
  useLayoutEffect(() => {
    // A landscape sheet sits over the board footer. Keep launchers inside it.
    onPanelChange?.(shortLandscape ? null : visiblePanel);
  }, [onPanelChange, visiblePanel, shortLandscape]);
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
        panels={panels}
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
            {alphabet}
            <div className="relative min-h-0 flex-1 [&:has([data-board-footer])]:[--board-footer-height:44px]">
              <main className='relative isolate h-full w-full overflow-hidden rounded-2xl bg-slate-100 shadow'>
                <BoardFit.Provider value={alphabet ? STACKED_WITH_BAR : STACKED}>{board}</BoardFit.Provider>
              </main>
              <FloatingVideo>
                <VideoPanel preview={showVideo ? null : preview} player={callPlayer} call={call} peerName={peerName} floating collapse={focus} onExpand={expandVideo} />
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
          <main className={`wb-board relative isolate min-w-0 rounded-2xl bg-slate-100 shadow ${resizable && !focus && !guideDocked ? 'mx-auto' : ''}`} style={BOARD_SHAPE}>
            <BoardFit.Provider value={guideDocked ? SIDE_GUIDE : SIDE}>{board}</BoardFit.Provider>
          </main>
          {guideDocked && <div data-tutor-guide-reservation aria-hidden='true' style={{ width: TUTOR_GUIDE_WIDTH }} className='h-full shrink-0' />}
          <aside data-workspace-sidebar id="lesson-sidebar" aria-label='Lesson tools'
            style={resizable ? { width: sidebar.width } : undefined} hidden={guideDocked || focus} inert={guideDocked || focus ? '' : undefined} className={`flex h-full min-h-0 shrink-0 flex-col gap-2 ${resizable ? 'teacher-sidebar relative' : '-m-1 w-64 overflow-hidden p-1 xl:w-72'} ${focus || guideDocked ? 'hidden' : ''}`}>
            {resizable && !guideDocked && !focus && <SidebarResize {...sidebar} />}
            <VideoPanel preview={showVideo ? null : preview} player={callPlayer} call={call} peerName={peerName} onExpand={expandVideo} />
            {panels.length > 1 && (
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
            {panels.map(({ id, label, content }) => (
              <div key={id} id={`whiteboard-panel-${id}`} role={panels.length > 1 ? 'tabpanel' : undefined} aria-label={panels.length > 1 ? label : undefined} tabIndex={-1} ref={(node) => { panelNodes.current[id] = node; }} className={id === current ? `${panels.length === 1 ? 'flex min-h-0 flex-1 flex-col ' : ''}scroll-mt-24 outline-none` : 'hidden'}>
                {content}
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
        <div className='relative flex h-full w-full flex-col gap-2'>
          {/* The board omits its own strip whenever this bar is present. Keep the bar visible
              in landscape too, with compact rows that leave room for the writing area. */}
          {alphabet && <div data-external-alphabet className='shrink-0 [@media(max-height:500px)]:[&_[aria-label=Alphabet]]:gap-0.5 [@media(max-height:500px)]:[&_[aria-label=Alphabet]]:p-1 [@media(max-height:500px)]:[&_[data-letter]]:h-7 [@media(max-height:500px)]:[&_[data-letter]]:rounded-md [@media(max-height:500px)]:[&_[data-letter]]:text-base'>{alphabet}</div>}
          <main className='relative isolate min-h-0 w-full flex-1 overflow-hidden rounded-2xl bg-slate-100 shadow [&:has([data-board-footer])]:[--board-footer-height:44px]'>
            <BoardFit.Provider value={alphabet ? FILL_WITH_BAR : FILL}>{board}</BoardFit.Provider>
            {/* Inside the board, so they never sit over the alphabet bar */}
            <div
              style={toolsBesideVideo ? { right: landscapeWidth + 4, top: 'clamp(0px, (100% - var(--board-footer-height,0px) - 60px) / 2, 12px)', bottom: 'calc(var(--board-footer-height,0px) + 0.75rem)' } : undefined}
              className={toolsBesideVideo ? 'pointer-events-none absolute left-3 top-3 z-40 flex items-start gap-3' : 'contents'}
            >
              {tools && <FloatingTools tools={tools} focus={focus} docked={toolsBesideVideo}
                onOpen={() => { if (call.remoteStream && !shortLandscape) setSheet('closed'); }} />}
              <FloatingVideo docked={toolsBesideVideo}>
                <VideoPanel preview={showVideo ? null : preview} player={callPlayer} call={call} peerName={peerName} floating collapse={focus} onExpand={expandVideo} />
              </FloatingVideo>
            </div>
          </main>
            {exitOverlay}
        </div>
      </div>
      {sheetFor(SHARE)}
    </div>
  );
}
