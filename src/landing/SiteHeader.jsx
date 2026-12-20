import { useEffect, useRef, useState } from 'react';
import { ArrowRight, BookOpen, KeyRound, LayoutDashboard, Menu, PlayCircle, X } from 'lucide-react';
import { Link } from '../router.jsx';
import AccountMenu, { Avatar } from '../account/AccountMenu.jsx';
import { DESK, TUTOR_PAGES } from '../account/TeacherNav.jsx';
import { signOut, useAccount } from '../account/account.js';
import { buttonClass, focusRing, studentButton } from './ui.js';

// The public site's top bar, shared by every public page. Each link is a page of its own.
// Home: "I'm a student" opens the join dialog (onJoin). Other pages: it opens the join page.
const LINKS = [
  { to: '/tools', label: 'Tools', id: 'tools' },
  { to: '/games', label: 'Games', id: 'games' },
  { to: '/how-it-works', label: 'How it works', id: 'how-it-works' },
  { to: '/about', label: 'About', id: 'about' },
];

const modified = (event) => event.metaKey || event.ctrlKey || event.shiftKey || event.altKey;

export default function SiteHeader({ current = 'home', onJoin }) {
  const [menu, setMenu] = useState(false); // the phone and tablet menu
  const { tutor } = useAccount();
  const headerRef = useRef(null);
  const menuButtonRef = useRef(null);
  
  const showJoinLesson = (event) => {
    if (!onJoin || modified(event)) return;
    event.preventDefault();
    const returnTo = menu ? menuButtonRef.current : event.currentTarget;
    setMenu(false);
    onJoin(returnTo);
  };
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
      ? `rounded-lg px-2 py-3 hover:bg-slate-50 ${active ? 'font-semibold text-ink' : ''} ${focusRing}`
      : `inline-flex min-h-11 items-center border-b-2 ${active ? 'border-ink font-semibold text-ink' : 'border-transparent hover:text-ink'} ${focusRing}`;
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
      <nav aria-label='Main navigation' className='mx-auto flex max-w-6xl items-center gap-2 px-4 py-3 sm:gap-4 sm:px-6 lg:gap-6'>
        <Link to='/' className='flex min-h-11 min-w-0 items-center gap-2 font-bold text-slate-900 lg:gap-2.5'>
          <span className='flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] bg-violet-600 text-white sm:h-9 sm:w-9'>
            <BookOpen className='h-5 w-5' aria-hidden='true' />
          </span>
          <span className='min-w-0 font-head text-base font-semibold leading-tight tracking-tight max-[389px]:sr-only sm:text-lg'>My Private Teacher</span>
        </Link>
        <div className='hidden items-center gap-6 text-sm font-medium text-slate-600 lg:flex'>{LINKS.map((link) => navLink(link, false))}</div>
        {/* Wide screens. Signed out: Sign in, Join a lesson, Start teaching free. Signed in: the
            account menu, Join a lesson, and the way back to their desk as the one primary button. */}
        <div className='ml-auto hidden items-center gap-2 lg:flex'>
          {tutor ? (
            <AccountMenu tutor={tutor} />
          ) : (
            <Link to='/login' className={`inline-flex min-h-10 items-center rounded-xl px-3 text-sm font-semibold text-ink hover:bg-slate-100 ${focusRing}`}>
              Sign in
            </Link>
          )}
          <JoinLink {...joinProps} className={`${studentButton} student-shimmer`} aria-label="I'm a student: join a lesson">
            <KeyRound className='h-4 w-4 shrink-0' aria-hidden='true' /> I'm a student
          </JoinLink>
          {tutor ? (
            <Link to={DESK.to} data-desk-link className={buttonClass('primary', 'sm')}>
              <LayoutDashboard className='h-4 w-4' aria-hidden='true' /> {DESK.label}
            </Link>
          ) : (
            <Link to='/whiteboard/teach' className={buttonClass('primary', 'sm')}>
              Start teaching free
            </Link>
          )}
        </div>
        {/* Phones and tablets: students get the Join button; a signed-in tutor gets their desk
            instead (Join moves into the menu). The menu holds everything else. */}
        {tutor ? (
          <Link to={DESK.to} data-desk-link className={`${buttonClass('primary', 'sm')} ml-auto shrink-0 lg:hidden`}>
            <LayoutDashboard className='h-4 w-4' aria-hidden='true' /> {DESK.label}
          </Link>
        ) : (
          <JoinLink {...joinProps} className={`${studentButton} student-shimmer ml-auto shrink-0 lg:hidden`} aria-label="I'm a student: join a lesson">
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
          className={`inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-ink hover:bg-slate-100 lg:hidden ${focusRing}`}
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
                <>
                  <div className='flex items-center gap-3 border-t border-slate-200 px-2 pb-1 pt-4'>
                    <Avatar tutor={tutor} size={36} />
                    <div className='min-w-0'>
                      <p className='truncate font-bold text-slate-900'>{tutor.name || 'Tutor'}</p>
                      <p className='truncate text-sm text-slate-500'>{DESK.label}: your lessons, calendar, invoices and reports</p>
                    </div>
                  </div>
                  <div className='grid grid-cols-2 gap-2'>
                    {TUTOR_PAGES.map(({ to, key, label, Icon }) => (
                      <Link key={key} to={to} onClick={() => setMenu(false)} className={`flex min-h-11 items-center gap-2 rounded-xl border border-slate-200 px-3 py-2 font-semibold text-ink hover:border-violet-300 hover:bg-violet-50 ${focusRing}`}>
                        <Icon className='h-4 w-4 shrink-0 text-violet-600' aria-hidden='true' />{label}
                      </Link>
                    ))}
                    <Link to='/whiteboard/teach' onClick={() => setMenu(false)} className={`flex min-h-11 items-center gap-2 rounded-xl border border-slate-200 px-3 py-2 font-semibold text-ink hover:border-violet-300 hover:bg-violet-50 ${focusRing}`}>
                      <PlayCircle className='h-4 w-4 shrink-0 text-violet-600' aria-hidden='true' />Start a lesson
                    </Link>
                  </div>
                  <JoinLink {...joinProps} className={`${studentButton} mt-1 w-full`} aria-label="I'm a student: join a lesson">
                    <KeyRound className='h-4 w-4 shrink-0' aria-hidden='true' /> I'm a student
                  </JoinLink>
                  <button
                    type='button'
                    onClick={() => {
                      setMenu(false);
                      signOut();
                    }}
                    className={`rounded-xl px-4 py-3 text-center font-semibold text-slate-700 hover:bg-slate-50 ${focusRing}`}
                  >
                    Sign out ({tutor.name || tutor.email})
                  </button>
                </>
              ) : (
                <>
                  <Link to='/login' className='rounded-xl px-4 py-3 text-center font-semibold text-ink hover:bg-slate-50'>
                    Sign in
                  </Link>
                  <Link to='/whiteboard/teach' className={buttonClass('primary')}>
                    Start teaching free <ArrowRight className='h-4 w-4' aria-hidden='true' />
                  </Link>
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    </header>
  );
}
