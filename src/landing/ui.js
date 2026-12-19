// Shared looks for the public site (home page, header, games spotlight).
// Two button looks only: primary is the one thing to do next, in the action color;
// everything else is neutral, so the primary always stands out.
export const focusRing =
  'focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-[3px] focus-visible:outline-violet-500';

const base = `inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-[14px] border font-semibold transition-[color,background-color,border-color,box-shadow,transform] duration-150 ${focusRing}`;
const sizes = {
  lg: 'min-h-[60px] rounded-2xl px-9 text-xl',
  md: 'min-h-12 px-5 text-base',
  sm: 'min-h-10 px-4 text-sm',
};

export const buttonClass = (kind = 'primary', size = 'md') =>
  `${base} ${sizes[size]} ${
    kind === 'primary'
      ? 'border-transparent bg-action text-white shadow-[0_10px_24px_-8px_rgba(124,58,237,0.7)] hover:-translate-y-0.5 hover:bg-action-hover hover:shadow-[0_16px_32px_-10px_rgba(124,58,237,0.75)] active:translate-y-0 motion-reduce:hover:translate-y-0'
      : 'border-slate-300 bg-white text-ink hover:border-ink'
  }`;

// A quiet text link: ink with a soft underline that darkens on hover.
export const textLink = `rounded font-semibold text-ink underline decoration-slate-300 underline-offset-4 hover:decoration-ink ${focusRing}`;

// The small label over a section title, in sentence case.
export const sectionLabel = 'text-sm font-semibold text-slate-600';

// The students' way in: amber like a vowel tile and the student video tile, so it never reads as
// a tutor button. Same height as the small buttons beside it, with a tile's thicker bottom edge.
export const studentButton =
  `inline-flex min-h-11 items-center justify-center gap-2 whitespace-nowrap rounded-[14px] border border-tile-vowel-edge border-b-[3px] bg-tile-vowel px-3.5 text-sm font-semibold text-ink transition-transform [-webkit-tap-highlight-color:transparent] [@media(hover:hover)]:hover:-translate-y-px active:translate-y-px active:border-b active:brightness-95 ${focusRing}`;
