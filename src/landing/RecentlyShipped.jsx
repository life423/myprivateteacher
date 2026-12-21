import { ArrowRight } from 'lucide-react';
import { Link } from '../router.jsx';
import { Band } from './blocks.jsx';
import { sectionLabel, textLink } from './ui.js';
import { FOUNDER } from '../../shared/founder.js';

// Honest proof for a new product: what we shipped lately (from the merge history, dated), a note
// from the dyslexia therapist who designed it, and the teaching guidance the tools are designed against.
// No testimonials until real tutors give them. Add the newest release at the top.
const SHIPPED = [
  { date: '2026-12-21', text: 'A simpler menu on phones and tablets' },
  { date: '2026-12-20', text: 'Free printables, calculators and a parent checklist, reviewed by a licensed dyslexia therapist', to: '/resources' },
  { date: '2026-12-20', text: 'Invoices that fill themselves in, with PDF and Word downloads' },
  { date: '2026-12-20', text: '14 ready-made lessons, from short a to bossy r' },
  { date: '2026-12-20', text: 'Meet the dyslexia therapist who designed the tools', to: '/about' },
  { date: '2026-12-19', text: 'Progress reports for parents in a few taps, as PDF or Word' },
  { date: '2026-12-19', text: 'My uploads: your pictures and PDFs, in folders, kept with your account' },
  { date: '2026-12-19', text: '109 sound pictures and starter worksheets ready in the library' },
  { date: '2026-12-18', text: 'Write and highlight on a shared worksheet, Apple Pencil included' },
];

const SOURCES = [
  { name: 'International Dyslexia Association', href: 'https://dyslexiaida.org/wp-content/uploads/2025/12/8_SL-Fact-Sheet.pdf' },
  { name: 'Institute of Education Sciences', href: 'https://ies.ed.gov/ncee/WWC/PracticeGuide/21' },
  { name: 'UFLI Foundations', href: 'https://ufli.education.ufl.edu/foundations/' },
];

const dateLabel = (date) => new Date(`${date}T12:00:00`).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

export default function RecentlyShipped() {
  return (
    <Band aria-labelledby='shipped-title' data-landing-chapter inner='grid gap-12 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)] lg:gap-16'>
        <div className='min-w-0'>
          <p className={sectionLabel}>Built in the open</p>
          <h2 id='shipped-title' className='writing-lines mt-3 font-head text-title font-bold'>Recently shipped for tutors</h2>
          <ol className='mt-8 flex flex-col gap-2.5'>
            {SHIPPED.map(({ date, text, to }) => (
              <li key={text} className='flex items-start gap-4 rounded-2xl border border-paper-edge bg-white px-4 py-3'>
                <time dateTime={date} className='mt-0.5 w-[4.5rem] shrink-0 whitespace-nowrap rounded-lg border border-tile-team-edge/40 bg-tile-team/60 px-2 py-0.5 text-center text-sm font-semibold text-blue-900'>{dateLabel(date)}</time>
                {to
                  ? <Link to={to} className='text-base leading-relaxed text-slate-700 underline decoration-slate-300 underline-offset-4 hover:text-ink hover:decoration-ink'>{text}</Link>
                  : <span className='text-base leading-relaxed text-slate-700'>{text}</span>}
              </li>
            ))}
          </ol>
        </div>
        <div className='min-w-0 lg:pt-16'>
          <figure className='rounded-[28px] border border-paper-edge bg-white p-6 shadow-[0_24px_48px_-28px_rgba(15,23,42,0.35)] sm:p-8'>
            <p className='font-head text-xl font-semibold'>Why this exists</p>
            <blockquote className='mt-4 text-lg leading-relaxed text-slate-700'>
              <p>I designed My Private Teacher so a whole structured literacy lesson fits on one shared board: the tiles, the sound boxes, the pictures, the video and the game.</p>
              <p className='mt-3'>It's free while we build it with tutors. If something would make your lessons easier, tell me and we'll add it.</p>
            </blockquote>
            <figcaption className='mt-5 flex items-center gap-3'>
              <span className='font-head text-2xl font-semibold text-action'>{FOUNDER.firstName}</span>
              <span className='text-sm text-slate-500'>{FOUNDER.name}, {[FOUNDER.degree, ...FOUNDER.credentials.filter((c) => !/^\d/.test(c.short)).map((c) => c.short)].join(', ')}</span>
            </figcaption>
            <Link to='/about' className={`${textLink} mt-5 inline-flex items-center gap-1.5 text-base`}>
              More about {FOUNDER.firstName} <ArrowRight className='h-4 w-4 shrink-0' aria-hidden='true' />
            </Link>
          </figure>
          <p className='mt-6 text-sm leading-relaxed text-slate-600'>
            The tools are designed against published guidance on structured literacy from{' '}
            {SOURCES.map(({ name, href }, index) => <span key={name}><a href={href} className='font-semibold text-ink underline decoration-slate-300 underline-offset-4 hover:decoration-ink' rel='noreferrer' target='_blank'>{name}</a>{index < SOURCES.length - 2 ? ', ' : index === SOURCES.length - 2 ? ' and ' : '.'}</span>)}
            {' '}They're design references, not a claim about reading results.
          </p>
        </div>
    </Band>
  );
}
