import { useEffect, useMemo, useRef, useState } from 'react';
import { BookOpen, Download, FileText, Plus, Trash2 } from 'lucide-react';
import { Link } from '../router.jsx';
import { useAccount } from '../account/account.js';
import GoogleButton from '../account/GoogleButton.jsx';
import TeacherNav from '../account/TeacherNav.jsx';
import { FOCUS, PROGRESS, SECTIONS, SKILL_LEVELS, SKILLS, STRENGTHS, levelLabel, progressLabel } from '../../shared/progressReports.js';
import { attendanceLabel, reportForm } from './layout.js';
import * as api from './api.js';

const button = 'inline-flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-500 disabled:cursor-not-allowed disabled:opacity-50';
const primary = `${button} bg-violet-600 text-white hover:bg-violet-700`;
const secondary = `${button} border border-slate-300 bg-white text-slate-700 hover:bg-slate-50`;
const field = 'min-h-11 w-full min-w-0 rounded-xl border border-slate-300 bg-white px-3 py-2 text-base text-slate-900 focus:border-violet-500 focus:outline-none focus:ring-2 focus:ring-violet-200';
const label = 'mb-2 block text-sm font-semibold text-slate-700';
const chip = (on, tone = 'violet') => `inline-flex min-h-10 items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm font-semibold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-500 ${on ? { violet: 'border-violet-500 bg-violet-50 text-violet-800', introduced: 'border-sky-500 bg-sky-50 text-sky-800', practising: 'border-amber-500 bg-amber-50 text-amber-900', secure: 'border-emerald-600 bg-emerald-50 text-emerald-800' }[tone] : 'border-slate-300 bg-white text-slate-700 hover:border-slate-400'}`;

const iso = (date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
const monthsAgo = (months) => { const d = new Date(); d.setMonth(d.getMonth() - months); d.setDate(d.getDate() + 1); return iso(d); };
const PERIODS = [{ id: 'month', label: 'Last month', months: 1 }, { id: 'term', label: 'Last 3 months', months: 3 }, { id: 'custom', label: 'Choose dates' }];
const shortDate = (value) => new Date(`${value}T12:00:00`).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
const timeZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;
const nextLevel = (level) => { const at = SKILL_LEVELS.findIndex((item) => item.id === level); return at === SKILL_LEVELS.length - 1 ? null : SKILL_LEVELS[at + 1].id; };
const toggle = (list, value) => (list.includes(value) ? list.filter((item) => item !== value) : [...list, value]);

function Shell({ children }) {
  return <main className='min-h-dvh bg-slate-50 text-slate-900'>
    <header className='border-b border-slate-200 bg-white'><div className='mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6'><Link to='/' className='flex min-h-11 items-center gap-2 text-sm font-bold sm:text-base'><span className='flex h-9 w-9 items-center justify-center rounded-xl bg-violet-600 text-white'><BookOpen aria-hidden='true' className='h-5 w-5' /></span>My Private Teacher</Link><Link to='/account' className={secondary}>My account</Link></div><TeacherNav active='reports' /></header>
    <div className='mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8'>{children}</div>
  </main>;
}
const Notice = ({ error }) => (error ? <p role='alert' className='rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800'>{error.message || String(error)}</p> : null);
const Group = ({ title, hint, children }) => <fieldset className='min-w-0'><legend className={label}>{title}{hint && <span className='ml-2 font-normal text-slate-500'>{hint}</span>}</legend><div className='flex flex-wrap gap-2'>{children}</div></fieldset>;

// The choices a tutor taps to make a report.
function Builder({ students, writing, onMade }) {
  const [student, setStudent] = useState(() => new URLSearchParams(window.location.search).get('student')?.slice(0, 100) || students[0] || '');
  const [period, setPeriod] = useState('term');
  const [from, setFrom] = useState(monthsAgo(3)), [to, setTo] = useState(iso(new Date()));
  const [skills, setSkills] = useState({}), [found, setFound] = useState([]), [known, setKnown] = useState(null);
  const [progress, setProgress] = useState(null), [strengths, setStrengths] = useState([]), [focus, setFocus] = useState([]);
  const [extra, setExtra] = useState(''), [useNotes, setUseNotes] = useState(true), [newSkill, setNewSkill] = useState('');
  const [busy, setBusy] = useState(false), [error, setError] = useState(null);

  const choosePeriod = (id) => { setPeriod(id); const months = PERIODS.find((item) => item.id === id)?.months; if (months) { setFrom(monthsAgo(months)); setTo(iso(new Date())); } };
  // Sound marks from the lesson notes fill in their skills.
  useEffect(() => {
    if (!student.trim() || !from || !to || from > to) { setKnown(null); return undefined; }
    const controller = new AbortController();
    const timer = setTimeout(() => api.gatherReport({ student: student.trim(), from, to, timeZone: timeZone() }, controller.signal).then((data) => {
      setKnown(data); setFound(data.skills.map((skill) => skill.name));
      setSkills((current) => { const next = { ...current }; for (const skill of data.skills) if (!(skill.name in next)) next[skill.name] = skill.level; return next; });
    }).catch(() => { if (!controller.signal.aborted) setKnown(null); }), 350);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [student, from, to]);
  const skillNames = useMemo(() => [...new Set([...found, ...SKILLS, ...Object.keys(skills)])], [found, skills]);
  const cycle = (name) => setSkills((current) => { const level = nextLevel(current[name]); const next = { ...current }; if (level) next[name] = level; else delete next[name]; return next; });
  const addSkill = () => { const name = newSkill.trim().slice(0, 60); if (name) setSkills((current) => ({ ...current, [name]: current[name] || 'introduced' })); setNewSkill(''); };

  const make = async () => {
    if (!student.trim()) return setError(new Error('Choose the student this report is about.'));
    if (!progress) return setError(new Error('Choose the overall progress.'));
    setBusy(true); setError(null);
    try {
      const report = await api.draftReport({ id: crypto.randomUUID(), student: student.trim(), from, to, timeZone: timeZone(), progress, skills: Object.entries(skills).map(([name, level]) => ({ name, level })), strengths, focus, extra, useNotes });
      onMade(report);
    } catch (failure) { setError(failure); setBusy(false); }
  };

  return <section className='space-y-6 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6' aria-labelledby='builder-title'>
    <div><h2 id='builder-title' className='text-xl font-bold'>New progress report</h2><p className='mt-1 text-sm leading-6 text-slate-600'>Tap what fits. Every report comes out in the same layout, and you can change any line before you download it.</p></div>
    <div className='grid gap-4 sm:grid-cols-2'>
      <div><label htmlFor='report-student' className={label}>Student</label><input id='report-student' list='report-students' value={student} onChange={(event) => setStudent(event.target.value)} maxLength={100} placeholder='Student name' className={field} /><datalist id='report-students'>{students.map((name) => <option key={name} value={name} />)}</datalist></div>
      <Group title='Period'>{PERIODS.map((item) => <button key={item.id} type='button' aria-pressed={period === item.id} onClick={() => choosePeriod(item.id)} className={chip(period === item.id)}>{item.label}</button>)}</Group>
    </div>
    {period === 'custom' && <div className='grid gap-4 sm:grid-cols-2'><div><label htmlFor='report-from' className={label}>From</label><input id='report-from' type='date' value={from} max={to} onChange={(event) => setFrom(event.target.value)} className={field} /></div><div><label htmlFor='report-to' className={label}>To</label><input id='report-to' type='date' value={to} min={from} onChange={(event) => setTo(event.target.value)} className={field} /></div></div>}
    {known && <p className='rounded-xl bg-slate-50 px-3 py-2 text-sm text-slate-600' aria-live='polite'>From your records: {known.notes} lesson note{known.notes === 1 ? '' : 's'}{attendanceLabel(known.attendance) ? `, attendance ${attendanceLabel(known.attendance)}` : ''}{known.skills.length ? `, ${known.skills.length} sound${known.skills.length === 1 ? '' : 's'} marked` : ''}.</p>}
    <Group title='Skills' hint='Tap to set the level: Introduced, Practising, Secure, then off'>
      {skillNames.map((name) => <button key={name} type='button' onClick={() => cycle(name)} aria-label={`${name}: ${skills[name] ? levelLabel(skills[name]) : 'not included'}`} className={chip(Boolean(skills[name]), skills[name])}>{name}{skills[name] && <span className='font-normal'>· {levelLabel(skills[name])}</span>}</button>)}
      <span className='flex gap-2'><input aria-label='Add a skill' value={newSkill} onChange={(event) => setNewSkill(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter') { event.preventDefault(); addSkill(); } }} maxLength={60} placeholder='Add a skill' className={`${field} min-h-10 w-40 py-1.5 text-sm`} /><button type='button' onClick={addSkill} className={secondary} aria-label='Add skill'><Plus className='h-4 w-4' aria-hidden='true' /></button></span>
    </Group>
    <Group title='Overall progress'>{PROGRESS.map((item) => <button key={item.id} type='button' aria-pressed={progress === item.id} onClick={() => setProgress(item.id)} className={chip(progress === item.id)}>{item.label}</button>)}</Group>
    <Group title='Strengths'>{STRENGTHS.map((item) => <button key={item} type='button' aria-pressed={strengths.includes(item)} onClick={() => setStrengths(toggle(strengths, item))} className={chip(strengths.includes(item))}>{item}</button>)}</Group>
    <Group title='Focus next'>{FOCUS.map((item) => <button key={item} type='button' aria-pressed={focus.includes(item)} onClick={() => setFocus(toggle(focus, item))} className={chip(focus.includes(item))}>{item}</button>)}</Group>
    <div><label htmlFor='report-extra' className={label}>Anything else to include?</label><textarea id='report-extra' rows={3} maxLength={2000} value={extra} onChange={(event) => setExtra(event.target.value)} placeholder='For example: reads with her dad every night, and asked for harder books.' className={`${field} resize-y`} /></div>
    <label className='flex items-center gap-2 text-sm text-slate-700'><input type='checkbox' checked={useNotes} onChange={(event) => setUseNotes(event.target.checked)} className='h-5 w-5 accent-violet-600' />Use my lesson notes from this period</label>
    <p className='text-xs leading-5 text-slate-500'>The writing helper never sees the student's name: it is swapped out before anything leaves this site and put back after.</p>
    <Notice error={error} />
    {writing ? <button type='button' disabled={busy} onClick={make} className={primary}><FileText className='h-4 w-4' aria-hidden='true' />{busy ? 'Writing the report…' : 'Make report'}</button> : <p className='text-sm font-semibold text-amber-800'>Automatic report writing is not available on your account yet.</p>}
  </section>;
}

// The report in its fixed layout, with every line editable.
function ReportEditor({ id, onDeleted, onSaved }) {
  const [report, setReport] = useState(null), [error, setError] = useState(null), [dirty, setDirty] = useState(false), [busy, setBusy] = useState(''), [confirm, setConfirm] = useState(false);
  const heading = useRef(null);
  useEffect(() => { const controller = new AbortController(); setReport(null); setError(null); api.getReport(id, controller.signal).then((value) => { setReport(value); setDirty(false); }).catch((failure) => { if (!controller.signal.aborted) setError(failure); }); return () => controller.abort(); }, [id]);
  useEffect(() => { if (report) heading.current?.focus({ preventScroll: true }); }, [report?.id]);
  if (!report) return error ? <Notice error={error} /> : <p role='status' className='text-sm text-slate-600'>Opening the report…</p>;

  const edit = (change) => { setReport((current) => ({ ...current, ...change(current) })); setDirty(true); };
  const setSection = (key, value) => edit((current) => ({ sections: { ...current.sections, [key]: value } }));
  const save = async () => {
    const saved = await api.saveReport(report.id, { sections: { ...report.sections, ...Object.fromEntries(SECTIONS.filter((s) => s.list).map((s) => [s.id, (report.sections[s.id] || []).map((item) => item.trim()).filter(Boolean)])) }, skills: report.skills, progress: report.progress, tutorName: report.tutorName });
    setReport(saved); setDirty(false); onSaved(saved); return saved;
  };
  const run = async (kind, fn) => { setBusy(kind); setError(null); try { await fn(); } catch (failure) { setError(failure); } finally { setBusy(''); } };
  const download = (kind) => run(kind, async () => { const latest = dirty ? await save() : report; const { downloadReport } = await import('./exporters.js'); await downloadReport(latest, kind); });
  const form = reportForm(report);

  return <section className='space-y-4' aria-labelledby='report-title'>
    <div className='flex flex-wrap items-center justify-between gap-3'>
      <p className='text-sm text-slate-600'>{dirty ? 'You have changes that are not saved yet.' : 'Saved to your account.'}</p>
      <div className='flex flex-wrap gap-2'>
        <button type='button' disabled={!dirty || Boolean(busy)} onClick={() => run('save', save)} className={secondary}>{busy === 'save' ? 'Saving…' : 'Save changes'}</button>
        <button type='button' disabled={Boolean(busy)} onClick={() => download('pdf')} className={primary}><Download className='h-4 w-4' aria-hidden='true' />{busy === 'pdf' ? 'Preparing…' : 'Download PDF'}</button>
        <button type='button' disabled={Boolean(busy)} onClick={() => download('docx')} className={primary}><Download className='h-4 w-4' aria-hidden='true' />{busy === 'docx' ? 'Preparing…' : 'Download Word'}</button>
      </div>
    </div>
    <Notice error={error} />
    <article className='rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-8'>
      <h2 id='report-title' ref={heading} tabIndex={-1} className='text-3xl font-extrabold text-violet-700 focus:outline-none'>{form.title}</h2>
      <p className='mt-1 border-b-2 border-violet-600 pb-3 text-slate-600'>{form.period}</p>
      <dl className='mt-4 grid gap-3 sm:grid-cols-[10rem_minmax(0,1fr)]'>
        <dt className='font-semibold text-slate-500'>Student</dt><dd>{report.student}</dd>
        <dt className='font-semibold text-slate-500'><label htmlFor='report-tutor'>Tutor</label></dt><dd><input id='report-tutor' value={report.tutorName} maxLength={100} onChange={(event) => edit(() => ({ tutorName: event.target.value }))} placeholder='Your name, as it should appear' className={field} /></dd>
        <dt className='font-semibold text-slate-500'><label htmlFor='report-progress'>Overall progress</label></dt><dd><select id='report-progress' value={report.progress} onChange={(event) => edit(() => ({ progress: event.target.value }))} className={field}>{PROGRESS.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}</select></dd>
        {attendanceLabel(report.attendance) && <><dt className='font-semibold text-slate-500'>Attendance</dt><dd>{attendanceLabel(report.attendance)}</dd></>}
      </dl>
      {report.skills.length > 0 && <><h3 className='mt-7 text-lg font-bold text-violet-700'>Skills</h3><ul className='mt-2 divide-y divide-slate-200'>{report.skills.map((skill, index) => <li key={skill.name} className='flex flex-wrap items-center justify-between gap-2 py-2'><span>{skill.name}</span><span className='flex items-center gap-2'><select aria-label={`Level for ${skill.name}`} value={skill.level} onChange={(event) => edit((current) => ({ skills: current.skills.map((item, at) => (at === index ? { ...item, level: event.target.value } : item)) }))} className={`${field} min-h-10 w-36 py-1.5 text-sm`}>{SKILL_LEVELS.map((level) => <option key={level.id} value={level.id}>{level.label}</option>)}</select><button type='button' aria-label={`Remove ${skill.name}`} onClick={() => edit((current) => ({ skills: current.skills.filter((_, at) => at !== index) }))} className={`${button} text-slate-500 hover:bg-slate-100`}><Trash2 className='h-4 w-4' aria-hidden='true' /></button></span></li>)}</ul></>}
      {SECTIONS.map((section) => <div key={section.id}>
        <h3 className='mt-7 text-lg font-bold text-violet-700'><label htmlFor={`report-${section.id}`}>{section.label}</label></h3>
        {section.list && <p className='text-xs text-slate-500'>One point per line.</p>}
        <textarea id={`report-${section.id}`} rows={section.list ? Math.max(3, (report.sections[section.id] || []).length + 1) : 5} value={section.list ? (report.sections[section.id] || []).join('\n') : report.sections[section.id] || ''} onChange={(event) => setSection(section.id, section.list ? event.target.value.split('\n') : event.target.value)} className={`${field} mt-2 resize-y leading-relaxed`} />
      </div>)}
    </article>
    <div className='flex justify-end'>{confirm ? <div className='flex flex-wrap items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm'><span>Delete this report? This cannot be undone.</span><button type='button' disabled={Boolean(busy)} onClick={() => run('delete', async () => { await api.deleteReport(report.id); onDeleted(report.id); })} className={primary}>Delete report</button><button type='button' onClick={() => setConfirm(false)} className={secondary}>Cancel</button></div> : <button type='button' onClick={() => setConfirm(true)} className={`${button} text-slate-600 hover:bg-slate-100`}><Trash2 className='h-4 w-4' aria-hidden='true' />Delete report</button>}</div>
  </section>;
}

function Reports() {
  const [data, setData] = useState(null), [error, setError] = useState(null), [open, setOpen] = useState(null);
  useEffect(() => { const controller = new AbortController(); api.listReports(controller.signal).then(setData).catch((failure) => { if (!controller.signal.aborted) setError(failure); }); return () => controller.abort(); }, []);
  if (!data) return error ? <div className='mt-6'><Notice error={error} /></div> : <p role='status' className='mt-6 text-sm text-slate-600'>Loading your reports…</p>;
  const upsert = (report) => setData((current) => ({ ...current, reports: [{ id: report.id, student: report.student, from: report.from, to: report.to, progress: report.progress, updatedAt: report.updatedAt }, ...current.reports.filter((item) => item.id !== report.id)] }));
  return <div className='mt-2 space-y-5'>
    <div className='flex flex-wrap items-start justify-between gap-4'><div><h1 className='text-2xl font-extrabold tracking-tight sm:text-3xl'>Progress reports</h1><p className='mt-2 text-sm leading-6 text-slate-600'>Make a report for a family in a minute, then download it as a PDF or Word file.</p></div>{open && <button type='button' onClick={() => setOpen(null)} className={primary}><Plus className='h-4 w-4' aria-hidden='true' />New report</button>}</div>
    <div className='grid gap-6 lg:grid-cols-[16rem_minmax(0,1fr)]'>
      <nav aria-label='Your reports' className='min-w-0'>
        <h2 className='mb-2 text-sm font-semibold text-slate-500'>Your reports</h2>
        {data.reports.length ? <ul className='space-y-1.5'>{data.reports.map((item) => <li key={item.id}><button type='button' aria-current={open === item.id ? 'page' : undefined} onClick={() => setOpen(item.id)} className={`w-full rounded-xl border px-3 py-2.5 text-left text-sm ${open === item.id ? 'border-violet-500 bg-violet-50' : 'border-slate-200 bg-white hover:border-slate-300'}`}><span className='block font-semibold'>{item.student}</span><span className='block text-slate-500'>{shortDate(item.from)} – {shortDate(item.to)}</span>{item.progress && <span className='block text-xs text-slate-500'>{progressLabel(item.progress)}</span>}</button></li>)}</ul> : <p className='text-sm text-slate-500'>Reports you make are kept here.</p>}
      </nav>
      <div className='min-w-0'>{open ? <ReportEditor key={open} id={open} onSaved={upsert} onDeleted={(id) => { setData((current) => ({ ...current, reports: current.reports.filter((item) => item.id !== id) })); setOpen(null); }} /> : <Builder students={data.students} writing={data.writing} onMade={(report) => { upsert(report); setOpen(report.id); }} />}</div>
    </div>
  </div>;
}

export default function ReportsPage() {
  const { loading, tutor, googleClientId } = useAccount();
  return <Shell>{loading ? <p role='status' className='text-sm text-slate-600'>Checking your account…</p> : !tutor ? <section className='max-w-lg rounded-2xl border border-violet-200 bg-white p-5'><h1 className='text-xl font-bold'>Sign in to write progress reports</h1><p className='my-3 text-sm leading-6 text-slate-600'>Your reports stay in your teacher account.</p>{googleClientId ? <GoogleButton clientId={googleClientId} onSignedIn={() => {}} /> : <Link to='/login' className={secondary}>Go to sign in</Link>}</section> : <Reports key={tutor.id} />}</Shell>;
}
