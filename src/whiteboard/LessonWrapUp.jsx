import { useEffect, useRef, useState } from 'react';
import { ArrowRight, CalendarDays, BookOpen } from 'lucide-react';
import { Link, navigate } from '../router.jsx';
import SiteHeader from '../landing/SiteHeader.jsx';
import { buttonClass, focusRing } from '../landing/ui.js';
import { saveTeachingSession } from './teachingSession.js';
import { clearLessonSummary, forgetLessonStudent, lessonLength, loadLessonSummary, saveLessonSummary } from './lessonSummary.js';
import { saveLessonNote } from './lessonNotesApi.js';
import { useAccount } from '../account/account.js';

const clock = (time) => new Date(time).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
const listOf = (items) => (items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items.at(-1)}`);
const dots = { backgroundImage: 'radial-gradient(#e9e4d8 1px, transparent 1.2px)', backgroundSize: '22px 22px' };
const card = 'rounded-[20px] border border-paper-edge bg-white';
const nextLink = `flex min-h-[52px] items-center justify-between gap-3 rounded-[14px] border border-paper-edge bg-white px-4 font-semibold text-ink hover:border-slate-400 ${focusRing}`;

const NOTE_MAX = 2000;

// A private note about the lesson, saved to the tutor's account as they type.
function NoteCard({ summary }) {
  const { loading, tutor } = useAccount();
  const [text, setText] = useState(summary.note || '');
  const [state, setState] = useState(summary.note ? 'saved' : 'idle'); // idle | saving | saved | error
  const latest = useRef(text), sent = useRef(summary.note || ''), timer = useRef(null);
  const payload = (note) => ({ note, student: summary.student, lessonTitle: summary.lesson?.title || null, startedAt: summary.startedAt, endedAt: summary.endedAt, games: summary.games });
  const flush = async (options) => {
    clearTimeout(timer.current); timer.current = null;
    const note = latest.current;
    if (!summary.id || note === sent.current) return;
    setState('saving');
    try {
      await saveLessonNote(summary.id, payload(note), options);
      sent.current = note;
      if (latest.current === note) setState(note.trim() ? 'saved' : 'idle');
    } catch { setState('error'); }
  };
  // Leaving the page before the pause still saves what was typed.
  useEffect(() => () => { if (timer.current) flush({ keepalive: true }); }, []);
  const change = (value) => {
    latest.current = value; setText(value);
    saveLessonSummary(sessionStorage, { ...summary, note: value });
    clearTimeout(timer.current);
    timer.current = setTimeout(flush, 800);
  };
  if (loading) return null;
  return (
    <section className={`${card} flex min-w-0 flex-col gap-2.5 px-6 py-5`} aria-labelledby='note-title'>
      <h2 id='note-title' className='font-head text-lg font-semibold'>Private note <span className='font-sans text-sm font-medium text-slate-500'>Only you see this</span></h2>
      {tutor && summary.id ? (
        <>
          <label htmlFor='lesson-note' className='sr-only'>Private note about this lesson</label>
          <textarea id='lesson-note' rows={4} maxLength={NOTE_MAX} value={text} onChange={(event) => change(event.target.value)} onBlur={() => flush()}
            placeholder='What went well, what to try next time…'
            className='w-full resize-y rounded-xl border border-slate-300 px-3 py-2.5 text-base leading-relaxed text-ink placeholder:text-slate-400 focus:border-violet-500 focus:outline focus:outline-2 focus:outline-violet-200' />
          <p aria-live='polite' className={`text-sm ${state === 'error' ? 'font-semibold text-rose-700' : state === 'saved' ? 'text-good' : 'text-slate-500'}`}>
            {state === 'saving' ? 'Saving…' : state === 'saved' ? 'Saved. Your recent notes are on your start page.' : state === 'error' ? <>Couldn’t save the note. <button type='button' onClick={() => { sent.current = null; flush(); }} className='underline underline-offset-2'>Try again</button></> : 'Saved to your account as you type.'}
          </p>
        </>
      ) : (
        <p className='text-slate-600'><Link to='/login' className='font-semibold text-ink underline decoration-slate-300 underline-offset-4 hover:decoration-ink'>Sign in</Link> to keep private notes from your lessons.</p>
      )}
    </section>
  );
}

// The tutor's screen after End lesson: how it went, and what to do next.
export default function LessonWrapUp() {
  const [summary] = useState(() => loadLessonSummary(sessionStorage));
  const heading = useRef(null);
  useEffect(() => { heading.current?.focus({ preventScroll: true }); }, []);

  const teachAgain = () => {
    if (summary?.code && summary.key) saveTeachingSession(sessionStorage, { code: summary.code, key: summary.key });
    clearLessonSummary(sessionStorage);
    navigate('/whiteboard/teach');
  };
  const newStudent = () => {
    forgetLessonStudent(sessionStorage);
    clearLessonSummary(sessionStorage);
    navigate('/whiteboard/teach');
  };

  const length = summary && lessonLength(summary.startedAt, summary.endedAt);
  const rows = summary ? [
    summary.lesson && ['Lesson plan', summary.lesson.total ? `${summary.lesson.title} · ${Math.min(summary.lesson.reached, summary.lesson.total)} of ${summary.lesson.total} steps` : summary.lesson.title],
    ['Games', summary.games.length ? listOf(summary.games) : 'None this time'],
    ['Pictures and worksheets', summary.pictures ? String(summary.pictures) : 'None this time'],
  ].filter(Boolean) : [];
  const canReuse = Boolean(summary?.code && summary.key);
  const who = summary?.student;

  return (
    <div className='min-h-dvh bg-paper text-ink' style={dots}>
      <SiteHeader current='lesson' />
      <main className='mx-auto grid max-w-6xl gap-7 px-4 py-10 sm:px-6 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] lg:py-14'>
        {summary ? (
          <>
            <div className='lg:col-span-2'>
                <p className='text-sm font-semibold text-good'>Lesson finished</p>
                <h1 ref={heading} tabIndex={-1} className='mt-1.5 font-head text-title font-bold focus:outline-none'>
                  {who ? `Nice work with ${who}` : 'Nice work today'}
                </h1>
                <p className='mt-2.5 text-lg text-slate-600'>
                  {[length, summary.startedAt && `${clock(summary.startedAt)} to ${clock(summary.endedAt)}`].filter(Boolean).join(' · ') || `Ended at ${clock(summary.endedAt)}`}
                </p>
            </div>
            <div className='order-1 flex min-w-0 flex-col gap-5 lg:order-none'>
            <section className={`${card} px-6 py-5`} aria-labelledby='used-title'>
                <h2 id='used-title' className='font-head text-lg font-semibold'>What you used</h2>
                <dl className='mt-2'>
                  {rows.map(([label, value]) => (
                    <div key={label} className='flex flex-col gap-0.5 border-t border-[#f1ece2] py-3 sm:flex-row sm:justify-between sm:gap-4'>
                      <dt className='text-sm text-slate-600 sm:text-base'>{label}</dt>
                      <dd className='font-semibold sm:text-right'>{value}</dd>
                    </div>
                  ))}
                </dl>
            </section>
            <NoteCard summary={summary} />
            </div>
            <aside className='flex min-w-0 flex-col gap-4' aria-label='What next'>
              <div className='flex flex-col gap-3.5 rounded-[20px] bg-deep p-6 text-white'>
                <h2 className='font-head text-xl font-semibold'>Teach again</h2>
                <p className='leading-relaxed text-deep-text'>
                  {canReuse
                    ? `Same code${who ? `, same student. ${who}` : '. Your student'} can keep their screen open: they go back in the moment you start.`
                    : 'Open a new board and share its code.'}
                </p>
                {canReuse && (
                  <p className='flex justify-center gap-2 py-1.5' aria-label={`Code ${summary.code.split('').join(' ')}`}>
                    {summary.code.split('').map((digit, index) => (
                      <span key={index} aria-hidden='true' className='grid h-[60px] w-[52px] place-items-center rounded-xl bg-white font-head text-3xl font-bold text-ink'>{digit}</span>
                    ))}
                  </p>
                )}
                <button type='button' onClick={canReuse ? teachAgain : newStudent} className={`${buttonClass('primary')} w-full`}>
                  {canReuse ? (who ? `Start another lesson with ${who}` : 'Start another lesson') : 'Start a lesson'}
                </button>
                {canReuse && (
                  <button type='button' onClick={newStudent} className={`min-h-11 rounded-[14px] border border-[#4c3d7a] px-4 text-sm font-semibold text-deep-text hover:border-deep-muted hover:text-white ${focusRing}`}>
                    New student, new code
                  </button>
                )}
              </div>
              <Link to='/lessons' className={nextLink}><span className='flex items-center gap-2'><BookOpen className='h-5 w-5 text-slate-500' aria-hidden='true' />Prepare the next lesson</span><ArrowRight className='h-4 w-4' aria-hidden='true' /></Link>
              <Link to='/calendar' className={nextLink}><span className='flex items-center gap-2'><CalendarDays className='h-5 w-5 text-slate-500' aria-hidden='true' />Calendar</span><ArrowRight className='h-4 w-4' aria-hidden='true' /></Link>
            </aside>
          </>
        ) : (
          <section className={`${card} mx-auto flex w-full max-w-lg flex-col items-center gap-4 p-8 text-center lg:col-span-2`}>
            <h1 ref={heading} tabIndex={-1} className='font-head text-card font-bold focus:outline-none'>No lesson just ended</h1>
            <p className='text-slate-600'>The lesson summary stays in the tab you taught in.</p>
            <Link to='/whiteboard/teach' className={buttonClass('primary')}>Start a lesson</Link>
          </section>
        )}
      </main>
    </div>
  );
}
