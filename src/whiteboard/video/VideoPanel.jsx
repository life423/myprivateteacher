import { useVideoWindow } from './useVideoWindow.js';
import { DockButton, VideoTile } from './VideoPosition.jsx';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ArrowLeft, ChevronDown, ChevronRight, ChevronUp, Maximize, Maximize2, Mic, MicOff, Minimize2, PhoneOff, RefreshCw, Video, VideoOff } from 'lucide-react';
import '../objects/ObjectSizeControl.css';
import './videoPanel.css';

function showStream(video, stream, onRatio) {
  const measure = () => {
    if (video.videoWidth && video.videoHeight) {
      const ratio = video.videoWidth / video.videoHeight;
      video.parentElement?.style.setProperty('--camera-ratio', ratio);
      onRatio?.(ratio);
    }
  };
  video.addEventListener('resize', measure);
  if (video.srcObject !== stream) video.srcObject = stream;
  measure();
  return () => video.removeEventListener('resize', measure);
}

// Only the original incoming video plays sound. Reattach that same element
// synchronously if a rotation switches between a floating and docked panel.
function CallPlayer({ stream, player, preview, onRatio }) {
  const host = useRef(null);
  useLayoutEffect(() => {
    const video = player.current ??= document.createElement('video');
    video.autoplay = true;
    video.playsInline = true;
    video.className = 'rounded-xl';
    host.current.prepend(video);
    return showStream(video, stream, onRatio);
  }, [player, stream, onRatio]);
  return <div ref={host} className="camera-frame h-full w-full">{preview}</div>;
}

function StreamVideo({ stream, className = '' }) {
  const ref = useRef(null);
  useEffect(() => showStream(ref.current, stream), [stream]);
  return <video ref={ref} autoPlay playsInline muted className={className} />;
}

// Only this browser sees the corner choice. The camera and mic are already
// running, so attaching the local preview must never ask for them again.
export function SelfPreview({ stream, left, onMove }) {
  const ref = useRef(null);
  useLayoutEffect(() => {
    const video = ref.current;
    video.defaultMuted = true;
    video.muted = true;
    video.playsInline = true;
    video.srcObject = stream;
    return () => { video.srcObject = null; };
  }, [stream]);
  if (!onMove) return <div className="camera-inset">
    <div className="lesson-self-preview" data-corner="right">
      <video ref={ref} autoPlay playsInline muted aria-hidden="true" />
    </div>
  </div>;
  const label = left ? 'Move your video to the right' : 'Move your video to the left';
  return <div className="camera-inset">
    <button type="button" aria-label={label} title={label} onClick={onMove}
      className="lesson-self-preview" data-corner={left ? 'left' : 'right'}>
      <video ref={ref} autoPlay playsInline muted aria-hidden="true" />
    </button>
  </div>;
}

// The call player owns audio. A popup can show the same incoming stream in
// its own layer (including a native modal) without moving or restarting it.
export function PopupVideo({ stream, peer, onExpand }) {
  // Without onExpand (the student's view) the picture is shown but not enlarged.
  const Frame = onExpand ? 'button' : 'div';
  const anchor = useRef(null);
  const [covered, setCovered] = useState(false);
  useLayoutEffect(() => {
    const popup = anchor.current.closest('dialog, [role="dialog"], [data-tutor-guide], section');
    const drawer = popup.id === 'tutor-picture-library';
    let media;
    const check = () => {
      const current = document.querySelector('[data-video-media]');
      if (media !== current) {
        if (media) {
          media.removeAttribute('data-beside-drawer');
          observer.unobserve(media);
        }
        media = current;
        if (media) observer.observe(media);
      }
      const rect = media?.getBoundingClientRect();
      const expanded = rect?.width > 1 && rect.height > 1;
      if (drawer) {
        // The library is centered, so its right edge includes the inset.
        const beside = expanded && media.closest('[data-workspace-sidebar]') && rect.left >= popup.getBoundingClientRect().right;
        media?.toggleAttribute('data-beside-drawer', Boolean(beside));
        setCovered(!beside);
      } else {
        const bounds = popup.getBoundingClientRect();
        setCovered(!expanded || popup.tagName === 'DIALOG' ||
          (bounds.left < rect.right && bounds.right > rect.left && bounds.top < rect.bottom && bounds.bottom > rect.top));
      }
    };
    const observer = new ResizeObserver(check);
    observer.observe(popup);
    check();
    window.addEventListener('resize', check);
    document.addEventListener('transitionend', check);
    document.addEventListener('animationend', check);
    return () => {
      if (drawer) media?.removeAttribute('data-beside-drawer');
      observer.disconnect();
      window.removeEventListener('resize', check);
      document.removeEventListener('transitionend', check);
      document.removeEventListener('animationend', check);
    };
  }, []);
  const action = onExpand && { type: 'button', onClick: onExpand, 'aria-haspopup': 'dialog', 'aria-label': `Expand ${peer} video`, title: `Expand ${peer} video` };
  return <Frame ref={anchor} data-call-preview={peer} {...(action || { role: 'img', 'aria-label': `${capitalise(peer)} video` })}
    className={covered ? 'camera-frame block aspect-[4/3] min-h-11 min-w-11 w-[min(22vw,15dvh,8rem)] max-w-[35%] shrink-0 rounded-lg focus-visible:outline-violet-600' : 'hidden'}>
    {covered && <StreamVideo stream={stream} className="pointer-events-none rounded-lg" />}
  </Frame>;
}

function RoundButton({ onClick, label, tone = 'plain', children }) {
  const tones = {
    plain: 'bg-slate-100 text-slate-800 hover:bg-slate-200',
    off: 'bg-amber-100 text-amber-900 hover:bg-amber-200',
    danger: 'bg-rose-600 text-white hover:bg-rose-700',
  };
  return (
    <button type='button' onClick={onClick} aria-label={label} title={label} data-tone={tone} className={`inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-600 ${tones[tone]}`}>
      {children}
    </button>
  );
}

function DeviceToggles({ call }) {
  return <>
    <RoundButton onClick={call.toggleMic} label={call.micOn ? 'Mute microphone' : 'Unmute microphone'} tone={call.micOn ? 'plain' : 'off'}>
      {call.micOn ? <Mic className='h-5 w-5' aria-hidden='true' /> : <MicOff className='h-5 w-5' aria-hidden='true' />}
    </RoundButton>
    <RoundButton onClick={call.toggleCam} label={call.camOn ? 'Turn camera off' : 'Turn camera on'} tone={call.camOn ? 'plain' : 'off'}>
      {call.camOn ? <Video className='h-5 w-5' aria-hidden='true' /> : <VideoOff className='h-5 w-5' aria-hidden='true' />}
    </RoundButton>
  </>;
}

function LeaveVideo({ call }) {
  return <RoundButton onClick={call.stop} label='Leave video' tone='danger'>
    <PhoneOff className='h-5 w-5' aria-hidden='true' />
  </RoundButton>;
}

function RetryVideo({ call, compact = false }) {
  return <button type="button" onClick={call.retry} title="Retry video" aria-label="Retry video"
    className={`inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-violet-50 text-sm font-bold text-violet-800 hover:bg-violet-100 focus-visible:outline-violet-600 ${compact ? '' : 'px-3'}`}>
    {compact ? <span className="text-xs">Retry</span> : <><RefreshCw size={16} aria-hidden="true" />Retry video</>}
  </button>;
}

// The original player continues to own the audio. Keep this view above the
// different board layouts so rotating the device doesn't close it.
// Only the teacher sizes this view. A student always sees the whole picture at full size.
export function FaceToFace({ call, peerName, following, onReturn, preview, sizable = true }) {
  const dialog = useRef(null);
  const [size, setSize] = useState(100);
  const [fill, setFill] = useState(false);
  const stageSize = call.problem || !sizable ? 100 : size;
  useLayoutEffect(() => {
    const node = dialog.current;
    node.showModal();
    return () => node.close();
  }, []);
  return <dialog ref={dialog} aria-label={`Video with ${peerName}`} className="lesson-video"
    onCancel={event => { event.preventDefault(); if (!following) onReturn(); }}
    onKeyDown={event => event.stopPropagation()}>
    <div className="flex min-h-0 flex-1 items-center justify-center">
      <div data-video-stage={fill && sizable ? 'fill' : 'fit'} style={{ width: stageSize + '%', height: stageSize + '%' }} className="camera-frame">
        {call.problem ? <div className="flex h-full flex-col items-center justify-center gap-3">
          <p role="status" className="text-center font-semibold text-slate-700">{call.problem}</p>
          <RetryVideo call={call} />
        </div> : call.remoteStream ? <>
          <StreamVideo stream={call.remoteStream} className="rounded-2xl shadow-lg" />
          {preview}
        </>
          : <p role="status" className="grid h-full place-items-center text-center font-semibold text-slate-700">Waiting for {peerName} to rejoin video…</p>}
      </div>
    </div>
    <div className="lesson-video-bar rounded-2xl bg-white p-2 shadow-lg">
      {following ? <span role="status" className="px-2 text-sm font-semibold text-slate-600">Tutor-led video</span> :
      <button type="button" onClick={onReturn} className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl bg-violet-50 px-3 text-sm font-bold text-violet-800 hover:bg-violet-100 focus-visible:outline-violet-600">
        <ArrowLeft aria-hidden="true" size={18} />Back to board
      </button>}
      {sizable && <div className="lesson-video-sizing flex min-w-0 items-center justify-center gap-2">
        <label className="flex min-w-0 max-w-64 flex-1 items-center gap-3 whitespace-nowrap px-2 text-xs font-semibold text-slate-700">
          Video size
          <input type="range" className="object-size-slider h-11 min-w-0 w-full rounded-lg focus-visible:outline-violet-600"
            min="40" max="100" value={size} aria-valuetext={size + '%'} style={{ '--size-progress': (size - 40) / 60 * 100 + '%' }}
            onChange={event => setSize(event.target.valueAsNumber)} />
        </label>
        <button type="button" onClick={() => setFill(was => !was)}
          aria-label={fill ? 'Fit full video' : 'Fill video area'}
          title={fill ? 'Show the whole camera picture' : 'Fill the available space by cropping the edges'}
          className="inline-flex h-11 w-16 shrink-0 items-center justify-center gap-1.5 rounded-xl text-sm font-semibold text-slate-700 hover:bg-slate-100 focus-visible:outline-violet-600">
          {fill ? <Minimize2 size={16} aria-hidden="true" /> : <Maximize2 size={16} aria-hidden="true" />}
          {fill ? 'Fit' : 'Fill'}
        </button>
      </div>}
      <div className="flex items-center gap-1">
        <DeviceToggles call={call} />
        <LeaveVideo call={call} />
      </div>
    </div>
  </dialog>;
}

const capitalise = (text) => text.charAt(0).toUpperCase() + text.slice(1);
const activeStatuses = new Set(['starting', 'waiting', 'connecting', 'connected']);

// Idle video takes one compact row. Opening or hiding the picture never changes the call;
// the same remote media element stays mounted so audio also continues while minimized.
export default function VideoPanel({ ladderActive, activityDock = false, call, player, preview, peerName, teacher = false, floating = false, pinned = false, collapse = false, onExpand }) {
  const on = Boolean(call.localStream);
  const connected = call.status === 'connected';
  const active = on || Boolean(call.remoteStream) || activeStatuses.has(call.status);
  const [chosenOpen, setOpen] = useState(() => !collapse && active);
  // The teacher decides how big the student sees them. A student keeps the
  // incoming picture at its normal size: no expanding and no minimizing.
  const locked = !teacher && Boolean(call.remoteStream);
  const open = chosenOpen || (locked && !collapse);
  const [budget, setBudget] = useState(Infinity);
  const panel = useRef(null);
  const userMinimized = useRef(false);
  const previousActive = useRef(active);
  const previousCollapse = useRef(collapse);
  const beforeFocus = useRef(open);

  // Open once when a desktop call begins, not whenever stream/status props refresh.
  useEffect(() => {
    const wasActive = previousActive.current;
    previousActive.current = active;
    if (!active) {
      userMinimized.current = false;
      if (wasActive) {
        beforeFocus.current = false;
        setOpen(false);
      }
    } else if (!wasActive && !floating && !collapse && !userMinimized.current) {
      beforeFocus.current = true;
      setOpen(true);
    }
  }, [active, floating, collapse]);

  // Focus mode temporarily folds the picture; explicit actions during focus still win.
  useEffect(() => {
    if (previousCollapse.current === collapse) return;
    previousCollapse.current = collapse;
    if (collapse) {
      beforeFocus.current = open;
      setOpen(false);
    } else {
      setOpen(beforeFocus.current);
    }
  }, [collapse, open]);

  // Keep the media within its real host, leaving the controls and materials usable.
  // Only the viewport changes size: no stream is stopped or automatically minimized.
  useLayoutEffect(() => {
    const element = panel.current;
    if (!element || !active) return;
    const host = element.closest(floating ? '[data-video-boundary]' : '[data-workspace-sidebar]');
    if (!host) return;
    const measure = () => {
      // Short laptop windows still need room for both cameras and controls.
      const reserve = floating ? 0 : Math.min(280, Math.max(0, host.clientHeight - (teacher ? 224 : 168)));
      setBudget(Math.max(60, host.clientHeight - reserve));
    };
    const observer = new ResizeObserver(measure);
    observer.observe(host);
    measure();
    return () => observer.disconnect();
  }, [active, floating, teacher]);

  const changeOpen = (next) => {
    userMinimized.current = !next;
    beforeFocus.current = next;
    setOpen(next);
  };
  const start = () => {
    changeOpen(true);
    call.start();
  };

  let message = 'Your camera and mic stay off until you start video.';
  if (call.status === 'starting') message = 'Turning on your camera…';
  else if (call.status === 'waiting') message = `Waiting for ${peerName} to start video`;
  else if (call.status === 'connecting') message = 'Connecting…';
  else if (!on && call.peerOnVideo) message = `${capitalise(peerName)} is on video`;

  const Hide = floating ? ChevronDown : on ? ChevronRight : ChevronUp;
  const needsRetry = on && Boolean(call.problem);
  const expandedPicture = open && active && !needsRetry;
  const incoming = expandedPicture && call.remoteStream;
  const [ratio, setRatio] = useState(4 / 3);
  const windowState = useVideoWindow(panel, { teacher: teacher && !activityDock, ratio, mobile: floating, available: Boolean(on && incoming), pinned });
  const detached = windowState?.detached;
  const free = Boolean(windowState?.layout);
  // Keep the student picture and call controls together on short game boards.
  const compactGame = ladderActive && floating && !teacher && budget < 540;
  const slim = incoming && !free && (budget < 220 || compactGame);
  const tiny = !free && floating && on && budget < (needsRetry ? 140 : 112);
  const folded = tiny && !incoming;
  // The short floating layout has only an 80–96px-wide picture beside the
  // buttons. Keep it unobscured. Expanding video restores the self-view.
  const inset = expandedPicture && !tiny && !(slim && floating) ? preview : null;
  // In a single compact row only the padding surrounds the picture.
  // A second row needs another 44px for actions and an 8px gap.
  const padding = floating ? 16 : 24;
  // On short game boards the student still needs to see their teacher's face:
  // a large share of the space, never below 72px while the call buttons fit.
  const previewHeight = Math.max(44, Math.min(compactGame ? Math.min(150, Math.max(72, budget * 0.42)) : 96, budget - padding - (tiny ? 0 : 52)));
  const compactFloating = floating && !open;
  const launcher = !floating && !on;
  const startLabel = call.status === 'starting' ? 'Starting…' : call.peerOnVideo ? 'Join video' : 'Start video';
  // A narrow sidebar shows the short word, then just the camera icon (videoPanel.css).
  const shortLabel = call.status === 'starting' ? 'Starting…' : call.peerOnVideo ? 'Join' : 'Start';
  const startButton = !on && (
    <button
      type='button'
      onClick={start}
      disabled={call.status === 'starting'}
      aria-label={call.peerOnVideo ? `Join ${peerName} on video` : launcher ? startLabel : undefined}
      title={launcher ? startLabel : undefined}
      className='inline-flex min-h-11 min-w-0 max-w-full items-center justify-center gap-2 rounded-full bg-emerald-700 px-3 text-sm font-bold text-white hover:bg-emerald-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-600 disabled:opacity-50'
    >
      <Video className='h-4 w-4 shrink-0' aria-hidden='true' />
      <span data-short={shortLabel} className='min-w-0 whitespace-normal text-center leading-snug'>{startLabel}</span>
    </button>
  );
  const size = floating || detached ? 'p-2 shadow-xl ring-1 ring-slate-200' : 'p-3 shadow';

  const expand = (
    <button type="button" onClick={onExpand} aria-label="Expand video" aria-haspopup="dialog" title="Expand video"
      className="inline-flex min-h-11 min-w-11 items-center justify-center gap-1 rounded-xl bg-violet-50 px-1.5 text-xs font-bold text-violet-800 hover:bg-violet-100 focus-visible:outline-violet-600">
      <Maximize size={detached ? 19 : 16} aria-hidden="true" /><span className={slim || detached ? 'sr-only' : ''}>Expand</span>
    </button>
  );

  if (activityDock && active && !needsRetry) {
    // The picture fills the whole card. Call buttons sit over its lower edge,
    // as on the floating tile, instead of taking a row of their own.
    return <aside ref={panel} aria-label="Video call" data-video-state="expanded" data-video-window="activity">
      <div data-video-media className="camera-frame">
        {call.remoteStream ? <CallPlayer stream={call.remoteStream} player={player} preview={preview} onRatio={setRatio} />
          : <div className="grid h-full place-items-center p-2 text-center text-xs font-semibold text-slate-600">{preview}{message}</div>}
      </div>
      {call.remoteStream && <div className="activity-expand">{expand}</div>}
      <div className="activity-call-buttons" data-overlay={on ? '' : undefined}>
        {on ? <><DeviceToggles call={call} /><LeaveVideo call={call} /></> : startButton}
      </div>
    </aside>;
  }

  return (
    <aside ref={panel} aria-label='Video call' data-video-state={open ? 'expanded' : 'compact'}
      data-video-window={detached ? 'floating' : floating ? 'compact' : 'sidebar'}
      data-free-camera={free ? '' : undefined}
      data-movable={windowState?.movable ? '' : undefined}
      tabIndex={windowState?.movable ? 0 : undefined}
      aria-roledescription={windowState?.movable ? 'movable video window' : undefined}
      aria-description={windowState?.movable ? 'Drag or use the arrow keys to move. Drag a corner or press Shift and an arrow key to resize.' : undefined}
      {...windowState?.events}
      style={windowState?.style || (expandedPicture && Number.isFinite(budget) ? { maxHeight: budget } : undefined)}
      className={`relative w-full min-w-0 shrink-0 self-start rounded-2xl bg-white ${slim ? 'grid grid-cols-[minmax(0,1fr)_auto] gap-2' : folded ? 'flex justify-between' : 'flex flex-col gap-2'} ${size}`}>
      {needsRetry && <p role="status" className={tiny ? 'sr-only' : 'text-center text-sm font-semibold text-slate-700'}>{call.problem}</p>}
      {!free && !(locked && slim) && <div className={launcher ? 'video-launcher' : needsRetry ? 'flex justify-center' : slim ? `col-start-2 row-start-1 flex items-center ${compactGame ? 'flex-col justify-start' : ''}` : compactFloating && !on ? 'video-start-row' : `flex min-h-11 items-center justify-between gap-1`}>
        {needsRetry ? <RetryVideo call={call} compact={tiny} /> : incoming && !locked ? expand : compactFloating && !on ? startButton : !folded && (
          <span className="flex min-w-0 items-center gap-1.5 text-sm font-bold text-slate-700">
            <Video className='h-4 w-4 shrink-0' aria-hidden='true' />
            {!open && call.status === 'connecting' ? 'Connecting…' : 'Video'}
            {connected && <span className='h-2 w-2 shrink-0 rounded-full bg-emerald-500' role='img' aria-label='Connected' />}
          </span>
        )}
        {incoming && teacher && !floating && <DockButton windowState={windowState} />}
        {launcher && startButton}
        {!needsRetry && !locked && <button
          type='button'
          onClick={() => changeOpen(!open)}
          aria-expanded={open}
          aria-label={open ? (active ? 'Minimize video (the call keeps going)' : 'Hide video details') : (active ? 'Show video' : 'Show video details')}
          title={open ? (active ? 'Minimize video (the call keeps going)' : 'Hide video details') : (active ? 'Show video' : 'Show video details')}
          className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-slate-600 hover:bg-slate-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-600"
        >
          {open ? <Hide className='h-4 w-4' aria-hidden='true' /> : <ChevronDown className='h-4 w-4' aria-hidden='true' />}
        </button>}
      </div>}
      {/* Keep this wrapper and remote player mounted when folding, preserving remote audio. */}
      <div data-video-media aria-hidden={!expandedPicture || folded}
        style={slim ? { height: previewHeight } : undefined}
        className={expandedPicture && !folded ? 'camera-frame col-start-1 row-start-1 aspect-[4/3] min-h-0 w-full overflow-hidden rounded-xl' : 'pointer-events-none fixed left-0 top-0 h-px w-px overflow-hidden opacity-0'}>
        {call.remoteStream ? (
          <CallPlayer onRatio={setRatio} player={player} stream={call.remoteStream} preview={inset} />
        ) : expandedPicture ? (
          <div className={`flex h-full items-center justify-center bg-slate-900 p-3 text-center font-semibold text-slate-300 ${floating ? 'text-xs' : 'text-sm'}`}>
            {inset}
            <p className='min-w-0 break-words'>{message}</p>
          </div>
        ) : null}
      </div>
      {open && !active && !call.problem && <p className='break-words text-xs leading-relaxed text-slate-600'>{message}</p>}
      {!on && call.problem && <p role="status" className="break-words text-xs font-semibold text-slate-700">{call.problem}</p>}
      {free ? <VideoTile windowState={windowState} onExpand={onExpand} onMinimize={() => changeOpen(false)}
        toggles={<><DeviceToggles call={call} /><LeaveVideo call={call} /></>} />
      : on ? !(tiny && incoming) && (
        <div className={`col-span-2 flex shrink-0 justify-center ${folded ? '' : 'gap-2'}`}>
          <DeviceToggles call={call} />
          <LeaveVideo call={call} />
        </div>
      ) : open && floating ? startButton : null}
    </aside>
  );
}
