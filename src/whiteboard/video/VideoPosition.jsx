import { Maximize, Minimize2, PanelRightOpen, PictureInPicture2 } from 'lucide-react';

export function DockButton({ windowState }) {
  const { detached, toggle } = windowState;
  const Icon = detached ? PanelRightOpen : PictureInPicture2;
  const label = detached ? 'Dock video in sidebar' : 'Float video over board';
  return <button type="button" data-video-dock onClick={toggle} title={label} aria-label={label} className="video-placement-button">
    <Icon aria-hidden="true" size={detached ? 19 : 16} />
    <span>{detached ? 'Dock' : 'Float'}</span>
  </button>;
}

const CORNERS = ['nw', 'ne', 'sw', 'se'];

// Everything for the floating call lives on the tile itself: Expand and Dock
// (or Minimize on a phone) along the top, mic, camera and end call along the
// bottom, and a resize handle in each corner. Only the teacher gets this tile.
// The handles are for pointers and touch; from the keyboard, the focused tile
// resizes with Shift and the arrow keys (see useVideoWindow).
export function VideoTile({ windowState, onExpand, onMinimize, toggles }) {
  const { layout, detached, movable } = windowState;
  const resizable = movable && layout.max > layout.min;
  const away = detached
    ? { label: 'Dock video in sidebar', Icon: PanelRightOpen, run: windowState.toggle, dock: true }
    : { label: 'Minimize video (the call keeps going)', Icon: Minimize2, run: onMinimize };
  return <div className="camera-controls">
    <div className="camera-top">
      <button type="button" aria-label="Expand video" title="Expand video" aria-haspopup="dialog" onClick={onExpand}>
        <Maximize aria-hidden="true" />
      </button>
      <button type="button" aria-label={away.label} title={away.label} data-video-dock={away.dock ? '' : undefined} onClick={away.run}>
        <away.Icon aria-hidden="true" />
      </button>
    </div>
    <div className="camera-toggles">
      {/* A tile too short for two rows keeps Expand here, beside the call buttons. */}
      <button type="button" data-short-only aria-label="Expand video" title="Expand video" aria-haspopup="dialog" onClick={onExpand}>
        <Maximize aria-hidden="true" />
      </button>
      {toggles}
    </div>
    {resizable && CORNERS.map(corner => <div key={corner} data-resize-video={corner} title="Drag to resize video" aria-hidden="true">
      <svg viewBox="0 0 12 12"><path d="M1 11V1h10" /></svg>
    </div>)}
  </div>;
}
