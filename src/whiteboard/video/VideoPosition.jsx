import { createPortal } from 'react-dom';
import { ResizeIcon } from '../objects/ObjectSizeControl.jsx';
import { useLayoutEffect, useRef, useState } from 'react';
import { Check, MoreHorizontal, Maximize, MicOff, Minimize, PanelRightOpen, PictureInPicture2, X } from 'lucide-react';

export function DockButton({ windowState }) {
  const { detached, toggle } = windowState;
  const Icon = detached ? PanelRightOpen : PictureInPicture2;
  const label = detached ? 'Dock video in sidebar' : 'Float video over board';
  return <button type="button" data-video-dock onClick={toggle} title={label} aria-label={label} className="video-placement-button">
    <Icon aria-hidden="true" size={detached ? 19 : 16} />
    <span>{detached ? 'Dock' : 'Float'}</span>
  </button>;
}

const corners = ['Top left', 'Top right', 'Bottom left', 'Bottom right'];

// A tap opens the same controls without requiring a precise drag.
export function VideoPosition({ windowState, onExpand, onMinimize, actions, muted }) {
  const dialog = useRef(null);
  const button = useRef(null);
  const [open, setOpen] = useState(false);
  useLayoutEffect(() => {
    if (!open) return;
    const node = dialog.current;
    node.showModal();
    // Keep the slider still during a resize, away from the picture when there is room.
    const camera = button.current.closest('[data-video-window]').getBoundingClientRect();
    if (camera.bottom + node.offsetHeight + 24 <= window.innerHeight) node.style.marginBottom = '12px';
    else if (camera.top >= node.offsetHeight + 24) node.style.marginTop = '12px';
    else if (camera.left >= node.offsetWidth + 24) node.style.marginLeft = '12px';
    else if (camera.right + node.offsetWidth + 24 <= window.innerWidth) node.style.marginRight = '12px';
  }, [open]);
  const { layout, left, placement, save, dragged, detached, movable } = windowState;
  const resizable = movable && layout.max > layout.min;
  const title = resizable ? 'Resize video or choose position' : 'Choose video position';
  // Keep the grip mounted throughout a resize, including narrow portrait
  // frames. Separate the touch targets vertically when they cannot fit in a row.
  const canGrip = resizable && (layout.width >= 96 || layout.height >= 96);
  const perform = action => {
    dialog.current.close();
    action();
  };
  return <>
    <button type="button" ref={button} data-call-options={canGrip && !left ? 'left' : 'right'}
      data-narrow={canGrip && layout.width < 96 ? '' : undefined}
      aria-label="Video controls" aria-haspopup="dialog" aria-expanded={open} title="Video controls"
      onClick={() => setOpen(true)}>
      <span>{muted ? <MicOff size={16} aria-hidden="true" /> : <MoreHorizontal size={18} aria-hidden="true" />}</span>
    </button>
    {canGrip && <button type="button" data-resize-video={left ? 'left' : 'right'}
      className="video-placement-button" aria-label={title} title={title} aria-haspopup="dialog"
      onPointerUp={event => {
        // The drag surface suppresses synthetic touch clicks, including after a quick resize.
        if (event.pointerType === 'touch' && event.isPrimary && !dragged.current) setOpen(true);
      }}
      onClick={event => { if (!event.detail || !dragged.current) setOpen(true); }}>
      <ResizeIcon corner={left ? "sw" : "se"} />
    </button>}
    {open && createPortal(<dialog ref={dialog} onClose={() => setOpen(false)} aria-label="Video controls" onKeyDown={event => event.stopPropagation()}
      className="m-auto w-80 max-w-[calc(100%-24px)] rounded-2xl bg-white p-4 text-slate-900 shadow-xl backdrop:bg-slate-900/25">
      <div className="flex items-center justify-between">
        <h2 className="font-bold">Video controls</h2>
        <button type="button" aria-label="Close video controls" className="grid h-11 w-11 place-items-center rounded-full hover:bg-slate-100 focus-visible:outline-violet-600"
          onClick={() => dialog.current.close()}><X size={18} aria-hidden="true" /></button>
      </div>
      <div className="mt-1 grid grid-cols-2 gap-2">
        <button type="button" aria-label="Expand video" onClick={() => perform(onExpand)}
          className="flex min-h-11 items-center justify-center gap-1 rounded-xl bg-violet-50 text-sm font-bold text-violet-800 hover:bg-violet-100 focus-visible:outline-violet-600">
          <Maximize size={16} aria-hidden="true" />Expand
        </button>
        <button type="button" aria-label={detached ? 'Dock video in sidebar' : 'Minimize video (the call keeps going)'}
          onClick={() => perform(detached ? windowState.toggle : onMinimize)}
          className="flex min-h-11 items-center justify-center gap-1 rounded-xl bg-slate-100 text-sm font-bold text-slate-800 hover:bg-slate-200 focus-visible:outline-violet-600">
          {detached ? <><PanelRightOpen size={16} aria-hidden="true" />Dock</> : <><Minimize size={16} aria-hidden="true" />Minimize</>}
        </button>
      </div>
      {movable && <fieldset className="mt-3 grid grid-cols-2 gap-2">
        <legend className="mb-2 text-sm font-semibold">Position</legend>
        {corners.map((name, i) => {
          const x = i % 2, y = Math.floor(i / 2);
          const selected = placement.x === x && placement.y === y;
          return <button key={name} type="button" aria-pressed={selected}
            className="flex min-h-11 items-center justify-center gap-1 rounded-xl border border-slate-300 px-1 text-sm font-semibold hover:bg-slate-50 aria-pressed:border-violet-600 aria-pressed:bg-violet-50 aria-pressed:text-violet-800 focus-visible:outline-violet-600"
            onClick={() => save({ ...placement, x, y })}>{selected && <Check size={15} aria-hidden="true" />}{name}</button>;
        })}
      </fieldset>}
      {resizable && <label className="mt-4 flex items-center gap-4 text-sm font-semibold">
        Size
        <input type="range" min={layout.min} max={layout.max} value={layout.size}
          aria-valuetext={layout.size + ' pixels'} onChange={event => save({ ...placement, width: event.target.valueAsNumber })}
          className="object-size-slider h-11 min-w-0 flex-1 rounded-md focus-visible:outline-violet-600"
          style={{ '--size-progress': (layout.size - layout.min) / (layout.max - layout.min) * 100 + '%' }} />
      </label>}
      <div className="mt-3 flex items-center justify-center gap-3 border-t border-slate-200 pt-3">
        {actions}
      </div>
    </dialog>, document.body)}
  </>;
}
