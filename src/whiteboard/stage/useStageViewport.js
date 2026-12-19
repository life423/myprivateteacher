import { useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { BOARD, STAGE, boardRect, clamp } from '../../../shared/whiteboard.js';
import { soundBoxes } from '../../../shared/tiles.js';
import { BELOW_STRIP, BoardFit, fillView, frame, soundBoxView, viewAt, viewBoxOf } from './viewport.js';
import { useTutorGuideView } from './useTutorGuideView.js';

export function useStageViewport({ me, wrapRef, live, onView, focus, strip, boxes, boxFrame = null, pieces, tiles, board, drawing }) {
  // The board's frame on screen: all of it fitted (view is null), or zoomed and panned by this
  // person alone. The board's own coordinates never change, so the other screen never notices.
  const [size, setSize] = useState({ width: 0, height: 0 });
  const { fill, bar: alphabetBar, align, sticky, tutorGuideFit } = useContext(BoardFit);
  const [baseView, setView] = useTutorGuideView(me === 'tutor' && Boolean(tutorGuideFit));
  const fillTop = alphabetBar && strip ? BELOW_STRIP - (BOARD.y - boardRect(strip).y) : 0; // the alphabet has its own bar, so start at the writing
  // Keep the original frame so a manual pan, zoom or Fit always takes priority.
  const firstPictureCentre = useRef(null);
  const initialFill = useRef(null);
  const filled = useRef(false);
  // Derive the practice view from this screen's current space, including
  // rotation and Focus mode. Removing the boxes restores the underlying view.
  const [autoFill, setAutoFill] = useState(true);
  const view = useMemo(() => fill && boxes && autoFill
    ? soundBoxView(size.width, size.height, fillTop, boxes, boxFrame)
    : baseView, [fill, boxes, boxFrame, autoFill, size.width, size.height, fillTop, baseView]);
  const layout = frame(size.width, size.height, view, align, fillTop);
  const viewBox = viewBoxOf(layout, size.width, size.height);
  const layoutRef = useRef(layout);
  layoutRef.current = layout;
  const sizeRef = useRef(size);
  sizeRef.current = size;

  // The part of the board this screen shows, for the other person's outline.
  const seen = layout.scale
    ? (() => {
        const x = clamp(-layout.left / layout.scale, 0, STAGE.width);
        const y = clamp(-layout.top / layout.scale, 0, STAGE.height);
        const right = clamp((size.width - layout.left) / layout.scale, 0, STAGE.width);
        const bottom = clamp((size.height - layout.top) / layout.scale, 0, STAGE.height);
        return { x: Math.round(x), y: Math.round(y), w: Math.round(right - x), h: Math.round(bottom - y) };
      })()
    : null;
  const seenKey = seen ? `${seen.x},${seen.y},${seen.w},${seen.h}` : '';
  const onViewRef = useRef(onView);
  onViewRef.current = onView;
  useEffect(() => {
    if (seen) onViewRef.current?.(seen);
  }, [seenKey]); // eslint-disable-line react-hooks/exhaustive-deps

  // The tutor asked this screen to show a part of the board: as big as fits, in the middle.
  useEffect(() => {
    if (!focus || !size.width) return;
    setAutoFill(false);
    const scale = Math.min(size.width / focus.w, size.height / focus.h);
    if (scale <= frame(size.width, size.height, null, 'center', fillTop).fit * 1.02) setView(null);
    else setView({ scale, cx: focus.x + focus.w / 2, cy: focus.y + focus.h / 2 });
  }, [focus?.n]); // eslint-disable-line react-hooks/exhaustive-deps

  // Upright screens initially show the left edge. Bring the first shared picture
  // into that default view once, without following drags or overriding a chosen view.
  useLayoutEffect(() => {
    const picture = pieces[0];
    if (me !== 'student' || !fill || !view || view !== initialFill.current || !seen || focus) return;
    if (firstPictureCentre.current !== null || pieces.length !== 1 || picture.content) return;
    if (boxes || tiles.length || board.strokes.length || drawing.current !== null) return;
    if (picture.x >= seen.x && picture.x + picture.w <= seen.x + seen.w) {
      firstPictureCentre.current = view.cx;
      return;
    }
    firstPictureCentre.current = picture.x + picture.w / 2;
    setView({ ...view, cx: firstPictureCentre.current });
  }, [pieces, me, fill, view, seen, focus, boxes, tiles, board, setView]);

  // The space the board has. Upright phones start with the board filling the height.
  useLayoutEffect(() => {
    const el = wrapRef.current;
    const update = () => {
      const width = el.clientWidth;
      const height = el.clientHeight;
      setSize({ width, height });
      const initial = fill && !filled.current && width && height / width > (STAGE.height / STAGE.width) * 1.15;
      if (autoFill && (initial || (filled.current && sticky && width && height))) {
        filled.current = true;
        initialFill.current = fillView(width, height, fillTop, firstPictureCentre.current);
        setView(initialFill.current);
      }
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, [fill, fillTop, sticky, autoFill, setView]);

  // Zooming and panning. Everything is in the board box's own pixels.
  const local = (clientX, clientY) => {
    const box = wrapRef.current.getBoundingClientRect();
    return { x: clientX - box.left, y: clientY - box.top };
  };
  const boardPoint = (p) => {
    const f = layoutRef.current;
    return { x: (p.x - f.left) / f.scale, y: (p.y - f.top) / f.scale };
  };
  // Shows board point (x, y) at box point (px, py) at a scale; all the way out means 'fit'.
  const zoomTo = (scale, x, y, px, py) => {
    const f = layoutRef.current;
    // A tap on empty paper also ends a pan gesture. Keep the automatic view
    // until the student actually moves or zooms the board.
    if (scale === f.scale && Math.hypot(f.left + x * scale - px, f.top + y * scale - py) < 1) return;
    setAutoFill(false);
    if (scale <= f.fit * 1.02) return setView(null);
    const { width, height } = sizeRef.current;
    const next = viewAt(width, height, Math.min(scale, f.max), x, y, px, py);
    if (live.current.boxes) next.centerPaper = true;
    setView(next);
  };

  // Trackpad pinch (or Ctrl + scroll) zooms; scrolling pans once zoomed in.
  useEffect(() => {
    const el = wrapRef.current;
    const onWheel = (event) => {
      if (event.target.closest?.('[data-object-size-control]')) return;
      const f = layoutRef.current;
      if (!f.scale) return;
      const p = local(event.clientX, event.clientY);
      if (event.ctrlKey || event.metaKey) {
        event.preventDefault();
        const at = boardPoint(p);
        zoomTo(f.scale * Math.exp(-event.deltaY * 0.01), at.x, at.y, p.x, p.y);
      } else if (f.scale > f.fit * 1.02) {
        event.preventDefault();
        const { width, height } = sizeRef.current;
        const middle = boardPoint({ x: width / 2, y: height / 2 });
        zoomTo(f.scale, middle.x + event.deltaX / f.scale, middle.y + event.deltaY / f.scale, width / 2, height / 2);
      }
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const showSoundBoxes = () => {
    const list = soundBoxes(boxes, boxFrame);
    if (!list.length || !size.width || !size.height) return;
    if (fill) {
      setAutoFill(true);
      return;
    }
    const width = list.at(-1).x + list.at(-1).width - list[0].x;
    const scale = Math.min(size.width / (width + 80), size.height / (list[0].height + 100));
    zoomTo(scale, (list[0].x + list.at(-1).x + list.at(-1).width) / 2, list[0].y + list[0].height / 2, size.width / 2, size.height / 2);
  };

  const showRect = (rect) => {
    const { width, height } = sizeRef.current;
    if (!width || !height || !rect || ![rect.x, rect.y, rect.w, rect.h].every(Number.isFinite) || rect.w <= 0 || rect.h <= 0) return false;
    zoomTo(Math.min(width / rect.w, height / rect.h), rect.x + rect.w / 2, rect.y + rect.h / 2, width / 2, height / 2);
    return true;
  };

  const zoomAroundCentre = (scale) => {
    const point = boardPoint({ x: size.width / 2, y: size.height / 2 });
    zoomTo(scale, point.x, point.y, size.width / 2, size.height / 2);
  };

  return {
    size, sizeRef, layout, layoutRef, view, viewBox, fillTop, seen, setView, setAutoFill,
    local, boardPoint, zoomTo, zoomAroundCentre, showRect, showSoundBoxes,
  };
}
