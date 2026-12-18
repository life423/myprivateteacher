import { useCallback, useLayoutEffect, useRef, useState } from 'react';

// The room owns the voice. Changing layouts must not cut off or repeat a cue.
// Decode the full clip and give the device a lead-in for the first consonant.
// A clip that never loads or never reports its end (an iPad switching the
// call's audio route, a page sent to the background) must not block replays.
export const LOAD_LIMIT_MS = 8000;
export const END_GRACE_S = 0.5;

function within(promise, ms, message) {
  let timer;
  const limit = new Promise((_, reject) => { timer = setTimeout(() => reject(new Error(message)), ms); });
  return Promise.race([promise, limit]).finally(() => clearTimeout(timer));
}

export function useWordAudio(cue, prompt, round) {
  const context = useRef(null);
  const player = useRef(null);
  const [status, setStatus] = useState('idle');
  const enabled = Boolean(cue);

  useLayoutEffect(() => () => {
    context.current?.close();
    context.current = null;
  }, [enabled]);

  useLayoutEffect(() => {
    setStatus('idle');
    if (!cue) return;
    const controller = new AbortController();
    const { signal } = controller;
    const cache = new Map();
    const queue = [];
    let active = null;
    let busy = false;

    const load = (ctx, id) => within((async () => {
      const response = await fetch(`/ladder-cues/${id}.flac`, { signal });
      if (!response.ok) throw new Error('Word audio unavailable');
      return ctx.decodeAudioData(await response.arrayBuffer());
    })(), LOAD_LIMIT_MS, 'Word audio took too long');
    async function run(manual) {
      if (busy || signal.aborted) return;
      busy = true;
      try {
        const ctx = context.current ??= new AudioContext();
        if (ctx.state !== 'running') {
          if (!manual && !navigator.userActivation?.hasBeenActive) {
            queue.length = 0;
            setStatus('blocked');
            return;
          }
          // Some mobile browsers leave resume pending instead of rejecting it.
          // A subsequent tap can always retry from a fresh user gesture.
          let timer;
          try {
            await Promise.race([ctx.resume(), new Promise((_, reject) => {
              timer = setTimeout(() => reject(new DOMException('Tap to play', 'NotAllowedError')), 1000);
            })]);
          } finally { clearTimeout(timer); }
        }
        while (queue.length && !signal.aborted) {
          const id = queue[0];
          if (!cache.has(id)) cache.set(id, load(ctx, id));
          const buffer = await cache.get(id);
          if (signal.aborted) return;
          const source = ctx.createBufferSource();
          const volume = ctx.createGain();
          source.buffer = buffer;
          source.connect(volume).connect(ctx.destination);
          const delay = id === cue ? 0.09 : 0.025;
          let timer;
          const ended = new Promise(resolve => {
            source.onended = resolve;
            timer = setTimeout(resolve, (delay + buffer.duration + END_GRACE_S) * 1000);
          });
          active = { source, volume };
          source.start(ctx.currentTime + delay);
          setStatus('playing');
          await ended;
          clearTimeout(timer);
          source.onended = null;
          // The cleanup below fades out an interrupted clip itself.
          if (!signal.aborted) try { source.stop(); } catch { /* Already finished. */ }
          source.disconnect();
          volume.disconnect();
          active = null;
          queue.shift();
        }
        if (!signal.aborted) setStatus('idle');
      } catch (error) {
        cache.delete(queue[0]);
        queue.length = 0;
        if (!signal.aborted) setStatus(error.name === 'NotAllowedError' ? 'blocked' : 'failed');
      } finally {
        busy = false;
      }
    }
    player.current = (ids, manual, feedback) => {
      // A completed check supersedes queued taps. Let the current sound finish.
      if (feedback) queue.splice(1);
      // Preserve distinct tile taps, including two copies of the same sound.
      // Repeated presses of the word speaker should play just once.
      if (ids.length === 1 && ids[0] === cue && queue.includes(cue)) return;
      queue.push(...ids.filter(id => /^[0-9a-f]{16}$/.test(id)));
      if (queue.length) run(manual);
    };
    return () => {
      player.current = null;
      controller.abort();
      if (active) {
        const { volume, source } = active;
        const now = source.context.currentTime;
        volume.gain.setValueAtTime(1, now);
        volume.gain.linearRampToValueAtTime(0, now + 0.012);
        source.stop(now + 0.012);
      }
    };
  }, [cue, round]);

  useLayoutEffect(() => {
    if (prompt && prompt.cue === cue) player.current?.([cue], false);
  }, [cue, prompt]);

  const announce = useCallback((...clips) => player.current?.(clips, false), []);
  const feedback = useCallback((...clips) => player.current?.(clips, false, true), []);
  const hearClip = id => player.current?.([id], true);
  return { status, play: () => hearClip(cue), hearClip, announce, feedback };
}
