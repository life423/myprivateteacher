import { useCallback, useEffect, useRef, useState } from 'react';

// Plays the recorded sound and word clips (public/ladder-cues/<id>.flac) on the home page.
// Nothing loads or plays until the visitor taps, so the page stays silent and light at first.
// `speaking` is true while a clip plays, for the video tile's speaking ring.
export function useCueAudio() {
  const context = useRef(null);
  const buffers = useRef(new Map());
  const chain = useRef(Promise.resolve());
  const [speaking, setSpeaking] = useState(false);
  const [muted, setMuted] = useState(false);
  const mutedRef = useRef(false);

  useEffect(() => {
    try { if (localStorage.getItem('mpt-home-muted') === '1') { mutedRef.current = true; setMuted(true); } } catch { /* private mode */ }
    return () => { context.current?.close(); };
  }, []);

  const toggleMute = useCallback(() => {
    mutedRef.current = !mutedRef.current;
    setMuted(mutedRef.current);
    try { localStorage.setItem('mpt-home-muted', mutedRef.current ? '1' : '0'); } catch { /* private mode */ }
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
