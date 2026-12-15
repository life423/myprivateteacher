import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Mic, Volume2, X } from 'lucide-react';

const action = 'inline-flex min-h-11 shrink-0 items-center justify-center rounded-xl px-3 text-sm font-bold focus-visible:outline-violet-600';

export function SoundNotice({ call, peerName }) {
  const { sound } = call;
  if (!sound || !call.remoteStream || sound.checking) return null;
  const message = sound.blocked ? 'Sound is paused.' : sound.micLost ? 'Your microphone stopped.' :
    sound.incomingLost ? 'Audio from ' + peerName + ' stopped.' : null;
  if (!message) return null;
  return <div role="status" data-sound-notice className="flex shrink-0 items-center justify-center gap-2 bg-amber-50 px-2 text-sm font-semibold text-amber-950">
    {message}
    <button type="button" className={action + ' text-violet-800 hover:bg-violet-100'}
      onClick={sound.blocked ? sound.resume : () => sound.setChecking(true)}>
      {sound.blocked ? 'Turn on sound' : 'Check sound'}
    </button>
  </div>;
}

function Signal({ icon: Icon, label, message, detected }) {
  return <section className="space-y-1">
    <h3 className="flex items-center gap-2 font-bold"><Icon size={18} aria-hidden="true" />{label}</h3>
    <p className={detected ? 'font-semibold text-emerald-800' : 'text-slate-700'}>{message}</p>
  </section>;
}

export default function SoundCheck({ call, peerName }) {
  const { sound, micOn } = call;
  const dialog = useRef(null);
  const [signal, setSignal] = useState({});
  const close = () => sound.setChecking(false);
  useLayoutEffect(() => {
    const node = dialog.current;
    node.showModal();
    return () => node.close();
  }, []);

  useEffect(() => {
    let timer, previous, cancelled = false;
    const lastSound = {};
    const sample = async () => {
      const now = await sound.levels().catch(() => ({}));
      if (cancelled) return;
      const next = {};
      for (const key of ['mic', 'incoming']) {
        if (now[key] > previous?.[key]) lastSound[key] = performance.now();
        next[key] = !Number.isFinite(now[key]) ? 'unknown' : performance.now() - lastSound[key] < 4000;
      }
      if (previous) setSignal(old => old.mic === next.mic && old.incoming === next.incoming ? old : next);
      previous = now;
      timer = setTimeout(sample, 600);
    };
    setSignal({});
    sample();
    return () => { cancelled = true; clearTimeout(timer); };
  }, [call.remoteStream, micOn, sound.micLost, sound.incomingLost]);

  return <dialog ref={dialog} aria-label="Sound check" onCancel={event => { event.preventDefault(); close(); }}
    onKeyDown={event => event.stopPropagation()}
    className="m-auto max-h-[90dvh] w-[min(25rem,94vw)] overflow-y-auto rounded-2xl bg-white px-5 pb-4 text-sm leading-relaxed text-slate-900 shadow-xl backdrop:bg-slate-900/40">
    <header className="sticky top-0 flex items-center justify-between bg-white py-2">
      <h2 className="text-lg font-bold">Sound check</h2>
      <button type="button" aria-label="Close sound check" className={action + ' hover:bg-slate-100'} onClick={close}><X size={20} /></button>
    </header>
    <div className="space-y-4" aria-live="polite">
      <Signal icon={Mic} label="Your microphone" detected={micOn && !sound.micLost && signal.mic === true}
        message={!micOn ? 'You’re muted.' : sound.micLost ? 'Check your microphone and allow microphone access for this site. Then leave video and join again.' :
          signal.mic === 'unknown' ? 'This browser can’t measure your mic. Check your headset mute switch and microphone settings.' :
          signal.mic ? 'Your microphone picked up sound.' : 'Say a few words. If nothing registers, check your headset mute switch and selected microphone.'} />
      {!micOn && <button type="button" className={action + ' bg-violet-100 text-violet-800'} onClick={call.toggleMic}>Unmute microphone</button>}
      <Signal icon={Volume2} label="Incoming sound" detected={!sound.blocked && !sound.incomingLost && signal.incoming === true}
        message={sound.blocked ? 'Your browser paused sound. If it won’t resume, check that this site can play sound.' : sound.incomingLost ? 'The audio connection was interrupted. Ask ' + peerName + ' to leave video and join again.' :
          signal.incoming === 'unknown' ? 'This browser can’t measure incoming sound. Check your speakers and ask ' + peerName + ' to check their mic.' :
          signal.incoming ? 'Sound reached this browser. If you can’t hear it, unmute the tab and check your speakers or headphones.' :
          'Ask ' + peerName + ' to speak. If no sound registers, ask them to unmute and check their microphone.'} />
      {sound.blocked && <button type="button" className={action + ' bg-violet-600 text-white'} onClick={sound.resume}>Turn on sound</button>}
    </div>
    <p className="mt-4 border-t border-slate-200 pt-3 text-xs text-slate-600">Leaving video keeps you in the lesson.</p>
  </dialog>;
}
