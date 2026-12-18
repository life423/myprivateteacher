import { Volume2 } from 'lucide-react';

// The cue, help and primary action stay in the same order as the dock reflows.
// A visual cue (Alphabet Bridge) has no playback control.
export default function TurnControls({ cue, audio, replay, step, title, feedback, success, hint, help, action, tools }) {
  const status = audio?.status;
  return (
    <section className="tb-controls" aria-label="Teacher controls">
      <div className="tb-call">
        {audio ? (
          <button type="button" className="tb-replay" data-playing={status === 'playing'} aria-label={replay} onClick={audio.play}>
            <strong>{cue}</strong><span><Volume2 aria-hidden="true" />Replay</span>
          </button>
        ) : <div className="tb-replay"><strong>{cue}</strong></div>}
        <div className="tb-feedback" role="status">
          <span>{step}</span>
          <b>{title}</b>
          <p className={success ? 'bingo-success' : ''}>
            {status === 'failed' ? 'Tap Replay to retry.' : status === 'blocked' ? 'Tap Replay for audio.' : feedback}
          </p>
        </div>
        {hint}
      </div>
      <div className="tb-actions">
        {[help, action].map(({ text, name, Icon, run, disabled, pressed, reveal }, i) => (
          <button key={i} type="button" className={!i || reveal ? 'bingo-secondary' : 'bingo-primary'}
            aria-label={name} title={name} aria-pressed={pressed} disabled={disabled} onClick={run}>
            <Icon aria-hidden="true" />{text}
          </button>
        ))}
      </div>
      {tools && <div className="tb-tools">
        {tools.map(({ text, name = text, Icon, run, disabled }) => (
          <button key={text} type="button" aria-label={name} title={name} disabled={disabled} onClick={run}>
            <Icon aria-hidden="true" /><span>{text}</span>
          </button>
        ))}
      </div>}
    </section>
  );
}
