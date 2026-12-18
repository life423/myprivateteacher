import { useEffect, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { Link } from '../router.jsx';
import { TUTOR_PAGES } from '../account/TeacherNav.jsx';
import SiteHeader from '../landing/SiteHeader.jsx';
import LessonJoinForm from '../landing/LessonJoinForm.jsx';
import { buttonClass, focusRing } from '../landing/ui.js';
import { useAccount } from '../account/account.js';
import '../landing/landing.css';
import { deleteLessonNote, listLessonNotes } from './lessonNotesApi.js';
import { lessonLength } from './lessonSummary.js';

const dots = { backgroundImage: 'radial-gradient(#e9e4d8 1px, transparent 1.2px)', backgroundSize: '22px 22px' };
const card = 'flex min-w-0 flex-col gap-3.5 rounded-3xl border bg-white p-6 sm:p-7';
const nextLink = `flex min-h-[52px] items-center justify-between gap-3 rounded-[14px] border border-paper-edge bg-white px-4 font-semibold text-ink hover:border-slate-400 ${focusRing}`;

// A sound tile as the card's mark: amber (a vowel) for the student, blue for the tutor.
function Tile({ letter, tone }) {
  const look = tone === 'student' ? 'border-tile-vowel-edge bg-tile-vowel' : 'border-tile-team-edge bg-tile-team';
  return <span aria-hidden='true' className={`grid h-[52px] w-[46px] place-items-center rounded-[11px] border-2 border-b-[5px] font-head text-[28px] font-semibold text-ink ${look}`}>{letter}</span>;
}

function StudentCard() {
  return (
    <section aria-labelledby='student-title' className={`${card} border-amber-300 shadow-[0_24px_48px_-32px_rgba(120,53,15,0.35)]`}>
      <Tile letter='s' tone='student' />
      <h2 id='student-title' className='font-head text-card font-bold'>I’m a student</h2>
      <LessonJoinForm />
    </section>
  );
}

function TutorCard() {
  return (
    <section aria-labelledby='tutor-title' className={`${card} border-violet-200 shadow-[0_24px_48px_-32px_rgba(76,29,149,0.35)]`}>
      <Tile letter='t' tone='tutor' />
      <h2 id='tutor-title' className='font-head text-card font-bold'>I’m a tutor</h2>
      <p className='leading-relaxed text-slate-600'>Open a board, share the code, and teach. Free, with every game included.</p>
      <Link to='/whiteboard/teach' className={`${buttonClass('primary')} mt-auto w-full`}>Start teaching free <ArrowRight className='h-5 w-5' aria-hidden='true' /></Link>
      <p className='text-sm text-slate-600'>Have an account? <Link to='/login' className={`font-semibold text-ink underline decoration-slate-300 underline-offset-4 hover:decoration-ink ${focusRing}`}>Sign in</Link></p>
    </section>
  );
}

const day = (time) => new Date(time).toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' });

function LessonNote({ note, onDeleted }) {
  const [asking, setAsking] = useState(false);
  const [failed, setFailed] = useState(false);
  const remove = async () => {
    try { await deleteLessonNote(note.id); onDeleted(note.id); } catch { setFailed(true); }
  };
  const details = [day(note.endedAt), note.student, lessonLength(note.startedAt, note.endedAt), note.lessonTitle].filter(Boolean).join(' · ');
  return (
    <li className='border-t border-[#f1ece2] py-3 first:border-t-0'>
      <p className='text-sm text-slate-600'>{details}</p>
      <p className='mt-1 whitespace-pre-line leading-relaxed'>{note.note}</p>
      <div className='mt-1.5 flex flex-wrap items-center gap-2 text-sm'>
        {asking ? (
          <>
            <span className='text-slate-700'>Delete this note?</span>
            <button type='button' onClick={remove} className={`min-h-9 rounded-lg bg-slate-800 px-3 font-semibold text-white hover:bg-slate-900 ${focusRing}`}>Delete</button>
            <button type='button' onClick={() => setAsking(false)} className={`min-h-9 rounded-lg px-3 font-semibold text-slate-700 hover:bg-slate-100 ${focusRing}`}>Keep</button>
          </>
        ) : (
          <button type='button' onClick={() => setAsking(true)} aria-label={`Delete note from ${details}`} className={`min-h-9 rounded-lg px-1 font-semibold text-slate-500 underline decoration-slate-300 underline-offset-4 hover:text-ink ${focusRing}`}>Delete</button>
        )}
        {failed && <span role='alert' className='font-semibold text-rose-700'>Couldn’t delete. Try again.</span>}
      </div>
    </li>
  );
}

// The tutor's notes from their last few lessons, newest first.
function RecentNotes() {
  const [notes, setNotes] = useState(null);
  useEffect(() => {
    const controller = new AbortController();
    listLessonNotes(controller.signal).then(setNotes).catch(() => { if (!controller.signal.aborted) setNotes([]); });
    return () => controller.abort();
  }, []);
  if (!notes?.length) return null;
  return (
    <section aria-labelledby='notes-title' className={`${card} border-paper-edge`}>
      <h2 id='notes-title' className='font-head text-lg font-semibold'>Your recent lesson notes <span className='font-sans text-sm font-medium text-slate-500'>Only you see these</span></h2>
      <ul>{notes.map((note) => <LessonNote key={note.id} note={note} onDeleted={(id) => setNotes((all) => all.filter((n) => n.id !== id))} />)}</ul>
    </section>
  );
}

// A signed-in tutor's start: their own lesson, with no student join card in the way.
function TutorStart() {
  const [joining, setJoining] = useState(false);
  return (
    <div className='mx-auto flex w-full max-w-xl flex-col gap-4'>
      <section aria-labelledby='start-title' className={`${card} border-violet-200 shadow-[0_24px_48px_-32px_rgba(76,29,149,0.35)]`}>
        <Tile letter='t' tone='tutor' />
        <h2 id='start-title' className='font-head text-card font-bold'>Start a lesson</h2>
        <p className='leading-relaxed text-slate-600'>Open a board and share its 4-digit code with your student.</p>
        <Link to='/whiteboard/teach' className={`${buttonClass('primary')} w-full`}>Start a lesson <ArrowRight className='h-5 w-5' aria-hidden='true' /></Link>
      </section>
      <nav aria-label='Your workspace' className='grid gap-3 sm:grid-cols-2'>
        {TUTOR_PAGES.map(({ to, key, label, detail, Icon }) => (
          <Link key={key} to={to} data-workspace-link={key} className='group flex min-h-16 items-center gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-left shadow-sm transition-colors duration-150 hover:border-violet-300 hover:bg-violet-50 motion-reduce:transition-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-500'>
            <span className='flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-violet-50 text-violet-700 group-hover:bg-white'><Icon className='h-5 w-5' aria-hidden='true' /></span>
            <span className='min-w-0 flex-1'><span className='block font-semibold text-ink'>{label}</span><span className='block text-sm leading-5 text-slate-500'>{detail}</span></span>
            <ArrowRight className='h-4 w-4 shrink-0 text-slate-400' aria-hidden='true' />
          </Link>
        ))}
      </nav>
      <RecentNotes />
      {joining ? (
        <div className={`${card} border-amber-300`}><LessonJoinForm /></div>
      ) : (
        <button type='button' onClick={() => setJoining(true)} className={`self-center rounded-lg px-2 py-2 text-sm font-semibold text-slate-600 underline decoration-slate-300 underline-offset-4 hover:text-ink ${focusRing}`}>
          Trying the student view? Enter a code
        </button>
      )}
    </div>
  );
}

export default function WhiteboardLobby() {
  const { loading, tutor } = useAccount();
  return (
    <div className='min-h-dvh bg-paper text-ink' style={dots}>
      <SiteHeader current='whiteboard' />
      <main className='mx-auto flex max-w-5xl flex-col gap-9 px-4 py-10 sm:px-6 sm:py-14'>
        <div className='text-center'>
          <h1 className='font-head text-title font-bold'>{tutor ? 'Ready to teach?' : 'Start or join a lesson'}</h1>
          <p className='mx-auto mt-3 max-w-xl text-balance text-lg text-slate-600'>One shared board for you and your student, with letters, games and video.</p>
        </div>
        {loading ? null : tutor ? <TutorStart /> : (
          <div className='grid gap-6 md:grid-cols-2'>
            <StudentCard />
            <TutorCard />
          </div>
        )}
      </main>
    </div>
  );
}
