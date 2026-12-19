import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check } from 'lucide-react';
import { GloveIcon } from '../stage/Hand.jsx';
import { HAND_SCALES } from '../../../shared/handSizes.js';

export function ToolRail({ label, children }) {
  return (
    <nav
      aria-label={label}
      className='flex shrink-0 flex-col justify-center gap-1 self-center rounded-2xl border border-slate-200/80 bg-white p-1 shadow-sm'
    >
      {children}
    </nav>
  );
}

export function ToolButton({ icon: Icon, label, description, pressed, expanded, controls, buttonRef, disabled = false, danger = false, swatch, onClick }) {
  let tone = 'text-slate-700 hover:bg-violet-50';
  if (danger) tone = 'bg-rose-600 text-white';
  else if (expanded) tone = 'bg-violet-50 text-violet-800 ring-1 ring-inset ring-violet-300';
  else if (pressed) tone = 'bg-violet-600 text-white shadow';
  return (
    <button
      type='button'
      ref={buttonRef}
      aria-haspopup={expanded !== undefined ? 'dialog' : undefined}
      onClick={onClick}
      disabled={disabled}
      aria-pressed={expanded === undefined ? pressed : undefined}
      aria-expanded={expanded}
      aria-controls={controls}
      title={description || label}
      aria-label={label}
      aria-description={description}
      className={`flex min-h-11 w-14 flex-col items-center justify-center gap-1 rounded-xl px-1 py-2 text-[11px] font-semibold transition-colors disabled:opacity-30 ${tone}`}
    >
      <span className='relative'>
        <Icon className='h-5 w-5' aria-hidden='true' />
        {swatch && (
          <span
            className='absolute -bottom-1 -right-1 h-3 w-3 rounded-full ring-2 ring-white'
            style={{ backgroundColor: swatch }}
          />
        )}
      </span>
      <span>{label}</span>
    </button>
  );
}

// A rail button that opens a small panel beside it (Hands, Marks). The drawing tool is unchanged.
export function PopoverTool({ icon, label, dialogLabel, width = 272, children }) {
  const [open, setOpen] = useState(false);
  const trigger = useRef(null);
  const panel = useRef(null);
  const id = useId();

  useLayoutEffect(() => {
    if (!open) return;
    const button = trigger.current;
    const menu = panel.current;
    const position = () => {
      // On phones keep the whole Tools palette accessible while adjusting a glove.
      const anchor = button.closest('[data-floating-tool-panel]') || button;
      const r = anchor.getBoundingClientRect();
      if (!r.width || !r.height) { setOpen(false); return; }
      const viewport = window.visualViewport;
      const x = (viewport?.offsetLeft ?? 0) + 8;
      const y = (viewport?.offsetTop ?? 0) + 8;
      const right = x + (viewport?.width ?? innerWidth) - 16;
      const bottom = y + (viewport?.height ?? innerHeight) - 16;
      const size = Math.min(width, right - x);
      menu.style.width = size + 'px';
      menu.style.maxHeight = (bottom - y) + 'px';
      const height = menu.offsetHeight;
      const beside = r.right + 8 + size <= right;
      const left = beside ? r.right + 8 : r.left;
      const top = beside ? r.top + (r.height - height) / 2
        : r.top - 8 - height >= y ? r.top - 8 - height : r.bottom + 8;
      menu.style.left = Math.max(x, Math.min(left, right - size)) + 'px';
      menu.style.top = Math.max(y, Math.min(top, bottom - height)) + 'px';
    };
    position();
    menu.focus({ preventScroll: true });
    const observer = new ResizeObserver(position);
    observer.observe(button);
    observer.observe(menu);
    window.addEventListener('scroll', position, true);
    window.addEventListener('resize', position);
    window.visualViewport?.addEventListener('resize', position);
    const outside = event => {
      if (!button.contains(event.target) && !menu.contains(event.target)) setOpen(false);
    };
    document.addEventListener('pointerdown', outside);
    document.addEventListener('focusin', outside);
    return () => {
      observer.disconnect();
      window.removeEventListener('scroll', position, true);
      window.removeEventListener('resize', position);
      window.visualViewport?.removeEventListener('resize', position);
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('focusin', outside);
    };
  }, [open]);

  const close = () => { setOpen(false); trigger.current?.focus({ preventScroll: true }); };
  return <>
    <ToolButton buttonRef={trigger} icon={icon} label={label} expanded={open} controls={id}
      onClick={() => setOpen(was => !was)} />
    {open && createPortal(<section ref={panel} id={id} role='dialog' aria-label={dialogLabel} tabIndex={-1}
      className='fixed z-[60] overflow-y-auto rounded-xl border border-slate-200 bg-white p-3 shadow-lg outline-none'
      onKeyDown={event => {
        // A portal sits at the end of the document. Continue Tab navigation from the rail.
        if (event.key === 'Tab') {
          const controls = panel.current.querySelectorAll('select, button, input, a[href]');
          const atStart = event.shiftKey && (event.target === panel.current || event.target === controls[0]);
          const atEnd = !event.shiftKey && event.target === controls[controls.length - 1];
          if (!atStart && !atEnd) return;
          if (atStart) event.preventDefault();
        } else if (event.key === 'Escape') {
          event.preventDefault();
          event.stopPropagation();
        } else return;
        close();
      }}>
      {typeof children === 'function' ? children(close) : children}
    </section>, document.body)}
  </>;
}

// This disclosure configures the two shared gloves without changing the drawing tool.
export function HandsTool({ hands, children, popupVideo }) {
  return <PopoverTool icon={GloveIcon} label='Hands' dialogLabel='Pointing hands'>
      <div className='mb-1 flex items-center justify-between gap-2'>
        <span className='text-sm font-semibold text-slate-700'>Pointing hands</span>
        {popupVideo}
        <label className='flex items-center gap-1 text-xs text-slate-600'>
          Size
          <select aria-label='Hand size' value={hands.size} onChange={(event) => hands.resize(event.target.value)}
            className='min-h-11 rounded-lg border border-slate-200 bg-white px-2 font-semibold text-slate-700 hover:border-violet-300 focus-visible:outline-violet-600'>
            {Object.keys(HAND_SCALES).map((label) => <option key={label}>{label}</option>)}
          </select>
        </label>
      </div>
      <div className='grid grid-cols-2 gap-2'>
        {['l', 'r'].map((side) => {
          const on = hands.hands[side].on;
          const name = side === 'l' ? 'Left hand' : 'Right hand';
          return (
            <button key={side} type='button' aria-pressed={on} onClick={() => hands.show(side, !on)}
              className={`flex min-h-11 items-center justify-center gap-2 rounded-lg border px-1 text-xs font-semibold focus-visible:outline-violet-600 ${on ? 'border-violet-400 bg-violet-50 text-violet-800' : 'border-slate-200 text-slate-700 hover:bg-slate-50'}`}>
              <GloveIcon side={side} className='h-5 w-4 shrink-0' />
              {name}
              <Check aria-hidden='true' className={`h-3.5 w-3.5 shrink-0 ${on ? '' : 'invisible'}`} />
            </button>
          );
        })}
      </div>
      {children}
  </PopoverTool>;
}

// Clearing needs a second tap within three seconds, so it never happens by accident.
export function ClearButton({ icon, onClear, label = 'Clear board' }) {
  const [armed, setArmed] = useState(false);
  useEffect(() => {
    if (!armed) return undefined;
    const timer = setTimeout(() => setArmed(false), 3000);
    return () => clearTimeout(timer);
  }, [armed]);
  return (
    <div className='mt-2 border-t border-slate-200 pt-2'><ToolButton
      icon={icon}
      label={armed ? 'Clear now?' : label}
      description={armed ? 'Clear all ink, counters, letters and placed pieces from this page? This cannot be undone.' : 'Clear all ink, counters, letters and placed pieces from this page. Materials and saved lessons stay available.'}
      danger={armed}
      onClick={() => {
        if (!armed) return setArmed(true);
        setArmed(false);
        onClear();
      }}
    /></div>
  );
}

export function Switch({ checked, onChange, label }) {
  return (
    <button
      type='button'
      role='switch'
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className='inline-flex items-center gap-2 rounded-full py-1 pl-1 pr-3 text-sm font-semibold text-slate-700 hover:bg-slate-100'
    >
      <span className={`relative h-6 w-11 rounded-full transition-colors ${checked ? 'bg-emerald-500' : 'bg-slate-300'}`}>
        <span
          className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${checked ? 'left-[22px]' : 'left-0.5'}`}
        />
      </span>
      {label}
    </button>
  );
}

// A row of handwriting lines: top line, dashed midline, baseline.
function LinesIcon({ className }) {
  return (
    <svg viewBox='0 0 24 24' fill='none' stroke='currentColor' strokeWidth='2' strokeLinecap='round' className={className} aria-hidden='true'>
      <path d='M3 6h18' />
      <path d='M3 12h18' strokeDasharray='2.5 3' />
      <path d='M3 18h18' />
    </svg>
  );
}

const LINE_CHOICES = [
  { size: 'big', label: 'Big', hint: 'Kindergarten to 1st grade', rows: 1 },
  { size: 'medium', label: 'Medium', hint: '2nd and 3rd grade', rows: 2 },
  { size: 'small', label: 'Small', hint: 'Cursive, 3rd grade and up', rows: 3 },
  { size: 'off', label: 'Off', hint: 'A blank board', rows: 0 },
];

// A tiny picture of a line size: bigger lines, fewer rows.
function LinesPreview({ rows }) {
  const lines = [];
  if (rows) {
    const band = 20 / (rows * 1.5 - 0.5);
    for (let i = 0; i < rows; i += 1) {
      const top = 2 + i * band * 1.5;
      lines.push(<path key={`t${i}`} d={`M3 ${top}h26`} />, <path key={`m${i}`} d={`M3 ${top + band / 2}h26`} strokeDasharray='2 2' />, <path key={`b${i}`} d={`M3 ${top + band}h26`} />);
    }
  }
  return (
    <svg viewBox='0 0 32 24' fill='none' stroke='currentColor' strokeWidth='1.5' className='h-6 w-8 shrink-0' aria-hidden='true'>
      <rect x='1' y='0.75' width='30' height='22.5' rx='3' className='stroke-slate-200' />
      {lines}
    </svg>
  );
}

const MENU_WIDTH = 248;

// The tutor's handwriting lines: big, medium, small or off. The menu opens beside the rail, or
// above the tools on a phone, and stays on screen.
export function LinesButton({ size, onChoose, inline = false }) {
  const [open, setOpen] = useState(false);
  const [place, setPlace] = useState(null);
  const button = useRef(null);
  const menu = useRef(null);

  useLayoutEffect(() => {
    if (!open) return;
    const r = button.current.getBoundingClientRect();
    const height = menu.current?.offsetHeight || 280;
    const width = window.innerWidth;
    const fit = (value, low, high) => Math.min(Math.max(value, low), high);
    if (r.right + 8 + MENU_WIDTH <= width - 8) {
      setPlace({ left: r.right + 8, top: fit(r.top + r.height / 2 - height / 2, 8, window.innerHeight - height - 8) });
    } else {
      setPlace({ left: fit(r.left + r.width / 2 - MENU_WIDTH / 2, 8, width - MENU_WIDTH - 8), top: Math.max(8, r.top - 8 - height) });
    }
  }, [open]);

  useEffect(() => {
    if (!open) return undefined;
    const away = (event) => {
      if (!button.current?.contains(event.target) && !menu.current?.contains(event.target)) setOpen(false);
    };
    const escape = (event) => {
      if (event.key === 'Escape') setOpen(false);
    };
    const close = () => setOpen(false);
    document.addEventListener('pointerdown', away);
    document.addEventListener('keydown', escape);
    window.addEventListener('resize', close);
    return () => {
      document.removeEventListener('pointerdown', away);
      document.removeEventListener('keydown', escape);
      window.removeEventListener('resize', close);
    };
  }, [open]);

  if (inline) return (
    <fieldset className='min-w-0'>
      <legend className='mb-2 text-sm font-semibold text-slate-700'>Writing lines</legend>
      <div role='group' aria-label='Writing lines' className='grid grid-cols-4 gap-2'>
        {LINE_CHOICES.map((choice) => {
          const on = choice.size === size;
          return <button key={choice.size} type='button' aria-label={`${choice.label} writing lines`} aria-pressed={on} title={choice.hint} onClick={() => { if (!on) onChoose(choice.size); }} className={`flex min-h-11 min-w-0 flex-col items-center justify-center gap-1 rounded-lg border px-1 py-2 text-xs font-semibold transition-colors duration-150 motion-reduce:transition-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-violet-500 ${on ? 'border-violet-400 bg-violet-50 text-violet-800' : 'border-slate-200 text-slate-600 hover:bg-slate-50'}`}><LinesPreview rows={choice.rows} />{choice.label}</button>;
        })}
      </div>
    </fieldset>
  );

  return (
    <>
      <button
        ref={button}
        type='button'
        onClick={() => {
          setPlace(null);
          setOpen((was) => !was);
        }}
        aria-haspopup='menu'
        aria-expanded={open}
        title='Writing lines'
        className={`flex min-h-11 w-11 flex-col items-center gap-1 rounded-xl px-1 py-2 text-xs font-bold transition-colors sm:w-14 lg:w-16 ${
          open ? 'bg-violet-600 text-white shadow' : 'text-slate-700 hover:bg-violet-50'
        }`}
      >
        <LinesIcon className='h-6 w-6' />
        <span className='max-sm:sr-only'>Lines</span>
      </button>
      {open &&
        createPortal(
          <div
            ref={menu}
            role='menu'
            aria-label='Writing lines'
            style={{ position: 'fixed', width: MENU_WIDTH, left: place?.left ?? 0, top: place?.top ?? 0, visibility: place ? 'visible' : 'hidden' }}
            className='z-50 rounded-2xl border border-slate-200 bg-white p-1.5 text-left shadow-xl'
          >
            <p className='px-3 pb-1 pt-1.5 text-sm font-bold text-slate-900'>Writing lines</p>
            {LINE_CHOICES.map((choice) => {
              const on = choice.size === size;
              return (
                <button
                  key={choice.size}
                  type='button'
                  role='menuitemradio'
                  aria-checked={on}
                  onClick={() => {
                    setOpen(false);
                    if (!on) onChoose(choice.size);
                  }}
                  className={`flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left transition-colors ${on ? 'bg-violet-50 text-violet-700' : 'text-slate-500 hover:bg-slate-50'}`}
                >
                  <LinesPreview rows={choice.rows} />
                  <span className='min-w-0 flex-1'>
                    <span className={`block text-sm font-bold ${on ? 'text-violet-700' : 'text-slate-800'}`}>{choice.label}</span>
                    <span className='block text-xs text-slate-500'>{choice.hint}</span>
                  </span>
                  {on && <Check className='h-4 w-4 shrink-0 text-violet-600' strokeWidth={3} aria-hidden='true' />}
                </button>
              );
            })}
          </div>,
          document.body,
        )}
    </>
  );
}
