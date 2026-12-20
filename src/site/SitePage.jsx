import { ArrowRight, Check } from 'lucide-react';
import { Link } from '../router.jsx';
import { useAccount } from '../account/account.js';
import { DESK } from '../account/TeacherNav.jsx';
import SiteHeader from '../landing/SiteHeader.jsx';
import SiteFooter from '../landing/SiteFooter.jsx';
import LetterTile from '../landing/LetterTile.jsx';
import ClosingCta from '../landing/ClosingCta.jsx';
import { buttonClass, sectionLabel, textLink } from '../landing/ui.js';
import '../landing/landing.css';
import './site.css';

// Shared pieces of the public pages beyond the home page: the page frame (header and footer),
// the "start teaching" button, a tick list and the numbered steps.

export const START = '/whiteboard/teach';

export function SitePage({ current, children }) {
  return (
    <div className='min-h-dvh bg-white text-ink'>
      <SiteHeader current={current} />
      <main>{children}</main>
      <SiteFooter />
    </div>
  );
}

export function StartButton({ className = '' }) {
  const { tutor } = useAccount();
  return (
    <Link to={tutor ? DESK.to : START} className={`${buttonClass('primary')} ${className}`}>
      {tutor ? `Go to ${DESK.label.toLowerCase()}` : 'Start teaching free'} <ArrowRight className='h-5 w-5 shrink-0' aria-hidden='true' />
    </Link>
  );
}

export function Ticks({ items, className = '' }) {
  return (
    <ul className={`flex flex-col gap-2 ${className}`}>
      {items.map((item) => (
        <li key={item} className='flex items-start gap-3'>
          <span className='mt-0.5 flex h-[22px] w-[22px] shrink-0 items-center justify-center rounded-full bg-good-soft text-good'>
            <Check className='h-3.5 w-3.5' strokeWidth={3} aria-hidden='true' />
          </span>
          {item}
        </li>
      ))}
    </ul>
  );
}

// Numbered steps, each number on a letter tile.
export function Steps({ steps, className = '' }) {
  return (
    <ol className={`grid gap-4 sm:grid-cols-3 ${className}`}>
      {steps.map(({ title, text }, index) => (
        <li key={title} className='flex gap-4 rounded-2xl border border-paper-edge bg-white p-5 sm:flex-col sm:gap-3'>
          <LetterTile className='shrink-0 self-start text-2xl' kind={index === 0 ? 'vowel' : 'consonant'} aria-hidden='true'>{index + 1}</LetterTile>
          <div className='min-w-0'>
            <h3 className='font-head text-lg font-semibold'>{title}</h3>
            <p className='mt-1 text-base leading-relaxed text-slate-600'>{text}</p>
          </div>
        </li>
      ))}
    </ol>
  );
}

// The top of a page: an optional trail back, the label, the heading on handwriting lines, and the intro.
export function PageTop({ trail, label, title, intro, children, className = '' }) {
  return (
    <section className={`desk-dots bg-paper pb-section pt-8 sm:pt-12 ${className}`}>
      <div className='mx-auto max-w-6xl px-4 sm:px-6'>
        {trail && (
          <nav aria-label='Breadcrumb' className='text-sm text-slate-600'>
            <ol className='flex flex-wrap items-center gap-1.5'>
              {trail.map(([name, to], index) => (
                <li key={name} className='flex items-center gap-1.5'>
                  {index > 0 && <span aria-hidden='true'>/</span>}
                  {to ? <Link to={to} className={textLink}>{name}</Link> : <span aria-current='page'>{name}</span>}
                </li>
              ))}
            </ol>
          </nav>
        )}
        {label && <p className={`${sectionLabel} mt-6`}>{label}</p>}
        <h1 className='writing-lines mt-3 font-head text-display font-bold'>{title}</h1>
        {intro && <p className='mt-5 max-w-2xl text-lg leading-relaxed text-slate-600 sm:text-xl'>{intro}</p>}
        {children}
      </div>
    </section>
  );
}

// The closing section on every page: the same one as the home page.
export function StartBand({ title, text }) {
  return <ClosingCta title={title} text={text} />;
}
