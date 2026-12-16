import { createPortal } from 'react-dom';
import { ResizeIcon } from '../objects/ObjectSizeControl.jsx';
import { useLayoutEffect, useRef, useState } from 'react';
import { Check, PanelRightOpen, PictureInPicture2 } from 'lucide-react';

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
export function VideoPosition({ windowState }) {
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
  const { layout, left, placement, save, dragged } = windowState;
  const resizable = layout.max > layout.min;
  const title = resizable ? 'Resize video or choose position' : 'Choose video position';
  return <>
    <button ref={button} type="button" data-resize-video={left ? 'left' : 'right'}
      className="video-placement-button" aria-label={title} title={title} aria-haspopup="dialog"
      onPointerUp={event => {
        // The drag surface suppresses synthetic touch clicks, including after a quick resize.
        if (event.pointerType === 'touch' && event.isPrimary && !dragged.current) setOpen(true);
      }}
      onClick={event => { if (!event.detail || !dragged.current) setOpen(true); }}>
      <ResizeIcon corner={left ? "sw" : "se"} />
    </button>
    {open && createPortal(<dialog ref={dialog} onClose={() => setOpen(false)} aria-label="Video position and size" onKeyDown={event => event.stopPropagation()}
      className="m-auto w-80 max-w-[calc(100%-24px)] rounded-2xl bg-white p-4 text-slate-900 shadow-xl backdrop:bg-slate-900/25">
      <h2 className="font-bold">Video position</h2>
      <div className="mt-3 grid grid-cols-2 gap-2">
        {corners.map((name, i) => {
          const x = i % 2, y = Math.floor(i / 2);
          const selected = placement.x === x && placement.y === y;
          return <button key={name} type="button" aria-pressed={selected}
            className="flex min-h-11 items-center justify-center gap-1 rounded-xl border border-slate-300 px-1 text-sm font-semibold hover:bg-slate-50 aria-pressed:border-violet-600 aria-pressed:bg-violet-50 aria-pressed:text-violet-800 focus-visible:outline-violet-600"
            onClick={() => save({ ...placement, x, y })}>{selected && <Check size={15} aria-hidden="true" />}{name}</button>;
        })}
      </div>
      {resizable && <label className="mt-4 flex items-center gap-4 text-sm font-semibold">
        Size
        <input type="range" min={layout.min} max={layout.max} value={layout.width}
          aria-valuetext={layout.width + ' pixels'} onChange={event => save({ ...placement, width: event.target.valueAsNumber })}
          className="object-size-slider h-11 min-w-0 flex-1 rounded-md focus-visible:outline-violet-600"
          style={{ '--size-progress': (layout.width - layout.min) / (layout.max - layout.min) * 100 + '%' }} />
      </label>}
      <button type="button" className="mt-3 min-h-11 w-full rounded-xl bg-violet-700 text-sm font-bold text-white hover:bg-violet-800 focus-visible:outline-violet-600"
        onClick={() => dialog.current.close()}>Done</button>
    </dialog>, document.body)}
  </>;
}
