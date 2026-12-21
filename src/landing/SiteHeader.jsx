import { useEffect, useRef, useState } from 'react';
import { ArrowRight, BookOpen, ChevronRight, KeyRound, LogOut, Menu, ShieldCheck, X } from 'lucide-react';
import { Link } from '../router.jsx';
import AccountMenu, { Avatar } from '../account/AccountMenu.jsx';
import { DESK, TUTOR_PAGES } from '../account/TeacherNav.jsx';
import { hasAccess, signOut, useAccount } from '../account/account.js';
import { buttonClass, focusRing, studentButton } from './ui.js';

// The public site's top bar, shared by every public page. Each link is a page of its own.
// Home: "I'm a student" opens the join dialog (onJoin). Other pages: it opens the join page.
const LINKS = [
  { to: '/tools', label: 'Tools', id: 'tools' },
  { to: '/games', label: 'Games', id: 'games' },
  { to: '/resources', label: 'Resources', id: 'resources' },
  { to: '/how-it-works', label: 'How it works', id: 'how-it-works' },
  { to: '/about', label: 'About', id: 'about' },
];

const modified = (event) => event.metaKey || event.ctrlKey || event.shiftKey || event.altKey;

export default function SiteHeader({ current = 'home', onJoin }) {
  const [menu, setMenu] = useState(false); // the menu below 1280px wide (phones, tablets, laptops)
  const { tutor } = useAccount();
  const headerRef = useRef(null);
  // The wide bar shows only the public pages. Signed in, the desk lives in the account menu (wide
  // screens) or its own group in the phone and tablet menu, so the bar stays uncrowded.
  const links = LINKS;
  const menuButtonRef = useRef(null);
  const panelRef = useRef(null);
  const [menuTop, setMenuTop] = useState(72); // the header's height: the menu fills the screen below it
  // The desk group in the menu: every tutor page but Account (the name row at the top opens it).
  const deskPages = [
    ...TUTOR_PAGES.filter((page) => page.key !== 'account'),
    ...(tutor?.owner ? [{ to: '/admin', key: 'admin', label: 'Site admin', Icon: ShieldCheck }] : []),
  ];
  // Sign in and Log out at the foot of the menu: purple outline and text, so the eye finds them,
  // while the solid purple stays for the one main action on the page.
  const menuAccountButton = `flex min-h-12 w-full items-center justify-center gap-2 rounded-[14px] border-2 border-violet-600 bg-white px-4 font-semibold text-violet-700 transition-colors hover:bg-violet-50 active:bg-violet-100 ${focusRing}`;
  const groupLabel = 'mx-1 mb-1.5 mt-5 text-sm font-semibold text-slate-500';
  
  const showJoinLesson = (event) => {
    if (!onJoin || modified(event)) return;
    event.preventDefault();
    const returnTo = menu ? menuButtonRef.current : event.currentTarget;
    setMenu(false);
    onJoin(returnTo);
  };
  useEffect(() => {
    if (!menu) return undefined;
    // The header's blur makes it the frame for the menu, so the menu hangs from its bottom edge
    // and fills the rest of the screen.
    const place = () => setMenuTop(headerRef.current?.offsetHeight ?? 0);
    place();
    window.addEventListener('resize', place);
    const root = document.documentElement;
    const was = root.style.overflow;
    root.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('resize', place);
      root.style.overflow = was;
    };
  }, [menu]);
  useEffect(() => {
    if (!menu) return undefined;
    const closeOutside = (event) => {
      if (!headerRef.current?.contains(event.target)) setMenu(false);
    };
    const closeWithEscape = (event) => {
      // Tab stays inside the open menu: the menu button and the panel's links, round and round.
      if (event.key === 'Tab') {
        const items = [menuButtonRef.current, ...(panelRef.current?.querySelectorAll('a[href], button') ?? [])].filter(Boolean);
        const at = items.indexOf(document.activeElement);
        const next = event.shiftKey ? (at <= 0 ? items.length - 1 : at - 1) : (at === -1 || at === items.length - 1 ? 0 : at + 1);
        event.preventDefault();
        items[next]?.focus();
        return;
      }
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
      ? `flex min-h-12 items-center rounded-xl px-3 text-base hover:bg-slate-50 ${active ? 'bg-slate-50 font-bold text-ink' : 'font-medium text-slate-700'} ${focusRing}`
      : `inline-flex min-h-11 items-center whitespace-nowrap border-b-2 ${active ? 'border-ink font-semibold text-ink' : 'border-transparent hover:text-ink'} ${focusRing}`;
    return (
      <Link key={link.label} to={link.to} aria-current={active ? 'page' : undefined} onClick={() => setMenu(false)} className={look}>
        {link.label}
      </Link>
    );
  };
  const joinHref = onJoin ? '#join-lesson' : '/whiteboard';
  const JoinLink = onJoin ? 'a' : Link;
  const joinProps = onJoin ? { href: joinHref, onClick: showJoinLesson } : { to: joinHref };

  return (
    <header ref={headerRef} className='sticky top-0 z-40 border-b border-slate-200 bg-white/90 backdrop-blur'>
      <nav aria-label='Main navigation' className='mx-auto flex max-w-7xl items-center gap-2 px-4 py-3 sm:gap-4 sm:px-6 lg:gap-6'>
        <Link to='/' className='flex min-h-11 min-w-0 items-center gap-2 font-bold text-slate-900 lg:gap-2.5'>
          <span className='flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] bg-violet-600 text-white sm:h-9 sm:w-9'>
            <BookOpen className='h-5 w-5' aria-hidden='true' />
          </span>
          {/* Phones, signed out: the name takes two lines so it fits beside I'm a student; the smallest hide it. */}
          <span className={`whitespace-nowrap font-head text-base font-semibold leading-tight tracking-tight sm:text-lg ${tutor ? '' : 'max-[439px]:text-sm max-[439px]:leading-[1.15] max-[349px]:sr-only'}`}>
            My Private {!tutor && <br className='min-[440px]:hidden' />}Teacher
          </span>
        </Link>
        <div className='hidden items-center gap-4 text-sm xl:gap-6 font-medium text-slate-600 xl:flex'>{links.map((link) => navLink(link, false))}</div>
        {/* Wide screens: Sign in, Join a lesson, and one primary button for the main action. */}
        <div className='ml-auto hidden items-center gap-2 xl:flex'>
          {tutor ? (
            <AccountMenu tutor={tutor} />
          ) : (
            <Link to='/login' className={`inline-flex min-h-10 items-center whitespace-nowrap rounded-xl px-3 text-sm font-semibold text-ink hover:bg-slate-100 ${focusRing}`}>
              Sign in
            </Link>
          )}
          {/* Signed-in teachers don't need the students' way in, so it steps aside for them. */}
          {!tutor && (
            <JoinLink {...joinProps} className={`${studentButton} student-shimmer`} aria-label="I'm a student: join a lesson">
              <KeyRound className='h-4 w-4 shrink-0' aria-hidden='true' /> I'm a student
            </JoinLink>
          )}
          {hasAccess(tutor) ? (
            <Link to='/whiteboard/teach' className={buttonClass('primary', 'sm')}>
              Start teaching <ArrowRight className='h-4 w-4' aria-hidden='true' />
            </Link>
          ) : (
            <Link to='/whiteboard/teach' className={buttonClass('primary', 'sm')}>
              Start teaching free
            </Link>
          )}
        </div>
        {/* Below 1280px wide (phones, tablets, laptops): a Join button for students, and the menu for everything else. */}
        {!tutor && (
          <JoinLink {...joinProps} className={`${studentButton} student-shimmer ml-auto shrink-0 xl:hidden`} aria-label="I'm a student: join a lesson">
            <KeyRound className='h-4 w-4 shrink-0' aria-hidden='true' /> I'm a student
          </JoinLink>
        )}
        <button
          ref={menuButtonRef}
          type='button'
          onClick={() => setMenu((was) => !was)}
          aria-expanded={menu}
          aria-controls='mobile-navigation'
          aria-label={menu ? 'Close menu' : 'Open menu'}
          className={`inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-ink hover:bg-slate-100 xl:hidden ${tutor ? 'ml-auto' : ''} ${focusRing}`}
        >
          {menu ? <X className='h-6 w-6' aria-hidden='true' /> : <Menu className='h-6 w-6' aria-hidden='true' />}
        </button>
      </nav>
      {/* Below 1280px wide (phones, tablets, laptops): one sheet with two groups. Signed in, the teacher's desk comes first under
          who is signed in, then the public pages as quieter rows, then a quiet Log out at the bottom.
          Phones get the full width; tablets get a side panel (at most 24rem) over the dimmed page. */}
      <div
        id='mobile-navigation'
        aria-hidden={!menu}
        inert={!menu ? '' : undefined}
        style={{ height: `calc(100dvh - ${menuTop}px)` }}
        className={`absolute inset-x-0 top-full overflow-hidden transition-[opacity,visibility] duration-300 ease-out motion-reduce:transition-none xl:hidden ${menu ? 'visible opacity-100' : 'invisible opacity-0'}`}
      >
        <div aria-hidden='true' onClick={() => setMenu(false)} className='absolute inset-0 bg-ink/40' />
        <div
          ref={panelRef}
          className={`absolute inset-y-0 right-0 flex w-full flex-col border-t border-slate-200 bg-white transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none sm:w-[min(24rem,100%)] sm:border-l sm:shadow-2xl ${menu ? 'translate-x-0 translate-y-0' : '-translate-y-3 sm:translate-x-full sm:translate-y-0'}`}
        >
          <div className='min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-4 pt-3'>
            {tutor ? (
              <>
                <Link to='/account' onClick={() => setMenu(false)} className={`flex items-center gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-3 text-ink hover:border-violet-300 ${focusRing}`}>
                  <Avatar tutor={tutor} size={40} />
                  <span className='flex min-w-0 flex-1 flex-col'>
                    <span className='truncate font-bold'>{tutor.name || tutor.email}</span>
                    <span className='truncate text-sm text-slate-500'>Account and settings</span>
                  </span>
                  <ChevronRight className='h-5 w-5 shrink-0 text-slate-400' aria-hidden='true' />
                </Link>
                <p className={groupLabel}>{DESK.label}</p>
                <div className='flex flex-col'>
                  {deskPages.map(({ to, key, label, Icon }) => (
                    <Link key={key} to={to} onClick={() => setMenu(false)} className={`flex min-h-12 items-center gap-3 rounded-xl px-3 text-base font-semibold text-ink hover:bg-slate-50 ${focusRing}`}>
                      <span className='flex h-8 w-8 shrink-0 items-center justify-center rounded-[9px] bg-tint'>
                        <Icon className='h-[18px] w-[18px] text-violet-600' aria-hidden='true' />
                      </span>
                      {label}
                    </Link>
                  ))}
                </div>
                <p className={groupLabel}>Explore</p>
              </>
            ) : null}
            <div className='flex flex-col'>{LINKS.map((link) => navLink(link, true))}</div>
            {!tutor && (
              <div className='mt-5 rounded-2xl bg-tint p-4'>
                <p className='font-bold text-ink'>Teaching with us?</p>
                <p className='mt-1 text-sm text-slate-600'>Sign in with Google to open your desk: lesson plans, calendar, invoices and reports.</p>
              </div>
            )}
          </div>
          <div className='border-t border-slate-200 px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3'>
            {tutor ? (
              <button
                type='button'
                onClick={() => {
                  setMenu(false);
                  signOut();
                }}
                className={menuAccountButton}
              >
                <LogOut className='h-[18px] w-[18px]' aria-hidden='true' /> Log out
              </button>
            ) : (
              <Link to='/login' onClick={() => setMenu(false)} className={menuAccountButton}>
                Sign in
              </Link>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
