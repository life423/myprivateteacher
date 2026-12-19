import { useEffect, useRef, useState } from 'react';

// A one-time cue to draw the eye: true once, the first time the element is well on screen in a
// visit, then never again (remembered per tab under `key`). The CSS that reacts to it is inside a
// no-preference reduced-motion query, so people who turn motion off never see it.
export default function useAttentionOnce(key) {
  const ref = useRef(null);
  const [on, setOn] = useState(false);
  useEffect(() => {
    const element = ref.current;
    if (!element || !('IntersectionObserver' in window)) return undefined;
    try { if (sessionStorage.getItem(key)) return undefined; } catch { /* private mode: cue anyway */ }
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      observer.disconnect();
      try { sessionStorage.setItem(key, '1'); } catch { /* ignore */ }
      setOn(true);
    }, { threshold: 0.9 });
    observer.observe(element);
    return () => observer.disconnect();
  }, [key]);
  return [ref, on];
}
