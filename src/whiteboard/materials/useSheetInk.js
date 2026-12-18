import { useCallback, useRef, useState } from 'react';

// Writing on worksheet pages (server/realtime/sheetInk.js). Ink belongs to a page: pic id →
// strokes, each { id, c, by, pts: [x, y, ...] } in fractions of the page's width.
const SEND_EVERY_MS = 50;

export function useSheetInk(send) {
  const [ink, setInk] = useState(() => new Map());
  const timers = useRef(new Map());
  const update = (pic, change) => setInk(current => {
    const next = new Map(current);
    const strokes = new Map(current.get(pic) || []);
    change(strokes);
    if (strokes.size) next.set(pic, strokes); else next.delete(pic);
    return next;
  });

  const handle = useCallback((msg) => {
    if (msg.t === 'ink' && msg.stroke?.id) { update(msg.pic, s => s.set(msg.stroke.id, msg.stroke)); return true; }
    if (msg.t === 'ink:del') { update(msg.pic, s => s.delete(msg.id)); return true; }
    if (msg.t === 'ink:clear') { update(msg.pic, s => s.clear()); return true; }
    if (msg.t === 'ink:all') {
      setInk(new Map(Object.entries(msg.ink || {}).map(([pic, strokes]) => [pic, new Map(strokes.map(s => [s.id, s]))])));
      return true;
    }
    if (msg.t === 'pic:remove') { update(msg.id, s => s.clear()); return false; }
    return false;
  }, []);

  // A stroke in progress goes out at most every 50ms, and once more when the pen lifts.
  const draw = useCallback((pic, stroke, done = false) => {
    update(pic, s => s.set(stroke.id, stroke));
    const key = `${pic}:${stroke.id}`;
    const pending = timers.current.get(key);
    const flush = () => { timers.current.delete(key); send({ t: 'ink', pic, stroke: { id: stroke.id, c: stroke.c, pts: stroke.pts } }); };
    if (done) { clearTimeout(pending?.timer); flush(); return; }
    if (pending) { pending.flush = flush; return; }
    const entry = { flush };
    entry.timer = setTimeout(() => entry.flush(), SEND_EVERY_MS);
    timers.current.set(key, entry);
  }, [send]);
  const erase = useCallback((pic, id) => { update(pic, s => s.delete(id)); send({ t: 'ink:del', pic, id }); }, [send]);
  const clear = useCallback((pic) => { update(pic, s => s.clear()); send({ t: 'ink:clear', pic }); }, [send]);

  return { ink, handle, draw, erase, clear };
}
