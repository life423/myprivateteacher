import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, ChevronLeft, ChevronRight, Download, Eye, Link2, Minus, Plus, Share2 } from 'lucide-react';
import { REVIEWER, resourceHref } from '../../shared/freeResources.js';
import { PAGE_RATIO, pageSrc, pageSrcSet } from '../../shared/resourcePages.js';
import { countEvent } from '../siteStats.js';
import { StartButton } from './SitePage.jsx';
import { buttonClass, focusRing } from '../landing/ui.js';
import './ResourceReader.css';

// The preview reader on /resources: a free PDF read page by page inside the site (the site's
// header stays on top, on the site's own paper), before anyone downloads it. The pages are
// pictures drawn from the PDF (scripts/make-resource-pages.mjs), so no PDF library is downloaded
// and the first page shows at once (the card's own picture holds its place while the sharp one
// arrives). After the last page: download it, the next resources, and Start teaching.
// Loaded only when a preview is opened (ResourcesPage.jsx).
// - Swipe, the arrows, the page pictures on the left, or the arrow keys turn pages.
// - Zoom with + and − (keys, and buttons on wide screens), a double tap or click, a pinch, or
//   Ctrl + scroll (a trackpad pinch). Phones and iPads get the room for the title instead.
// - "Back to resources", Esc or Back returns to the list, where the visitor was.
const ZOOMS = [1, 1.5, 2, 3];
const MAX_ZOOM = 4;
const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const iconButton = `inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-ink transition-colors hover:bg-slate-100 disabled:pointer-events-none disabled:opacity-35 ${focusRing}`;
const roundArrow = `absolute top-1/2 hidden h-12 w-12 -translate-y-1/2 items-center justify-center rounded-full border border-paper-edge bg-white text-ink shadow-[0_8px_20px_-8px_rgba(15,23,42,0.35)] transition-[opacity,transform] hover:scale-105 disabled:opacity-0 motion-reduce:hover:scale-100 md:flex ${focusRing}`;

export default function ResourceReader({ resource, next = [], onClose, onOpen }) {
  const track = useRef(null);
  const heading = useRef(null);
  const scrollers = useRef([]);
  const anchor = useRef(null); // where to keep still while zooming: { x, y, from }
  const pinch = useRef(null);
  const lastTap = useRef(0);
  const [page, setPage] = useState(0); // 0..pages-1 are the pages; pages is the "what next" slide
  const [zoom, setZoom] = useState(1);
  const [fit, setFit] = useState(0); // a page's width at "Fit", in css px
  const [top, setTop] = useState(72); // the site header's height
  const [copied, setCopied] = useState(false);
  const titleId = useId();
  const pages = Array.from({ length: resource.pages }, (_, i) => i + 1);
  const slides = resource.pages + 1;
  const atEnd = page === resource.pages;
  const pdf = resourceHref(resource);
  const canShare = typeof navigator !== 'undefined' && !!navigator.share && window.matchMedia('(pointer: coarse)').matches;

  // Opening: to the top of the page, under the site's header, and count the preview.
  useLayoutEffect(() => {
    const header = document.querySelector('header');
    const measure = () => setTop(header ? Math.round(header.getBoundingClientRect().height) : 0);
    measure();
    window.scrollTo({ top: 0, behavior: 'instant' });
    heading.current?.focus({ preventScroll: true });
    const observer = header ? new ResizeObserver(measure) : null;
    observer?.observe(header);
    return () => observer?.disconnect();
  }, [resource.id]);
  useEffect(() => { countEvent(`preview:${resource.id}`); }, [resource.id]);

  // The "Fit" size: the whole page in view, with room around it.
  useLayoutEffect(() => {
    const stage = track.current;
    const measure = () => {
      const pad = stage.clientWidth < 640 ? 16 : 28;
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

  const zoomTo = useCallback((value, point) => {
    setZoom((current) => {
      const next = Math.min(MAX_ZOOM, Math.max(1, value));
      const scroller = scrollers.current[page];
      if (page >= resource.pages || !scroller) return 1;
      if (next === current) return current;
      anchor.current = point ? { x: point.x, y: point.y, from: current } : { x: scroller.clientWidth / 2, y: scroller.clientHeight / 2, from: current };
      return next;
    });
  }, [page, resource.pages]);
  const zoomStep = (direction) => {
    const step = direction > 0 ? ZOOMS.find((z) => z > zoom + 0.01) : [...ZOOMS].reverse().find((z) => z < zoom - 0.01);
    zoomTo(step ?? (direction > 0 ? MAX_ZOOM : 1));
  };

  const goTo = useCallback((n) => {
    const target = Math.max(0, Math.min(slides - 1, n));
    const stage = track.current;
    setZoom(1);
    setPage(target);
    stage.scrollTo({ left: target * stage.clientWidth, behavior: reducedMotion() ? 'auto' : 'smooth' });
  }, [slides]);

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

  // Keys, anywhere on the page (not while typing in a box or with a menu open).
  const keys = useRef(null);
  keys.current = (event) => {
    if (event.defaultPrevented || event.altKey || event.metaKey) return;
    if (event.target instanceof Element && event.target.closest('input, textarea, select, [contenteditable="true"], dialog')) return;
    const key = event.key;
    if (event.ctrlKey && !['+', '=', '-', '0'].includes(key)) return;
    const act = (fn) => { event.preventDefault(); fn(); };
    if (key === 'ArrowRight' || key === 'PageDown') act(() => goTo(page + 1));
    else if (key === 'ArrowLeft' || key === 'PageUp') act(() => goTo(page - 1));
    else if (key === 'Home') act(() => goTo(0));
    else if (key === 'End') act(() => goTo(slides - 1));
    else if (key === '+' || key === '=') act(() => zoomStep(1));
    else if (key === '-' || key === '_') act(() => zoomStep(-1));
    else if (key === '0') act(() => zoomTo(1));
    else if (key === 'Escape' && !document.querySelector('dialog[open], [aria-expanded="true"]')) act(() => (zoom > 1 ? zoomTo(1) : onClose()));
  };
  useEffect(() => {
    const listener = (event) => keys.current(event);
    window.addEventListener('keydown', listener);
    return () => window.removeEventListener('keydown', listener);
  }, []);

  const pointIn = (scroller, clientX, clientY) => {
    const box = scroller.getBoundingClientRect();
    return { x: clientX - box.left, y: clientY - box.top };
  };
  // Double click or double tap: zoom in to 2x on that spot, or back to Fit.
  const toggleZoomAt = (scroller, clientX, clientY) => zoomTo(zoom > 1 ? 1 : 2, pointIn(scroller, clientX, clientY));

  // The touch handlers below are set once; these keep them reading the current values.
  const zoomRef = useRef(zoom); zoomRef.current = zoom;
  const pageRef = useRef(page); pageRef.current = page;
  const zoomToRef = useRef(zoomTo); zoomToRef.current = zoomTo;
  const toggleRef = useRef(toggleZoomAt); toggleRef.current = toggleZoomAt;

  // Pinch to zoom, handled here so the browser doesn't zoom the whole page instead.
  useEffect(() => {
    const stage = track.current;
    const distance = (t) => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);
    const start = (e) => {
      const scroller = e.target instanceof Element && e.target.closest('[data-page-scroller]');
      if (!scroller) return;
      if (e.touches.length === 2) {
        pinch.current = { d: distance(e.touches), zoom: zoomRef.current };
        e.preventDefault();
      } else if (e.touches.length === 1) {
        const now = Date.now();
        if (now - lastTap.current < 300) {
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
      if (!e.ctrlKey || !scrollers.current[pageRef.current]) return;
      e.preventDefault();
      const scroller = scrollers.current[pageRef.current];
      zoomToRef.current(zoomRef.current * Math.exp(-e.deltaY / 200), pointIn(scroller, e.clientX, e.clientY));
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
  const status = atEnd ? 'What next' : `Page ${page + 1} of ${resource.pages}`;

  return (
    <section aria-labelledby={titleId} className='reader-in desk-dots flex flex-col bg-paper' style={{ height: `calc(100dvh - ${top}px)`, minHeight: 420 }}>
      <div className='shrink-0 border-b border-paper-edge bg-white/85 backdrop-blur'>
        <div className='mx-auto flex max-w-[1400px] items-center gap-2 px-3 py-2 sm:gap-3 sm:px-5'>
          <button type='button' onClick={onClose} className={`inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 text-base font-semibold text-ink transition-colors hover:border-ink sm:px-4 ${focusRing}`}>
            <ArrowLeft className='h-5 w-5' aria-hidden='true' />
            <span className='sm:hidden'>Back</span><span className='hidden sm:inline'>Back to resources</span>
          </button>
          <div className='min-w-0 flex-1 px-1'>
            <h1 ref={heading} id={titleId} tabIndex={-1} className='truncate font-head text-base font-semibold outline-none sm:text-lg'>{resource.title}</h1>
            <p aria-live='polite' className='truncate text-sm text-slate-600'>
              {status}
              <span className='hidden lg:inline'>{resource.reviewed ? ` · Reviewed by ${REVIEWER}` : ''}</span>
            </p>
          </div>
          <div className='hidden items-center rounded-[14px] border border-slate-200 bg-white px-1 lg:flex' role='group' aria-label='Zoom'>
            <button type='button' onClick={() => zoomStep(-1)} disabled={zoom <= 1} aria-label='Zoom out' className={iconButton}><Minus className='h-5 w-5' aria-hidden='true' /></button>
            <button type='button' onClick={() => zoomTo(1)} disabled={zoom === 1 || atEnd} className={`min-w-[3.5rem] rounded-lg px-1 text-center text-sm font-semibold tabular-nums text-ink disabled:opacity-100 ${focusRing}`} aria-label={zoom === 1 ? 'Zoom: fit page' : `Zoom ${zoomLabel}, back to fit page`}>{zoomLabel}</button>
            <button type='button' onClick={() => zoomStep(1)} disabled={zoom >= MAX_ZOOM || atEnd} aria-label='Zoom in' className={iconButton}><Plus className='h-5 w-5' aria-hidden='true' /></button>
          </div>
          <div className='relative'>
            <button type='button' onClick={share} aria-label={canShare ? 'Share this preview' : 'Copy a link to this preview'} className={`${iconButton} sm:border sm:border-slate-200 sm:bg-white`}>
              <ShareIcon className='h-5 w-5' aria-hidden='true' />
            </button>
            <span role='status' className={`pointer-events-none absolute right-0 top-full z-10 mt-2 whitespace-nowrap rounded-lg bg-ink px-3 py-1.5 text-sm font-semibold text-white shadow-lg transition-opacity motion-reduce:transition-none ${copied ? 'opacity-100' : 'opacity-0'}`}>
              {copied ? 'Link copied' : ''}
            </span>
          </div>
          <a href={pdf} download className={`${buttonClass('primary')} hidden md:inline-flex`}>
            <Download className='h-5 w-5 shrink-0' aria-hidden='true' /> Download PDF
          </a>
        </div>
      </div>

      <div className='mx-auto flex min-h-0 w-full max-w-[1400px] flex-1'>
        <nav aria-label='Pages' className='hidden w-36 shrink-0 flex-col items-center gap-5 overflow-y-auto py-5 lg:flex'>
          {pages.map((n, i) => (
            <button key={n} type='button' onClick={() => goTo(i)} aria-label={`Page ${n}`} aria-current={i === page ? 'page' : undefined} className={`group flex flex-col items-center gap-2 rounded-lg p-1 ${focusRing}`}>
              <img src={pageSrc(resource.id, n, 800)} alt='' width={96} height={Math.round(96 * PAGE_RATIO)} decoding='async' className={`w-24 rounded-sm bg-white shadow-[0_6px_16px_-8px_rgba(15,23,42,0.35)] transition-[opacity,outline-color] ${i === page ? 'outline outline-[3px] outline-offset-[3px] outline-action' : 'opacity-60 group-hover:opacity-100'}`} />
              <span className={`text-sm tabular-nums ${i === page ? 'font-semibold text-ink' : 'text-slate-500'}`}>{n}</span>
            </button>
          ))}
          <button type='button' onClick={() => goTo(resource.pages)} aria-current={atEnd ? 'page' : undefined} className={`flex w-24 flex-col items-center gap-1 rounded-lg border border-dashed px-2 py-3 text-sm font-semibold ${atEnd ? 'border-action text-action' : 'border-slate-300 text-slate-600 hover:border-ink hover:text-ink'} ${focusRing}`}>
            <ArrowRight className='h-4 w-4' aria-hidden='true' /> What next
          </button>
        </nav>

        <div className='relative min-w-0 flex-1'>
          <div ref={track} onScroll={onTrackScroll} className={`reader-track flex h-full w-full snap-x snap-mandatory overscroll-x-contain ${zoom > 1 ? 'overflow-x-hidden' : 'overflow-x-auto'}`}>
            {pages.map((n, i) => (
              <div
                key={n}
                ref={(el) => { scrollers.current[i] = el; }}
                data-page-scroller=''
                onDoubleClick={(e) => toggleZoomAt(e.currentTarget, e.clientX, e.clientY)}
                aria-hidden={i !== page ? 'true' : undefined}
                className={`reader-page h-full w-full shrink-0 snap-center snap-always ${i === page && zoom > 1 ? 'overflow-auto cursor-zoom-out' : 'overflow-hidden cursor-zoom-in'}`}
              >
                <div className='flex min-h-full min-w-full p-4 sm:p-7' style={{ width: 'max-content' }}>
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
                    className='m-auto block max-w-none select-none rounded-[4px] bg-white bg-[length:100%_100%] shadow-[0_24px_50px_-24px_rgba(15,23,42,0.5)] ring-1 ring-slate-900/5'
                    style={n === 1 ? { backgroundImage: `url(/resources/${resource.id}-560.webp)` } : undefined}
                  />
                </div>
              </div>
            ))}
            <div aria-hidden={!atEnd ? 'true' : undefined} inert={!atEnd ? '' : undefined} className='h-full w-full shrink-0 snap-center snap-always overflow-y-auto'>
              <WhatNext resource={resource} pdf={pdf} next={next} onOpen={onOpen} onClose={onClose} />
            </div>
          </div>

          <button type='button' onClick={() => goTo(page - 1)} disabled={page === 0} aria-label='Previous page' className={`${roundArrow} left-3`}>
            <ChevronLeft className='h-7 w-7' aria-hidden='true' />
          </button>
          <button type='button' onClick={() => goTo(page + 1)} disabled={atEnd} aria-label={page === resource.pages - 1 ? 'What next' : 'Next page'} className={`${roundArrow} right-3`}>
            <ChevronRight className='h-7 w-7' aria-hidden='true' />
          </button>
        </div>
      </div>

      {/* Phones and iPads: the dots, and Download within reach of a thumb. */}
      <div className='shrink-0 border-t border-paper-edge bg-white/90 px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-2 backdrop-blur md:hidden'>
        <div className='mb-2 flex justify-center gap-0.5'>
          {Array.from({ length: slides }, (_, i) => (
            <button key={i} type='button' onClick={() => goTo(i)} aria-label={i < resource.pages ? `Page ${i + 1}` : 'What next'} aria-current={i === page ? 'page' : undefined} className='flex h-6 items-center px-1'>
              <span className={`block h-2 rounded-full transition-[width,background-color] motion-reduce:transition-none ${i === page ? 'w-6 bg-ink' : 'w-2 bg-slate-300'}`} />
            </button>
          ))}
        </div>
        <a href={pdf} download className={`${buttonClass('primary')} w-full`}>
          <Download className='h-5 w-5 shrink-0' aria-hidden='true' /> Download PDF
        </a>
      </div>
    </section>
  );
}

// After the last page: take it, read the next one, or teach with it live.
function WhatNext({ resource, pdf, next, onOpen, onClose }) {
  return (
    <div className='mx-auto flex min-h-full max-w-3xl flex-col justify-center gap-5 px-4 py-6 sm:px-8 sm:py-8'>
      <div className='rounded-3xl border border-paper-edge bg-white p-5 sm:p-7'>
        <p className='text-sm font-semibold text-slate-600'>That’s all {resource.pages} pages</p>
        <h2 className='mt-1 font-head text-title font-bold'>Keep a copy, free</h2>
        <div className='mt-4 flex flex-wrap gap-3'>
          <a href={pdf} download className={buttonClass('primary')}><Download className='h-5 w-5 shrink-0' aria-hidden='true' /> Download PDF</a>
          <button type='button' onClick={onClose} className={buttonClass('secondary')}><ArrowLeft className='h-5 w-5 shrink-0' aria-hidden='true' /> All resources</button>
        </div>
      </div>
      {next.length > 0 && (
        <div>
          <h2 className='font-head text-lg font-semibold'>Read next</h2>
          <ul className='mt-3 grid gap-3 sm:grid-cols-2'>
            {next.map((r) => (
              <li key={r.id}>
                <a href={`?preview=${r.id}`} onClick={(e) => { if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); onOpen(r.id); }} className={`group flex h-full items-center gap-4 rounded-2xl border border-paper-edge bg-white p-3 transition-colors hover:border-ink ${focusRing}`}>
                  <img src={`/resources/${r.id}-280.webp`} alt='' width={64} height={83} loading='lazy' decoding='async' className='w-16 shrink-0 rounded-sm shadow-[0_6px_16px_-8px_rgba(15,23,42,0.45)]' />
                  <span className='min-w-0'>
                    <span className='block font-semibold leading-snug'>{r.title}</span>
                    <span className='mt-1 inline-flex items-center gap-1 text-sm text-slate-600 group-hover:text-ink'><Eye className='h-4 w-4' aria-hidden='true' /> Look inside</span>
                  </span>
                </a>
              </li>
            ))}
          </ul>
        </div>
      )}
      <div className='rounded-3xl bg-deep p-5 text-white sm:p-7'>
        <h2 className='font-head text-lg font-semibold sm:text-xl'>Teach it live, online</h2>
        <p className='mt-1 text-base leading-relaxed text-deep-text'>Letter tiles, sound boxes, worksheets, games and video on one shared board. Free during early access.</p>
        <StartButton className='mt-4' />
      </div>
    </div>
  );
}
