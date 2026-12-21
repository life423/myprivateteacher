import { useCallback, useEffect, useRef, useState } from 'react';

// Plays the recorded sound and word clips (public/ladder-cues/<id>.flac) on the home page.
// Nothing loads or plays until the visitor taps, so the page stays silent and light at first.
// `speaking` is true while a clip plays, for the video tile's speaking ring.
const MUTE_KEY = 'mpt-home-muted';
const MUTE_EVENT = 'mpt-home-mute';

export function useCueAudio() {
  const context = useRef(null);
  const buffers = useRef(new Map());
  const chain = useRef(Promise.resolve());
  const [speaking, setSpeaking] = useState(false);
  const [muted, setMuted] = useState(false);
  const mutedRef = useRef(false);

  // One mute for every sound demo on the page: a toggle in one tells the others.
  useEffect(() => {
    const apply = (value) => { mutedRef.current = value; setMuted(value); };
    try { if (localStorage.getItem(MUTE_KEY) === '1') apply(true); } catch { /* private mode */ }
    const onMute = (event) => apply(event.detail);
    window.addEventListener(MUTE_EVENT, onMute);
    return () => { window.removeEventListener(MUTE_EVENT, onMute); context.current?.close(); };
  }, []);

  const toggleMute = useCallback(() => {
    const next = !mutedRef.current;
    try { localStorage.setItem(MUTE_KEY, next ? '1' : '0'); } catch { /* private mode */ }
    window.dispatchEvent(new CustomEvent(MUTE_EVENT, { detail: next }));
  }, []);

  const load = (ctx, id) => {
    if (!buffers.current.has(id)) {
      buffers.current.set(id, fetch(`/ladder-cues/${id}.flac`)
        .then((response) => { if (!response.ok) throw new Error('Sound unavailable'); return response.arrayBuffer(); })
        .then((data) => ctx.decodeAudioData(data))
        .catch((error) => { buffers.current.delete(id); throw error; }));
    }
    return buffers.current.get(id);
  };

  // Queue clips one after another; a failed clip is skipped, never blocking the page.
  const play = useCallback((...ids) => {
    if (mutedRef.current || typeof window === 'undefined' || !window.AudioContext) return;
    const ctx = context.current ??= new AudioContext();
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    for (const id of ids) {
      chain.current = chain.current.then(async () => {
        try {
          const buffer = await load(ctx, id);
          const source = ctx.createBufferSource();
          source.buffer = buffer;
          source.connect(ctx.destination);
          setSpeaking(true);
          await new Promise((resolve) => { source.onended = resolve; source.start(); });
        } catch { /* no sound: the visual feedback still shows */ }
        setSpeaking(false);
      });
    }
  }, []);

  return { play, speaking, muted, toggleMute };
}
