import { useEffect, useLayoutEffect, useRef } from 'react';
import { LayoutGrid, X } from 'lucide-react';

import { DRAG_START } from './pictureStyles.js';

// Teachers choose materials in a centered window. Students keep their session drawer.
export function MaterialDialog({ id, open, onClose, centered = false, compact = false, popupVideo, title = 'Picture library', children, previewOpen = false, catalogReady = true, catalogScrollTop = 0, onCatalogScroll, dismissOnEmptyBackground = false, icon: Icon = LayoutGrid }) {
  const closeButton = useRef(null);
  const dialog = useRef(null);
  const scrollArea = useRef(null);
  const restoringScroll = useRef(false);
  const backgroundPress = useRef(null);
  const scrollCallback = useRef(onCatalogScroll);
  scrollCallback.current = onCatalogScroll;
  useLayoutEffect(() => {
    if (!open || !scrollArea.current) return undefined;
    const area = scrollArea.current;
    if (previewOpen) { area.scrollTop = 0; return undefined; }
    restoringScroll.current = true;
    const restore = () => {
      const max = Math.max(0, area.scrollHeight - area.clientHeight);
      area.scrollTop = Math.min(catalogScrollTop, max);
      if (catalogReady || max >= catalogScrollTop) restoringScroll.current = false;
    };
    const observer = new ResizeObserver(restore);
    if (area.firstElementChild) observer.observe(area.firstElementChild);
    restore();
    return () => observer.disconnect();
  }, [open, previewOpen, catalogReady, catalogScrollTop]);
  const emptyBackground = (event) => {
    const area = scrollArea.current;
    const content = area?.firstElementChild;
    return Boolean(dismissOnEmptyBackground && area && content && event.target === area && event.clientY > content.getBoundingClientRect().bottom);
  };
  const backgroundDown = (event) => {
    backgroundPress.current = event.isPrimary !== false && event.button === 0 && emptyBackground(event)
      ? { id: event.pointerId, x: event.clientX, y: event.clientY, scroll: scrollArea.current.scrollTop, cancelled: false } : null;
  };
  const backgroundMove = (event) => {
    const start = backgroundPress.current;
    if (start && (Math.hypot(event.clientX - start.x, event.clientY - start.y) >= DRAG_START || scrollArea.current.scrollTop !== start.scroll)) start.cancelled = true;
  };
  const backgroundUp = (event) => {
    const start = backgroundPress.current;
    backgroundPress.current = null;
    if (start && !start.cancelled && start.id === event.pointerId && event.button === 0 && Math.hypot(event.clientX - start.x, event.clientY - start.y) < DRAG_START && scrollArea.current.scrollTop === start.scroll && emptyBackground(event)) closeRef.current();
  };
  const returnFocus = useRef(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  useEffect(() => {
    if (!open) return undefined;
    returnFocus.current = document.activeElement;
    closeButton.current?.focus({ preventScroll: true });
    const onKey = (event) => {
      const owner = event.target.closest?.('dialog, [role="dialog"]');
      if (event.defaultPrevented || (owner && owner !== dialog.current)) return;
      if (event.key === 'Escape') {
        event.preventDefault();
        closeRef.current();
      }
      if (event.key === 'Tab') {
        const stops = [...dialog.current.querySelectorAll('button:not(:disabled), a[href], input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex="0"]')].filter((node) => node.getClientRects().length && !node.closest('[inert]'));
        const first = stops[0], last = stops.at(-1);
        if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
        else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      returnFocus.current?.focus({ preventScroll: true });
    };
  }, [open]);
  return (
    <div className={`fixed inset-0 z-50 ${centered ? 'material-overlay' : ''} ${open ? '' : 'pointer-events-none'}`} aria-hidden={!open} inert={open ? undefined : ''}>
      <div
        className={`absolute inset-0 bg-slate-900/20 transition-opacity duration-300 motion-reduce:transition-none ${open ? 'opacity-100' : 'opacity-0'}`}
        onClick={onClose}
      />
      <aside
        id={id}
        ref={dialog}
        role='dialog'
        aria-modal='true'
        aria-label={title}
        className={`flex w-full flex-col bg-slate-50 shadow-2xl ${centered
          ? `material-window relative min-h-0 overflow-hidden rounded-2xl ${compact ? 'material-compact max-w-lg' : 'max-w-4xl'} ${previewOpen ? 'h-full' : ''}`
          : `absolute inset-y-0 right-0 transition-transform duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none sm:w-[min(52rem,92vw)] ${open ? 'translate-x-0' : 'translate-x-full'}`}`}
      >
        <header className='picture-library-header flex shrink-0 items-center gap-2 border-b border-slate-200 bg-white px-3 py-2 sm:gap-3 sm:px-5 sm:py-4'>
          {open && popupVideo}
          <span className={popupVideo ? 'hidden' : 'flex h-10 w-10 items-center justify-center rounded-xl bg-violet-600 text-white'}>
            <Icon className='h-5 w-5' aria-hidden='true' />
          </span>
          <h2 className='min-w-0 break-words text-base font-extrabold text-slate-900 sm:text-lg'>{title}</h2>
          <button
            ref={closeButton}
            type='button'
            onClick={onClose}
            className='ml-auto inline-flex min-h-11 min-w-11 items-center justify-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-500'
          >
            <X className='h-4 w-4' aria-hidden='true' />
            Close
          </button>
        </header>
        <div ref={scrollArea} data-picture-library-scroll className='min-h-0 flex-1 overflow-y-auto overscroll-contain p-2 sm:p-4' onPointerDown={backgroundDown} onPointerMove={backgroundMove} onPointerUp={backgroundUp} onPointerCancel={() => { backgroundPress.current = null; }} onScroll={() => {
          const area = scrollArea.current;
          if (backgroundPress.current && area.scrollTop !== backgroundPress.current.scroll) backgroundPress.current.cancelled = true;
          if (open && !previewOpen && !restoringScroll.current) scrollCallback.current?.(area.scrollTop);
        }}>{open && children}</div>
      </aside>
    </div>
  );
}
