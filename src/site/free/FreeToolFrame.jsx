import { ArrowRight, BadgeCheck } from 'lucide-react';
import { Link } from '../../router.jsx';
import { PageTop, SitePage, StartBand } from '../SitePage.jsx';
import { card } from '../../landing/blocks.jsx';
import { focusRing, textLink } from '../../landing/ui.js';
import { FREE_RESOURCES, RESOURCE_CATEGORIES, REVIEWER, resourceHref } from '../../../shared/freeResources.js';

// The page around each free online tool on /resources: the trail back, the heading, the tool
// itself in a panel, then the how-to and the other free resources.
export function FreeToolFrame({ id, title, intro, children, after }) {
  const resource = FREE_RESOURCES.find((r) => r.id === id);
  const category = RESOURCE_CATEGORIES.find((c) => c.id === resource.category);
  const others = FREE_RESOURCES.filter((r) => r.id !== id && r.category === resource.category);
  return (
    <SitePage current='resources'>
      <PageTop trail={[['Free resources', '/resources'], [category.name, `/resources/${category.id}`], [resource.title]]} title={title} intro={intro}>
        {resource.reviewed && (
          <p className='mt-4 flex items-center gap-2 text-base text-slate-600'>
            <BadgeCheck className='h-5 w-5 shrink-0 text-good' aria-hidden='true' />
            <span>Reviewed by <Link to='/about' className={textLink}>{REVIEWER}</Link></span>
          </p>
        )}
        <div data-tool-panel className={`mt-8 ${card} p-5 sm:p-7`}>{children}</div>
      </PageTop>
      <div className='mx-auto max-w-6xl px-4 py-section sm:px-6'>
        <div className='max-w-3xl'>{after}</div>
        <section aria-labelledby='more-free' className='mt-14 border-t border-paper-edge pt-8'>
          <h2 id='more-free' className='font-head text-title font-bold'>More free resources</h2>
          <ul className='mt-4 flex flex-col gap-2 text-lg'>
            {others.map((r) => (
              <li key={r.id}><Link to={resourceHref(r)} className={textLink}>{r.title}</Link></li>
            ))}
            <li>
              <Link to='/resources' className={`${textLink} inline-flex items-center gap-1`}>
                All free printables and tools <ArrowRight className='h-4 w-4' aria-hidden='true' />
              </Link>
            </li>
          </ul>
        </section>
      </div>
      <StartBand title='Teach reading online, on one shared board' text='Letter tiles, sound boxes, writing lines, games and video in one place. Free during early access.' />
    </SitePage>
  );
}

// A labelled number box.
export function NumberField({ label, hint, value, onChange, min = 0, max, step = 1, prefix, suffix, id }) {
  return (
    <label htmlFor={id} className='flex flex-col gap-1.5'>
      <span className='text-base font-semibold'>{label}</span>
      {hint && <span className='-mt-1 text-sm text-slate-600'>{hint}</span>}
      <span className={`flex min-h-12 items-center rounded-xl border border-slate-300 bg-white px-3 focus-within:border-ink ${focusWithin}`}>
        {prefix && <span className='mr-1 text-slate-500' aria-hidden='true'>{prefix}</span>}
        <input
          id={id}
          type='number'
          inputMode='decimal'
          min={min}
          max={max}
          step={step}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          className='w-full min-w-0 bg-transparent py-2 text-lg outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none'
        />
        {suffix && <span className='ml-1 whitespace-nowrap text-slate-500' aria-hidden='true'>{suffix}</span>}
      </span>
    </label>
  );
}
const focusWithin = 'focus-within:outline focus-within:outline-[3px] focus-within:outline-offset-[3px] focus-within:outline-violet-500';

// A button that toggles on and off, for picking patterns and vowels.
export function Toggle({ on, onClick, children, className = '' }) {
  return (
    <button
      type='button'
      aria-pressed={on}
      onClick={onClick}
      className={`inline-flex min-h-11 items-center gap-2 rounded-full border px-4 text-base font-semibold transition-colors ${on ? 'border-ink bg-ink text-white' : 'border-slate-300 bg-white text-ink hover:border-ink'} ${focusRing} ${className}`}
    >
      {children}
    </button>
  );
}

export const num = (value) => (value === '' ? NaN : Number(value));
export const H2 = ({ children, className = '' }) => <h2 className={`mt-12 font-head text-title font-bold first:mt-0 ${className}`}>{children}</h2>;
export const P = ({ children }) => <p className='mt-3 text-lg leading-relaxed text-slate-700'>{children}</p>;
