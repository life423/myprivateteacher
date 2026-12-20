import { BookOpen, CalendarDays, FileText, Receipt, UserCircle } from 'lucide-react';
import { Link } from '../router.jsx';

const pages = [
  { to: '/lessons', key: 'lessons', label: 'Your lessons', Icon: BookOpen },
  { to: '/calendar', key: 'calendar', label: 'Calendar', Icon: CalendarDays },
  { to: '/invoices', key: 'invoices', label: 'Invoices', Icon: Receipt },
  { to: '/reports', key: 'reports', label: 'Reports', Icon: FileText },
];

// The signed-in teacher's home base (Your lessons, Calendar, Invoices, Reports), as public pages
// name it. Never "admin": that is the owner's page.
export const DESK = { to: '/lessons', label: 'My desk' };

// Every tutor page, in one place, so the home menu, the start page and the lesson all offer the same set.
export const TUTOR_PAGES = [
  { to: '/lessons', key: 'lessons', label: 'Lesson plans', detail: 'Prepare and open saved lessons', Icon: BookOpen },
  { to: '/calendar', key: 'calendar', label: 'Calendar', detail: 'Schedule lessons and students', Icon: CalendarDays },
  { to: '/invoices', key: 'invoices', label: 'Invoices', detail: 'Bill for lessons and take payments', Icon: Receipt },
  { to: '/reports', key: 'reports', label: 'Progress reports', detail: 'Write reports for families', Icon: FileText },
  { to: '/account', key: 'account', label: 'Account', detail: 'Your sign-in and settings', Icon: UserCircle },
];

export default function TeacherNav({ active }) {
  return <nav aria-label='Teacher workspace' className='mx-auto flex max-w-7xl gap-1 px-4 sm:px-6'>
    {pages.map(({ to, key, label, Icon }) => <Link key={key} to={to} aria-current={active === key ? 'page' : undefined}
      className={`inline-flex min-h-12 min-w-0 items-center justify-center gap-2 border-b-2 px-2 py-3 text-sm font-semibold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-500 sm:px-4 ${active === key ? 'border-violet-600 text-violet-700' : 'border-transparent text-slate-600 hover:border-slate-300 hover:text-slate-900'}`}>
      <Icon className='h-4 w-4 shrink-0' aria-hidden='true' /><span>{label}</span>
    </Link>)}
  </nav>;
}
