import { useLayoutEffect, useRef, useState } from 'react';
import { ChevronDown, Flag, Gamepad2, LayoutGrid, Settings2, Star, X } from 'lucide-react';
import './tutorGame.css';

export default function TutorGame({ activity, name, video, pages, panel, notice, openPanel, closePanel }) {
  const { id, score, field, controls, settings, stop } = activity;
  const [editing, setEditing] = useState(false);
  const content = useRef(null);
  const trigger = useRef(null);
  const settingsButton = useRef(null);
  const overlay = Boolean(panel || editing);
  const close = () => {
    if (panel) closePanel();
    setEditing(false);
  };
  useLayoutEffect(() => {
    if (overlay) content.current?.querySelector('button:not(:disabled), select')?.focus({ preventScroll: true });
    else if (trigger.current) {
      const target = trigger.current.isConnected ? trigger.current : settingsButton.current;
      target?.focus({ preventScroll: true });
      trigger.current = null;
    }
  }, [overlay]);
  const toggle = (event, which) => {
    if (overlay) return close();
    trigger.current = event.currentTarget;
    if (which === 'settings') setEditing(true);
    else openPanel(which === 'games');
  };
  return (
    <div className="tb-shell" onKeyDown={event => {
      if (overlay && event.key === 'Escape' && !event.defaultPrevented) {
        event.preventDefault();
        close();
      }
    }}>
      <div className="tb-game" data-tutor-game={id} data-bingo-board={id === 'bingo' || undefined} data-editing={overlay || undefined}>
        <div className="tb-header">
          <button type="button" className="tb-title" aria-label={overlay ? 'Resume game' : 'Games'} aria-expanded={Boolean(panel)}
            title={overlay ? 'Resume game' : 'Choose another game'} onClick={e => toggle(e, 'games')}>
            <Gamepad2 aria-hidden="true" /><span>{name}</span><ChevronDown aria-hidden="true" />
          </button>
          <span className="tb-score"><Star aria-hidden="true" />{score}</span>
          {overlay ? <button type="button" aria-label="Back to game" onClick={close}><X aria-hidden="true" /><span>Back to game</span></button> :
            <button ref={settingsButton} type="button" aria-label="Game settings" title="Game settings" onClick={e => toggle(e, 'settings')}>
              <Settings2 aria-hidden="true" /> <span>Game settings</span>
            </button>}
        </div>
        <div className="tb-body">
          <div className="tb-video">{video}</div>
          {notice}
          {overlay ? (
            <div className="tb-options" ref={content}>
              {panel || <div className="tb-settings">
                <h2>Game settings</h2>
                {settings(close)}
              </div>}
            </div>
          ) : <>
            <div className="tb-field" style={activity.fieldStyle}>{field}</div>
            {controls(event => toggle(event, 'settings'))}
          </>}
        </div>
        <div className="tb-footer">
          {pages}
          <button type="button" aria-label="Materials" onClick={e => toggle(e, 'materials')} disabled={overlay}>
            <LayoutGrid aria-hidden="true" /><span>Materials</span>
          </button>
          <button type="button" aria-label={`Put ${id === 'bridge' ? 'the bridge' : name} away`} onClick={stop}><Flag aria-hidden="true" /><span>End game</span></button>
        </div>
      </div>
    </div>
  );
}
