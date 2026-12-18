import { useEffect, useRef, useState } from 'react';
import { ArrowRight, BookOpen, Menu, X } from 'lucide-react';
import { Link } from '../router.jsx';
import AccountMenu from '../account/AccountMenu.jsx';
import { hasAccess, signOut, useAccount } from '../account/account.js';

// The public site's top bar, shared by the home page and the games page.
// Home: the section links scroll in place and "Join a lesson" opens the join dialog (onJoin).
// Other pages: the section links go to the home page and "Join a lesson" opens the join page.
const LINKS = [
  { href: '#features', label: 'Features' },
  { href: '#how-it-works', label: 'How it works' },
  { to: '/games', label: 'Games', id: 'games' },
  { href: '#pricing', label: 'Pricing' },
];

const modified = (event) => event.metaKey || event.ctrlKey || event.shiftKey || event.altKey;

export default function SiteHeader({ current = 'home', onJoin }) {
  const home = current === 'home';
  const [menu, setMenu] = useState(false); // the phone and tablet menu
  const { tutor } = useAccount();
  const headerRef = useRef(null);
  const menuButtonRef = useRef(null);
  const anchorTimerRef = useRef(null);
  const accountPath = tutor ? '/account' : '/login';
  const accountLabel = tutor ? 'My account' : 'Sign in';

  const showSection = (event, selector) => {
    if (!home || modified(event)) return;
    event.preventDefault();
    setMenu(false);
    window.clearTimeout(anchorTimerRef.current);
    // Let the collapsing menu settle before scrolling to the section.
    const delay = menu && !window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 220 : 0;
    anchorTimerRef.current = window.setTimeout(() => {
      const target = document.querySelector(selector);
      if (!target) return;
      if (window.location.hash !== selector) window.history.pushState(null, '', selector);
      requestAnimationFrame(() => target.scrollIntoView({ block: 'start', behavior: 'instant' }));
    }, delay);
  };
  const showJoinLesson = (event) => {
    if (!onJoin || modified(event)) return;
    event.preventDefault();
    const returnTo = menu ? menuButtonRef.current : event.currentTarget;
    setMenu(false);
    onJoin(returnTo);
  };
  useEffect(() => () => window.clearTimeout(anchorTimerRef.current), []);
  useEffect(() => {
    if (!menu) return undefined;
    const closeOutside = (event) => {
      if (!headerRef.current?.contains(event.target)) setMenu(false);
    };
    const closeWithEscape = (event) => {
      if (event.key !== 'Escape') return;
      setMenu(false);
      menuButtonRef.current?.focus();
    };
    document.addEventListener('pointerdown', closeOutside);
    document.addEventListener('keydown', closeWithEscape);
    return () => {
      document.removeEventListener('pointerdown', closeOutside);
      document.removeEventListener('keydown', closeWithEscape);
    };
  }, [menu]);

  // One nav link, for the wide bar (inline) or the menu (stacked).
  const navLink = (link, stacked) => {
    const active = link.id === current;
    const look = stacked
      ? `rounded-lg px-2 py-3 hover:bg-slate-50 ${active ? 'font-semibold text-violet-700' : ''}`
      : `inline-flex min-h-11 items-center border-b-2 ${active ? 'border-violet-600 font-semibold text-violet-700' : 'border-transparent hover:text-violet-700'}`;
    if (link.to) {
      return (
        <Link key={link.label} to={link.to} aria-current={active ? 'page' : undefined} onClick={() => setMenu(false)} className={look}>
          {link.label}
        </Link>
      );
    }
    return (
      <a key={link.label} href={home ? link.href : `/${link.href}`} onClick={(event) => showSection(event, link.href)} className={look}>
        {link.label}
      </a>
    );
  };
  const joinHref = onJoin ? '#join-lesson' : '/whiteboard';
  const JoinLink = onJoin ? 'a' : Link;
  const joinProps = onJoin ? { href: joinHref, onClick: showJoinLesson } : { to: joinHref };

  return (
    <header ref={headerRef} className='sticky top-0 z-40 border-b border-slate-200/70 bg-white/85 backdrop-blur'>
      <nav aria-label='Main navigation' className='mx-auto flex max-w-6xl items-center gap-2 px-4 py-3 sm:gap-4 sm:px-6 lg:gap-6'>
        <Link to='/' className='flex min-h-11 min-w-0 items-center gap-2 font-bold text-slate-900 lg:gap-2.5'>
          <span className='flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-violet-600 text-white sm:h-9 sm:w-9'>
            <BookOpen className='h-5 w-5' aria-hidden='true' />
          </span>
          <span className='min-w-0 text-sm leading-tight sm:text-lg'>My Private Teacher</span>
        </Link>
        <div className='hidden items-center gap-6 text-sm font-medium text-slate-600 lg:flex'>{LINKS.map((link) => navLink(link, false))}</div>
        <div className='ml-auto hidden items-center gap-3 lg:flex'>
          {tutor ? (
            <AccountMenu tutor={tutor} />
          ) : (
            <Link to='/login' className='rounded-xl px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100'>
              Sign in
            </Link>
          )}
          <JoinLink {...joinProps} className='inline-flex min-h-11 items-center rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100'>
            Join a lesson
          </JoinLink>
          {hasAccess(tutor) && (
            <Link to='/whiteboard/teach' className='inline-flex items-center gap-2 rounded-xl bg-violet-600 px-4 py-2 text-sm font-semibold text-white hover:bg-violet-700'>
              Start teaching <ArrowRight className='h-4 w-4' aria-hidden='true' />
            </Link>
          )}
        </div>
        <Link
          to={accountPath}
          className='ml-auto inline-flex min-h-11 shrink-0 items-center justify-center rounded-xl px-2 text-sm font-semibold text-violet-700 hover:bg-violet-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-600 lg:hidden'
        >
          {accountLabel}
        </Link>
        <button
          ref={menuButtonRef}
          type='button'
          onClick={() => setMenu((was) => !was)}
          aria-expanded={menu}
          aria-controls='mobile-navigation'
          aria-label={menu ? 'Close menu' : 'Open menu'}
          className='inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-slate-700 hover:bg-slate-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-600 lg:hidden'
        >
          {menu ? <X className='h-6 w-6' aria-hidden='true' /> : <Menu className='h-6 w-6' aria-hidden='true' />}
        </button>
      </nav>
      <div
        id='mobile-navigation'
        aria-hidden={!menu}
        inert={!menu ? '' : undefined}
        className={`grid transition-[grid-template-rows,opacity] duration-200 ease-out motion-reduce:transition-none lg:hidden ${menu ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'}`}
      >
        <div className='min-h-0 overflow-hidden'>
          <div className='max-h-[calc(100dvh-4.5rem)] overflow-y-auto border-t border-slate-200 bg-white px-4 pb-5 pt-2'>
            <div className='flex flex-col text-base font-medium text-slate-700'>{LINKS.map((link) => navLink(link, true))}</div>
            <div className='mt-3 grid gap-2'>
              {tutor ? (
                <button
                  type='button'
                  onClick={() => {
                    setMenu(false);
                    signOut();
                  }}
                  className='rounded-xl px-4 py-3 text-center font-semibold text-slate-700 hover:bg-slate-50'
                >
                  Log out ({tutor.name || tutor.email})
                </button>
              ) : (
                <Link to='/login' className='rounded-xl px-4 py-3 text-center font-semibold text-slate-700 hover:bg-slate-50'>
                  Sign in
                </Link>
              )}
              <JoinLink {...joinProps} className='rounded-xl border border-slate-300 px-4 py-3 text-center font-semibold text-slate-700'>
                Join a lesson
              </JoinLink>
              {hasAccess(tutor) && (
                <Link to='/whiteboard/teach' className='flex items-center justify-center gap-2 rounded-xl bg-violet-600 px-4 py-3 font-semibold text-white'>
                  Start teaching <ArrowRight className='h-4 w-4' aria-hidden='true' />
                </Link>
              )}
            </div>
          </div>
        </div>
      </div>
    </header>
  );
}
