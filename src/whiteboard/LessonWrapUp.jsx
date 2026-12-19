import { useEffect, useRef, useState } from 'react';
import { ArrowRight, CalendarDays, BookOpen, FileText } from 'lucide-react';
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

const SOUND_STATES = [['new', 'New'], ['working', 'Working on'], ['secure', 'Secure']];
const soundTone = { new: 'border-sky-500 bg-sky-50 text-sky-800', working: 'border-amber-500 bg-amber-50 text-amber-900', secure: 'border-emerald-600 bg-emerald-50 text-emerald-800' };

// A private note about the lesson, saved to the tutor's account as they type.
function NoteCard({ summary }) {
  const { loading, tutor } = useAccount();
  const [text, setText] = useState(summary.note || '');
  const [sounds, setSounds] = useState(summary.sounds || []);
  const [newSound, setNewSound] = useState('');
  const [state, setState] = useState(summary.note || summary.sounds?.length ? 'saved' : 'idle'); // idle | saving | saved | error
  const key = (note, marks) => JSON.stringify([note, marks]);
  const latest = useRef({ note: text, sounds }), sent = useRef(key(summary.note || '', summary.sounds || [])), timer = useRef(null);
  const payload = ({ note, sounds: marks }) => ({ note, sounds: marks, student: summary.student, lessonTitle: summary.lesson?.title || null, startedAt: summary.startedAt, endedAt: summary.endedAt, games: summary.games });
  const flush = async (options) => {
    clearTimeout(timer.current); timer.current = null;
    const current = latest.current, currentKey = key(current.note, current.sounds);
    if (!summary.id || currentKey === sent.current) return;
    setState('saving');
    try {
      await saveLessonNote(summary.id, payload(current), options);
      sent.current = currentKey;
      if (key(latest.current.note, latest.current.sounds) === currentKey) setState(current.note.trim() || current.sounds.length ? 'saved' : 'idle');
    } catch { setState('error'); }
  };
  // Leaving the page before the pause still saves what was typed.
  useEffect(() => () => { if (timer.current) flush({ keepalive: true }); }, []);
  const update = (next) => {
    latest.current = { ...latest.current, ...next };
    if ('note' in next) setText(next.note);
    if ('sounds' in next) setSounds(next.sounds);
    saveLessonSummary(sessionStorage, { ...summary, note: latest.current.note, sounds: latest.current.sounds });
    clearTimeout(timer.current);
    timer.current = setTimeout(flush, 800);
  };
  const change = (value) => update({ note: value });
  const addSound = () => {
    const sound = newSound.trim().toLowerCase().slice(0, 12);
    setNewSound('');
    if (!sound || sounds.some((item) => item.sound === sound) || sounds.length >= 20) return;
    update({ sounds: [...sounds, { sound, status: 'working' }] });
  };
  const setStatus = (sound, status) => update({ sounds: sounds.map((item) => (item.sound === sound ? { ...item, status } : item)) });
  const removeSound = (sound) => update({ sounds: sounds.filter((item) => item.sound !== sound) });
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
          <div className='mt-1 flex flex-col gap-2'>
            <h3 className='text-sm font-semibold text-slate-700'>Sounds <span className='font-normal text-slate-500'>Mark each one for progress reports</span></h3>
            {sounds.length > 0 && <ul className='flex flex-col gap-1.5'>{sounds.map(({ sound, status }) => (
              <li key={sound} className='flex flex-wrap items-center gap-1.5'>
                <span className='min-w-12 font-semibold'>{sound}</span>
                {SOUND_STATES.map(([id, name]) => <button key={id} type='button' aria-pressed={status === id} onClick={() => setStatus(sound, id)} className={`min-h-9 rounded-full border px-2.5 text-sm font-semibold ${status === id ? soundTone[id] : 'border-slate-300 text-slate-600 hover:border-slate-400'} ${focusRing}`}>{name}</button>)}
                <button type='button' onClick={() => removeSound(sound)} aria-label={`Remove ${sound}`} className={`min-h-9 rounded-full px-2 text-sm text-slate-500 hover:text-ink ${focusRing}`}>Remove</button>
              </li>))}</ul>}
            <div className='flex gap-2'>
              <input aria-label='Add a sound' value={newSound} maxLength={12} onChange={(event) => setNewSound(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter') { event.preventDefault(); addSound(); } }} placeholder='Add a sound, like sh' className='min-h-10 w-44 rounded-xl border border-slate-300 px-3 text-base focus:border-violet-500 focus:outline focus:outline-2 focus:outline-violet-200' />
              <button type='button' onClick={addSound} className={`min-h-10 rounded-xl border border-slate-300 px-3 text-sm font-semibold hover:border-slate-400 ${focusRing}`}>Add</button>
            </div>
          </div>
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
              <Link to={who ? `/reports?student=${encodeURIComponent(who)}` : '/reports'} className={nextLink}><span className='flex items-center gap-2'><FileText className='h-5 w-5 text-slate-500' aria-hidden='true' />Write a progress report</span><ArrowRight className='h-4 w-4' aria-hidden='true' /></Link>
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
