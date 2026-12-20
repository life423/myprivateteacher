import { useEffect, useRef, useState } from 'react';
import { ChevronDown, LogOut, PlayCircle, ShieldCheck, UserCircle } from 'lucide-react';
import { Link } from '../router.jsx';
import { signOut } from './account.js';
import { DESK, TUTOR_PAGES } from './TeacherNav.jsx';

// A tutor's picture (from Google) or the first letter of their name.
export function Avatar({ tutor, size = 32 }) {
  const initial = (tutor.name || tutor.email || '?').trim().charAt(0).toUpperCase();
  if (tutor.picture) {
    return <img src={tutor.picture} alt='' width={size} height={size} referrerPolicy='no-referrer' className='shrink-0 rounded-full' />;
  }
  return (
    <span style={{ width: size, height: size }} className='flex shrink-0 items-center justify-center rounded-full bg-violet-600 text-sm font-bold text-white'>
      {initial}
    </span>
  );
}

// The signed-in tutor's menu: who they are, every page of their desk, Start a lesson, Log out.
export default function AccountMenu({ tutor }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const buttonRef = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    const close = (event) => {
      if (!ref.current?.contains(event.target)) setOpen(false);
    };
    const escape = (event) => {
      if (event.key !== 'Escape') return;
      setOpen(false);
      buttonRef.current?.focus();
    };
    document.addEventListener('pointerdown', close);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('pointerdown', close);
      document.removeEventListener('keydown', escape);
    };
  }, [open]);
  const item = 'flex min-h-11 items-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-violet-500';
  const close = () => setOpen(false);
  return (
    <div ref={ref} className='relative'>
      <button
        ref={buttonRef}
        type='button'
        aria-haspopup='menu'
        aria-expanded={open}
        aria-label={`Account menu for ${tutor.name || tutor.email}`}
        onClick={() => setOpen((was) => !was)}
        className='flex min-h-10 items-center gap-2 rounded-full py-1 pl-1 pr-2 text-sm font-semibold text-slate-700 hover:bg-slate-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-violet-500'
      >
        <Avatar tutor={tutor} size={30} />
        <span className='max-w-[9rem] truncate'>{(tutor.name || '').split(' ')[0] || tutor.email}</span>
        <ChevronDown className={`h-4 w-4 text-slate-500 transition-transform ${open ? 'rotate-180' : ''}`} aria-hidden='true' />
      </button>
      {open && (
        <div role='menu' className='absolute right-0 top-full z-50 mt-2 max-h-[calc(100dvh-5rem)] w-64 overflow-y-auto rounded-2xl bg-white p-2 text-left shadow-xl ring-1 ring-slate-200'>
          <div className='px-3 py-2'>
            <p className='truncate font-bold text-slate-900'>{tutor.name || 'Tutor'}</p>
            <p className='truncate text-sm text-slate-500'>{tutor.email}</p>
          </div>
          <p className='px-3 pb-1 pt-2 text-xs font-semibold uppercase tracking-wide text-slate-500'>{DESK.label}</p>
          {TUTOR_PAGES.filter((page) => page.key !== 'account').map(({ to, key, label, Icon }) => (
            <Link key={key} to={to} role='menuitem' onClick={close} className={item}>
              <Icon className='h-4 w-4 text-violet-600' aria-hidden='true' />{label}
            </Link>
          ))}
          <Link to='/whiteboard/teach' role='menuitem' onClick={close} className={item}>
            <PlayCircle className='h-4 w-4 text-violet-600' aria-hidden='true' />Start a lesson
          </Link>
          <div className='my-1 border-t border-slate-100' />
          {tutor.owner && (
            <Link to='/admin' role='menuitem' onClick={close} className={item}>
              <ShieldCheck className='h-4 w-4 text-slate-500' aria-hidden='true' />Site admin
            </Link>
          )}
          <Link to='/account' role='menuitem' onClick={close} className={item}>
            <UserCircle className='h-4 w-4 text-slate-500' aria-hidden='true' />My account
          </Link>
          <button
            type='button'
            role='menuitem'
            onClick={async () => {
              setOpen(false);
              await signOut();
            }}
            className={`${item} w-full`}
          >
            <LogOut className='h-4 w-4 text-slate-500' aria-hidden='true' />Sign out
          </button>
        </div>
      )}
    </div>
  );
}
