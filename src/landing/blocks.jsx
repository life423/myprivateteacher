import { sectionLabel } from './ui.js';

// The building blocks of every public page, taken from the home page, so the whole site shares
// one look: a section band, its heading, a card and a highlighted callout. Change them here and
// every page follows.

const TONES = {
  white: 'bg-white',
  tint: 'bg-tint',
  paper: 'desk-dots bg-paper',
  deep: 'bg-deep text-deep-text',
};

// A full-width section with the shared padding and page width.
export function Band({ tone = 'white', className = '', inner = '', children, ...rest }) {
  return (
    <section className={`${TONES[tone]} py-section ${className}`} {...rest}>
      <div className={`mx-auto max-w-6xl px-4 sm:px-6 ${inner}`}>{children}</div>
    </section>
  );
}

// A section's small label, its heading on handwriting lines and an optional line under it.
export function SectionHeading({ id, label, title, lede, className = '' }) {
  return (
    <div className={`max-w-2xl ${className}`}>
      {label && <p className={sectionLabel}>{label}</p>}
      <h2 id={id} className={`writing-lines font-head text-title font-bold ${label ? 'mt-3' : ''}`}>{title}</h2>
      {lede && <p className='mt-4 text-lg leading-relaxed text-slate-700 sm:text-xl'>{lede}</p>}
    </div>
  );
}

// A white card on the warm edge colour.
export const card = 'rounded-3xl border border-paper-edge bg-white';

// The amber callout: a vowel tile's colours, with the same deeper bottom edge.
export function Callout({ className = '', children }) {
  return <div className={`rounded-3xl border-2 border-b-[6px] border-tile-vowel-edge bg-amber-50 p-6 sm:p-8 ${className}`}>{children}</div>;
}
