import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Download, Link2, Minus, Plus, Share2, X } from 'lucide-react';
import { REVIEWER, resourceHref } from '../../shared/freeResources.js';
import { PAGE_RATIO, pageSrc, pageSrcSet } from '../../shared/resourcePages.js';
import { countEvent } from '../siteStats.js';
import './ResourceReader.css';

// The preview reader on /resources: a free PDF opened full screen, page by page, before anyone
// downloads it. The pages are pictures drawn from the PDF (scripts/make-resource-pages.mjs), so
// no PDF library is downloaded and the first page shows at once (the card's own picture holds its
// place while the sharp one arrives). Loaded only when a preview is opened (ResourcesPage.jsx).
// - Swipe, the arrows, the page pictures on the left, or the arrow keys turn pages.
// - Zoom with + and −, a double tap or click, a pinch, or Ctrl + scroll (a trackpad pinch).
// - Esc, the X or Back closes it, and focus goes back to what opened it.
const ZOOMS = [1, 1.5, 2, 3];
const MAX_ZOOM = 4;
const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const iconButton = 'inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-white/90 transition-colors hover:bg-white/10 hover:text-white disabled:pointer-events-none disabled:opacity-35 focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-violet-400';
const downloadButton = 'inline-flex min-h-11 items-center justify-center gap-2 whitespace-nowrap rounded-[14px] bg-action px-5 font-semibold text-white shadow-[0_10px_24px_-8px_rgba(124,58,237,0.8)] transition-colors hover:bg-action-hover focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-violet-300';

export default function ResourceReader({ resource, onClose, returnFocus }) {
  const dialog = useRef(null);
  const track = useRef(null);
    const scrollers = useRef([]);
  const anchor = useRef(null); // where to keep still while zooming: { x, y, from }
  const pinch = useRef(null);
  const lastTap = useRef(0);
  const [page, setPage] = useState(0);
  const [zoom, setZoom] = useState(1);
  const [fit, setFit] = useState(0); // a page's width at "Fit", in css px
  const [copied, setCopied] = useState(false);
  const titleId = useId();
  const pages = Array.from({ length: resource.pages }, (_, i) => i + 1);
  const pdf = resourceHref(resource);
  const canShare = typeof navigator !== 'undefined' && !!navigator.share && window.matchMedia('(pointer: coarse)').matches;

  // Open as a modal (focus stays inside, the page behind can't be reached), count the preview,
  // and stop the page behind from scrolling. Closing puts focus back on the picture or button.
  useEffect(() => {
    const element = dialog.current;
    const html = document.documentElement;
    const before = html.style.overflow;
    html.style.overflow = 'hidden';
    if (!element.open) element.showModal();
    element.focus({ preventScroll: true }); // the reader itself: keys work at once, no ring on a button
    countEvent(`preview:${resource.id}`);
    return () => {
      if (element.open) element.close();
      html.style.overflow = before;
      if (returnFocus?.isConnected) returnFocus.focus({ preventScroll: true });
    };
  }, [resource.id, returnFocus]);

  // The "Fit" size: the whole page in view, with room around it.
  useLayoutEffect(() => {
    const stage = track.current;
    const measure = () => {
      const pad = stage.clientWidth < 640 ? 16 : 32;
      setFit(Math.max(120, Math.floor(Math.min(stage.clientWidth - pad * 2, (stage.clientHeight - pad * 2) / PAGE_RATIO))));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(stage);
    return () => observer.disconnect();
  }, []);

  // Keep the spot under the fingers (or the middle) still while the zoom changes.
  useLayoutEffect(() => {
    const scroller = scrollers.current[page];
    const a = anchor.current;
    anchor.current = null;
    if (!scroller || !a) return;
    const ratio = zoom / a.from;
    scroller.scrollLeft = (scroller.scrollLeft + a.x) * ratio - a.x;
    scroller.scrollTop = (scroller.scrollTop + a.y) * ratio - a.y;
  }, [zoom, page]);

  const zoomTo = useCallback((next, point) => {
    setZoom((current) => {
      const value = Math.min(MAX_ZOOM, Math.max(1, next));
      if (value === current) return current;
      const scroller = scrollers.current[page];
      if (scroller) {
        anchor.current = point
          ? { x: point.x, y: point.y, from: current }
          : { x: scroller.clientWidth / 2, y: scroller.clientHeight / 2, from: current };
      }
      return value;
    });
  }, [page]);
  const zoomStep = (direction) => {
    const next = direction > 0 ? ZOOMS.find((z) => z > zoom + 0.01) : [...ZOOMS].reverse().find((z) => z < zoom - 0.01);
    zoomTo(next ?? (direction > 0 ? MAX_ZOOM : 1));
  };

  const goTo = useCallback((n) => {
    const target = Math.max(0, Math.min(resource.pages - 1, n));
    const stage = track.current;
    setZoom(1);
    setPage(target);
    stage.scrollTo({ left: target * stage.clientWidth, behavior: reducedMotion() ? 'auto' : 'smooth' });
  }, [resource.pages]);

  // A swipe (or a trackpad) moves the pages: the one mostly in view is the current one.
  const onTrackScroll = () => {
    const stage = track.current;
    const n = Math.round(stage.scrollLeft / Math.max(1, stage.clientWidth));
    if (n !== page && zoom === 1) setPage(n);
  };
  // After a resize, stay on the same page.
  useLayoutEffect(() => {
    const stage = track.current;
    if (stage && zoom === 1) stage.scrollLeft = page * stage.clientWidth;
  }, [fit]); // eslint-disable-line react-hooks/exhaustive-deps

  const onKeyDown = (event) => {
    if (event.altKey || event.metaKey) return;
    const key = event.key;
    if (event.ctrlKey && !['+', '=', '-', '0'].includes(key)) return;
    if (key === 'ArrowRight' || key === 'PageDown') { event.preventDefault(); goTo(page + 1); }
    else if (key === 'ArrowLeft' || key === 'PageUp') { event.preventDefault(); goTo(page - 1); }
    else if (key === 'Home') { event.preventDefault(); goTo(0); }
    else if (key === 'End') { event.preventDefault(); goTo(resource.pages - 1); }
    else if (key === '+' || key === '=') { event.preventDefault(); zoomStep(1); }
    else if (key === '-' || key === '_') { event.preventDefault(); zoomStep(-1); }
    else if (key === '0') { event.preventDefault(); zoomTo(1); }
    else if (key === 'Tab') {
      // Keep Tab inside the reader (the native modal can let it reach the browser's own buttons).
      const controls = [...dialog.current.querySelectorAll('button:not(:disabled), a[href]')].filter((c) => c.getClientRects().length);
      const first = controls[0], last = controls.at(-1);
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
    }
  };

  const pointIn = (scroller, clientX, clientY) => {
    const box = scroller.getBoundingClientRect();
    return { x: clientX - box.left, y: clientY - box.top };
  };
  // Double click or double tap: zoom in to 2x on that spot, or back to Fit.
  const toggleZoomAt = (scroller, clientX, clientY) => zoomTo(zoom > 1 ? 1 : 2, pointIn(scroller, clientX, clientY));

  // Pinch to zoom, handled here so the browser doesn't zoom the whole page instead.
  useEffect(() => {
    const stage = track.current;
    const distance = (t) => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);
    const start = (e) => {
      if (e.touches.length === 2) {
        pinch.current = { d: distance(e.touches), zoom: zoomRef.current };
        e.preventDefault();
      } else if (e.touches.length === 1) {
        const now = Date.now();
        const scroller = e.target instanceof Element && e.target.closest('[data-page-scroller]');
        if (scroller && now - lastTap.current < 300) {
          e.preventDefault();
          toggleRef.current(scroller, e.touches[0].clientX, e.touches[0].clientY);
          lastTap.current = 0;
        } else lastTap.current = now;
      }
    };
    const move = (e) => {
      if (!pinch.current || e.touches.length !== 2) return;
      e.preventDefault();
      const scroller = scrollers.current[pageRef.current];
      const mid = { x: (e.touches[0].clientX + e.touches[1].clientX) / 2, y: (e.touches[0].clientY + e.touches[1].clientY) / 2 };
      zoomToRef.current(pinch.current.zoom * (distance(e.touches) / pinch.current.d), scroller ? pointIn(scroller, mid.x, mid.y) : undefined);
    };
    const end = (e) => {
      if (e.touches.length < 2) pinch.current = null;
    };
    // Ctrl + scroll is how a trackpad pinch arrives on a computer.
    const wheel = (e) => {
      if (!e.ctrlKey) return;
      e.preventDefault();
      const scroller = scrollers.current[pageRef.current];
      zoomToRef.current(zoomRef.current * Math.exp(-e.deltaY / 200), scroller ? pointIn(scroller, e.clientX, e.clientY) : undefined);
    };
    stage.addEventListener('touchstart', start, { passive: false });
    stage.addEventListener('touchmove', move, { passive: false });
    stage.addEventListener('touchend', end);
    stage.addEventListener('touchcancel', end);
    stage.addEventListener('wheel', wheel, { passive: false });
    return () => {
      stage.removeEventListener('touchstart', start);
      stage.removeEventListener('touchmove', move);
      stage.removeEventListener('touchend', end);
      stage.removeEventListener('touchcancel', end);
      stage.removeEventListener('wheel', wheel);
    };
  }, []);
  // The touch handlers above are set once; these keep them reading the current values.
  const zoomRef = useRef(zoom); zoomRef.current = zoom;
  const pageRef = useRef(page); pageRef.current = page;
  const zoomToRef = useRef(zoomTo); zoomToRef.current = zoomTo;
  const toggleRef = useRef(toggleZoomAt); toggleRef.current = toggleZoomAt;

  const share = async () => {
    const url = window.location.href;
    if (canShare) {
      try { await navigator.share({ title: resource.title, url }); } catch { /* closed the share sheet */ }
      return;
    }
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch { /* clipboard blocked: nothing to do */ }
  };

  const zoomLabel = zoom === 1 ? 'Fit' : `${Math.round(zoom * 100)}%`;
  const width = Math.round(fit * zoom);
  const ShareIcon = canShare ? Share2 : Link2;

  return (
    <dialog
      ref={dialog}
      tabIndex={-1}
      aria-labelledby={titleId}
      aria-describedby={`${titleId}-page`}
      onCancel={(event) => { event.preventDefault(); onClose(); }}
      onClose={() => onClose()} // the browser closed it itself (a second quick Esc)
      onKeyDown={onKeyDown}
      className='reader-in outline-none fixed inset-0 m-0 flex h-[100dvh] max-h-none w-screen max-w-none flex-col overflow-hidden bg-[#0c1120] p-0 text-white backdrop:bg-[#0c1120]/80'
    >
      <header className='flex shrink-0 items-center gap-1 border-b border-white/10 px-2 py-2 sm:gap-3 sm:px-4'>
        <button type='button' onClick={onClose} aria-label='Close preview' className={`${iconButton} md:order-last`}>
          <X className='h-6 w-6' aria-hidden='true' />
        </button>
        <div className='min-w-0 flex-1 px-1'>
          <h2 id={titleId} className='truncate font-head text-base font-semibold sm:text-lg'>{resource.title}</h2>
          <p id={`${titleId}-page`} aria-live='polite' className='truncate text-sm text-slate-300'>
            Page {page + 1} of {resource.pages}
            <span className='hidden lg:inline'>{resource.reviewed ? ` · Reviewed by ${REVIEWER}` : ''}</span>
          </p>
        </div>
        <div className='hidden items-center rounded-[14px] bg-white/[0.08] px-1 sm:flex' role='group' aria-label='Zoom'>
          <button type='button' onClick={() => zoomStep(-1)} disabled={zoom <= 1} aria-label='Zoom out' className={iconButton}><Minus className='h-5 w-5' aria-hidden='true' /></button>
          <button type='button' onClick={() => zoomTo(1)} disabled={zoom === 1} className='min-w-[3.5rem] rounded-lg px-1 text-center text-sm tabular-nums text-white disabled:opacity-100 focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-violet-400' aria-label={zoom === 1 ? 'Zoom: fit page' : `Zoom ${zoomLabel}, back to fit page`}>{zoomLabel}</button>
          <button type='button' onClick={() => zoomStep(1)} disabled={zoom >= MAX_ZOOM} aria-label='Zoom in' className={iconButton}><Plus className='h-5 w-5' aria-hidden='true' /></button>
        </div>
        <div className='relative'>
          <button type='button' onClick={share} aria-label={canShare ? 'Share this preview' : 'Copy a link to this preview'} className={`${iconButton} sm:bg-white/[0.08]`}>
            <ShareIcon className='h-5 w-5' aria-hidden='true' />
          </button>
          <span role='status' className={`pointer-events-none absolute right-0 top-full z-10 mt-2 whitespace-nowrap rounded-lg bg-white px-3 py-1.5 text-sm font-semibold text-ink shadow-lg transition-opacity motion-reduce:transition-none ${copied ? 'opacity-100' : 'opacity-0'}`}>
            {copied ? 'Link copied' : ''}
          </span>
        </div>
        <a href={pdf} download className={`${downloadButton} hidden md:inline-flex`}>
          <Download className='h-5 w-5 shrink-0' aria-hidden='true' /> Download PDF
        </a>
      </header>

      <div className='flex min-h-0 flex-1'>
        {resource.pages > 1 && (
          <nav aria-label='Pages' className='hidden w-36 shrink-0 flex-col items-center gap-5 overflow-y-auto border-r border-white/10 py-5 lg:flex'>
            {pages.map((n, i) => (
              <button key={n} type='button' onClick={() => goTo(i)} aria-label={`Page ${n}`} aria-current={i === page ? 'page' : undefined} className='group flex flex-col items-center gap-2 rounded-lg p-1 focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-violet-400'>
                <img src={pageSrc(resource.id, n, 800)} alt='' width={96} height={Math.round(96 * PAGE_RATIO)} decoding='async' className={`w-24 rounded-sm bg-white transition-[opacity,outline-color] ${i === page ? 'outline outline-[3px] outline-offset-[3px] outline-violet-400' : 'opacity-55 group-hover:opacity-90'}`} />
                <span className={`text-sm tabular-nums ${i === page ? 'text-white' : 'text-slate-400'}`}>{n}</span>
              </button>
            ))}
          </nav>
        )}

        <div className='relative min-w-0 flex-1'>
          <div
            ref={track}
            onScroll={onTrackScroll}
            className={`reader-track flex h-full w-full snap-x snap-mandatory overscroll-contain ${zoom > 1 ? 'overflow-x-hidden' : 'overflow-x-auto'}`}
          >
            {pages.map((n, i) => (
              <div
                key={n}
                ref={(el) => { scrollers.current[i] = el; }}
                data-page-scroller=''
                onDoubleClick={(e) => toggleZoomAt(e.currentTarget, e.clientX, e.clientY)}
                aria-hidden={i !== page ? 'true' : undefined}
                className={`reader-page h-full w-full shrink-0 snap-center snap-always ${i === page && zoom > 1 ? 'overflow-auto cursor-zoom-out' : 'overflow-hidden cursor-zoom-in'}`}
              >
                <div className='flex min-h-full min-w-full p-4 sm:p-8' style={{ width: 'max-content' }}>
                  <img
                    src={pageSrc(resource.id, n, 800)}
                    srcSet={pageSrcSet(resource.id, n)}
                    sizes={`${i === page ? width : fit}px`}
                    width={i === page ? width : fit}
                    height={Math.round((i === page ? width : fit) * PAGE_RATIO)}
                    alt={`Page ${n} of ${resource.pages} of the ${resource.title}`}
                    decoding='async'
                    fetchPriority={n === 1 ? 'high' : undefined}
                    draggable='false'
                    className='m-auto block max-w-none select-none rounded-[3px] bg-white bg-[length:100%_100%] shadow-[0_30px_60px_-24px_rgba(0,0,0,0.7)]'
                    style={n === 1 ? { backgroundImage: `url(/resources/${resource.id}-560.webp)` } : undefined}
                  />
                </div>
              </div>
            ))}
          </div>

          <p aria-hidden='true' className='pointer-events-none absolute inset-x-0 bottom-2 hidden text-center text-xs text-slate-400 [@media(pointer:fine)]:lg:block'>
            <kbd className='reader-kbd'>←</kbd> <kbd className='reader-kbd'>→</kbd> turn pages · <kbd className='reader-kbd'>+</kbd> <kbd className='reader-kbd'>−</kbd> zoom · <kbd className='reader-kbd'>Esc</kbd> close
          </p>
          {resource.pages > 1 && (
            <>
              <button type='button' onClick={() => goTo(page - 1)} disabled={page === 0} aria-label='Previous page' className='reader-arrow absolute left-3 top-1/2 hidden h-12 w-12 -translate-y-1/2 items-center justify-center rounded-full bg-white/[0.12] text-white backdrop-blur transition-[opacity,background-color] hover:bg-white/20 disabled:opacity-0 focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-violet-400 md:flex'>
                <ChevronLeft className='h-7 w-7' aria-hidden='true' />
              </button>
              <button type='button' onClick={() => goTo(page + 1)} disabled={page === resource.pages - 1} aria-label='Next page' className='reader-arrow absolute right-3 top-1/2 hidden h-12 w-12 -translate-y-1/2 items-center justify-center rounded-full bg-white/[0.12] text-white backdrop-blur transition-[opacity,background-color] hover:bg-white/20 disabled:opacity-0 focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-violet-400 md:flex'>
                <ChevronRight className='h-7 w-7' aria-hidden='true' />
              </button>
            </>
          )}
        </div>
      </div>

      {/* Phones and iPads: the dots, and Download within reach of a thumb. */}
      <footer className='shrink-0 border-t border-white/10 px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3 md:hidden'>
        {resource.pages > 1 && (
          <div className='mb-3 flex justify-center gap-1'>
            {pages.map((n, i) => (
              <button key={n} type='button' onClick={() => goTo(i)} aria-label={`Page ${n}`} aria-current={i === page ? 'page' : undefined} className='flex h-6 items-center px-1'>
                <span className={`block h-2 rounded-full transition-[width,background-color] motion-reduce:transition-none ${i === page ? 'w-6 bg-white' : 'w-2 bg-slate-500'}`} />
              </button>
            ))}
          </div>
        )}
        <a href={pdf} download className={`${downloadButton} min-h-[52px] w-full text-base`}>
          <Download className='h-5 w-5 shrink-0' aria-hidden='true' /> Download PDF
        </a>
        <p className='mt-2 text-center text-sm text-slate-400'>Free · {resource.pages} pages · pinch to zoom</p>
      </footer>
      <p className='sr-only'>Use the left and right arrow keys to turn pages, plus and minus to zoom, and Escape to close.</p>
    </dialog>
  );
}
