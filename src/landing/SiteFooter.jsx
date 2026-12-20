import { ArrowUp, BookOpen } from 'lucide-react';
import { Link } from '../router.jsx';
import { LEGAL } from '../legal/facts.js';

// The site footer: the brand, three small groups of links, and a closing line.
// Phones: Product and Lessons share a row; Company spans the width below them.
// Tablets: three columns under the brand.
// Desktop: the brand beside the three groups.
const GROUPS = [
  {
    title: 'Tools',
    links: [
      ['Sound boxes', '/sound-boxes'],
      ['Letter tiles', '/letter-tiles'],
      ['Mouth pictures', '/mouth-pictures'],
      ['Phonics whiteboard', '/phonics-whiteboard'],
      ['Reading games', '/games'],
      ['Free printables', '/resources'],
    ],
  },
  {
    title: 'Lessons',
    links: [
      ['Join a lesson', '/whiteboard'],
      ['Start teaching', '/whiteboard/teach'],
      ['Sign in', '/login'],
    ],
  },
  {
    title: 'Company',
    links: [
      ['How it works', '/how-it-works'],
      ['About', '/about'],
      ['Terms of Service', '/terms'],
      ['Privacy Policy', '/privacy'],
      ['Contact', `mailto:${LEGAL.email}`],
    ],
  },
];

// Touch screens keep 44px rows for tapping; mouse screens get a tighter list.
const LINK = 'inline-flex min-h-11 min-w-11 max-w-full items-center rounded text-sm text-slate-600 hover:text-ink [@media(pointer:fine)]:min-h-8 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-600';

function FooterLink({ to, children }) {
  // Section links and email go through the browser; pages through the app's router.
  if (to.startsWith('/#') || to.startsWith('mailto:')) {
    return (
      <a href={to} className={LINK}>
        {children}
      </a>
    );
  }
  return (
    <Link to={to} className={LINK}>
      {children}
    </Link>
  );
}

export default function SiteFooter() {
  return (
    <footer className='border-t border-slate-200 bg-white'>
      <div className='mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-12 lg:py-14'>
        <div className='grid gap-8 sm:gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)] lg:gap-16'>
          <div className='max-w-xs'>
            <Link to='/' className='inline-flex min-h-11 items-center gap-2.5 font-head text-lg font-semibold tracking-tight text-ink'>
              <span className='flex h-9 w-9 items-center justify-center rounded-[10px] bg-violet-600 text-white'>
                <BookOpen className='h-5 w-5' aria-hidden='true' />
              </span>
              {LEGAL.service}
            </Link>
            <p className='mt-2 text-sm leading-6 text-slate-600'>An online whiteboard for Orton-Gillingham and structured literacy tutoring.</p>
          </div>
          <nav aria-label='Footer' className='grid grid-cols-2 gap-x-6 gap-y-5 sm:grid-cols-3 sm:gap-y-8'>
            {GROUPS.map((group) => (
              <div key={group.title} className={group.title === 'Company' ? 'col-span-2 sm:col-span-1' : ''}>
                <h2 className='text-sm font-semibold text-ink'>{group.title}</h2>
                <ul className={`mt-2 ${group.title === 'Company' ? 'grid grid-cols-3 gap-x-3 sm:block' : ''} sm:mt-3`}>
                  {group.links.map(([label, to]) => (
                    <li key={label} className='flex'>
                      <FooterLink to={to}>{label}</FooterLink>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </nav>
        </div>
        <div className='mt-6 flex flex-wrap items-center justify-between gap-x-2 gap-y-1 border-t border-slate-200 pt-4 text-sm text-slate-500 sm:mt-10 sm:pt-6'>
          <p className='text-xs sm:text-sm'>
            © {new Date().getFullYear()} {LEGAL.operator}. All rights reserved.
          </p>
          <button
            type='button'
            onClick={() => window.scrollTo({ top: 0, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })}
            className='inline-flex min-h-11 min-w-11 items-center gap-1.5 rounded font-semibold text-slate-600 hover:text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-600'
          >
            <ArrowUp className='h-4 w-4' aria-hidden='true' />
            Back to top
          </button>
        </div>
      </div>
    </footer>
  );
}
