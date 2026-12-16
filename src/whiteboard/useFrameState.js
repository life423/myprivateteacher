import { useCallback, useEffect, useRef, useState } from 'react';

// State that updates at most once per animation frame, for pointer-driven things.
export function useFrameState(initial) {
  const [value, setValue] = useState(initial);
  const next = useRef(initial);
  const frame = useRef(0);
  const pending = useRef(false);
  const mounted = useRef(false);
  const schedule = useCallback(() => {
    if (!mounted.current || frame.current || !pending.current) return;
    frame.current = requestAnimationFrame(() => {
      frame.current = 0;
      if (!mounted.current || !pending.current) return;
      pending.current = false;
      setValue(next.current);
    });
  }, []);
  useEffect(() => {
    mounted.current = true;
    // StrictMode and Fast Refresh replay effects while retaining refs. A canceled
    // frame must not block future updates, and its latest value still needs paint.
    schedule();
    return () => {
      mounted.current = false;
      cancelAnimationFrame(frame.current);
      frame.current = 0;
    };
  }, [schedule]);
  const set = useCallback((v) => {
    next.current = v;
    pending.current = true;
    schedule();
  }, [schedule]);
  return [value, set];
}
