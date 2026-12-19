import { STRIP_SIZES, stripSize } from '../../../shared/whiteboard.js';
import { Crosshair, ExternalLink, Eye, EyeOff } from 'lucide-react';
import { TUTOR_PAGES } from '../../account/TeacherNav.jsx';
import { LinesButton, Switch } from './Toolbar.jsx';
import { FocusButton } from '../ui.jsx';

// The controls are grouped by the tutor's task, with current states in plain text.
// All settings remain in the room; this component only presents the existing actions.
export function TutorLessonControls({ studentTools, onStudentTools, lines, onLines, strip, onStrip, showStudentView, onStudentView, studentHere, onShareView, onFocus, joinHelp }) {
  const switchRow = 'flex min-h-11 items-center justify-between gap-2 [&>button]:min-h-11 [&>button]:min-w-0 [&>button]:flex-1 [&>button]:rounded-lg';
  return (
    <div className='w-full space-y-4'>
      <section aria-label='Student participation'>
        <h3 className='mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500'>Student participation</h3>
        <div className={switchRow}>
          <Switch checked={studentTools} onChange={onStudentTools} label='Student tools' />
          <span aria-hidden='true' className={`shrink-0 rounded-md px-2 py-1 text-xs font-semibold ${studentTools ? 'bg-violet-50 text-violet-700' : 'bg-slate-100 text-slate-600'}`}>{studentTools ? 'On' : 'Off'}</span>
        </div>
      </section>
      <section aria-label='Board appearance'>
        <h3 className='mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500'>Board appearance</h3>
        <div className='space-y-2'>
          <div className='py-1'>
            <LinesButton inline size={lines} onChoose={onLines} />
          </div>
          {/* The letters can be shorter, giving their space to the board below. */}
          <div role='radiogroup' aria-label='Alphabet strip' data-strip-size={stripSize(strip)} className='py-1'>
            <span className='mb-1.5 block text-sm font-semibold text-slate-700'>Alphabet strip</span>
            <div className='grid grid-cols-4 gap-1 rounded-xl bg-slate-100 p-1'>
              {STRIP_SIZES.map((size) => <button key={size} type='button' role='radio' aria-checked={stripSize(strip) === size} onClick={() => onStrip(size)}
                className={`min-h-9 rounded-lg text-xs font-bold capitalize focus-visible:outline focus-visible:outline-2 focus-visible:outline-violet-500 ${stripSize(strip) === size ? 'bg-white text-violet-800 shadow-sm' : 'text-slate-600 hover:bg-white/60'}`}>{size}</button>)}
            </div>
          </div>
        </div>
      </section>
      <section aria-label='View together'>
        <h3 className='mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500'>View together</h3>
        <div className='space-y-2'>
          <button
            type='button'
            aria-pressed={showStudentView}
            aria-label='Outline what the student can see'
            title={showStudentView ? 'Hide the outline of what the student can see' : 'Outline what the student can see'}
            onClick={onStudentView}
            className={`flex min-h-11 w-full items-center gap-2 rounded-lg border px-3 py-2 text-left text-sm font-semibold transition-colors duration-150 motion-reduce:transition-none ${showStudentView ? 'border-violet-200 bg-violet-50 text-violet-800' : 'border-slate-200 text-slate-700 hover:bg-slate-50'}`}
          >
            {showStudentView ? <Eye className='h-4 w-4 shrink-0' aria-hidden='true' /> : <EyeOff className='h-4 w-4 shrink-0' aria-hidden='true' />}
            <span className='min-w-0 flex-1'>Student view outline</span>
            <span aria-hidden='true' className='text-xs'>{showStudentView ? 'On' : 'Off'}</span>
          </button>
          <div>
            <button
              type='button'
              disabled={!studentHere}
              aria-label='Show my view to student'
              aria-describedby={!studentHere ? 'student-view-sharing-help' : undefined}
              title={studentHere ? 'Bring student to my view' : 'Connect a student to share your view'}
              onClick={onShareView}
              className='flex min-h-11 w-full items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-left text-sm font-semibold text-slate-700 transition-colors duration-150 hover:bg-violet-50 disabled:cursor-not-allowed disabled:text-slate-400 motion-reduce:transition-none'
            >
              <Crosshair className='h-4 w-4 shrink-0' aria-hidden='true' />
              Bring student to my view
            </button>
            {!studentHere && <p id='student-view-sharing-help' className='mt-1 px-3 text-xs leading-5 text-slate-500'>Connect a student to share your view</p>}
          </div>
          <div className='[&>button]:min-h-11 [&>button]:w-full [&>button]:justify-start [&>button]:gap-2 [&>button]:rounded-lg [&>button]:border-slate-200 [&>button]:px-3 [&>button]:py-2'>
            <FocusButton onClick={onFocus} />
          </div>
        </div>
      </section>
      {joinHelp}
      <section aria-label='Your workspace'>
        <h3 className='mb-1 text-xs font-semibold uppercase tracking-wide text-slate-500'>Your workspace</h3>
        <p className='mb-2 text-xs leading-5 text-slate-500'>Opens in a new tab, so this lesson keeps going.</p>
        <ul className='grid gap-2'>{TUTOR_PAGES.map(({ to, key, label, Icon }) => <li key={key}>
          <a href={to} target='_blank' rel='noopener' data-workspace-link={key} className='flex min-h-11 w-full items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-700 transition-colors duration-150 hover:border-violet-300 hover:bg-violet-50 motion-reduce:transition-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-violet-500'>
            <Icon className='h-4 w-4 shrink-0 text-violet-600' aria-hidden='true' /><span className='min-w-0 flex-1 truncate'>{label}</span><ExternalLink className='h-3.5 w-3.5 shrink-0 text-slate-400' aria-hidden='true' /><span className='sr-only'>(opens in a new tab)</span>
          </a>
        </li>)}</ul>
      </section>
    </div>
  );
}
