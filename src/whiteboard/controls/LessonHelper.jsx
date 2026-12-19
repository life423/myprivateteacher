import { useEffect, useRef, useState } from 'react';
import { Send, Sparkles, X } from 'lucide-react';

// The tutor's private lesson helper: a small chat that knows the lesson on screen.
// The student's screen never shows it, and nothing is kept after the lesson.
const STARTERS = [
  { label: 'More words like these', text: 'Give me 8 more decodable words that practise the same pattern as what is on the board.' },
  { label: 'What did we do last time?', text: 'In two or three lines, what did we work on last time, and what was still tricky?' },
  { label: 'Next step', text: 'What would be a good next step in this lesson, in one or two lines?' },
  { label: 'A quick game idea', text: 'Suggest one quick, playful activity for the current pattern that takes under five minutes.' },
];
const focus = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-500';

async function ask(body) {
  let response;
  try { response = await fetch('/api/lesson-chat', { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }); }
  catch { throw new Error('Could not reach the helper. Check your connection and try again.'); }
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || 'The helper could not answer. Please try again.');
  return data.reply;
}

export function useLessonHelperAvailable() {
  const [available, setAvailable] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    fetch('/api/lesson-chat', { credentials: 'same-origin', cache: 'no-store', signal: controller.signal })
      .then((response) => (response.ok ? response.json() : null)).then((data) => setAvailable(Boolean(data?.available))).catch(() => {});
    return () => controller.abort();
  }, []);
  return available;
}

export function LessonHelperButton({ open, onToggle }) {
  return <button type='button' data-lesson-helper-button aria-expanded={open} aria-controls='lesson-helper' onClick={onToggle}
    className={`inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center gap-1.5 rounded-xl border px-2.5 text-sm font-bold ${open ? 'border-violet-600 bg-violet-600 text-white' : 'border-violet-200 bg-violet-50 text-violet-800 hover:bg-violet-100'} ${focus}`}>
    <Sparkles className='h-4 w-4' aria-hidden='true' /><span>Ask</span>
  </button>;
}

export default function LessonHelper({ open, onClose, student, onStudent, context }) {
  const [name, setName] = useState('');
  const [messages, setMessages] = useState([]), [draft, setDraft] = useState(''), [busy, setBusy] = useState(false), [error, setError] = useState('');
  const list = useRef(null), input = useRef(null);
  useEffect(() => { if (open) input.current?.focus({ preventScroll: true }); }, [open]);
  useEffect(() => { list.current?.scrollTo({ top: list.current.scrollHeight, behavior: 'smooth' }); }, [messages, busy]);
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (event) => { if (event.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);
  if (!open) return null;

  // A starter shows its short label, and asks the fuller question behind it.
  const send = async (text, shown = text) => {
    const question = text.trim();
    if (!question || busy) return;
    const next = [...messages, { role: 'user', text: question, shown: shown.trim() }];
    setMessages(next); setDraft(''); setBusy(true); setError('');
    try {
      const reply = await ask({ messages: next.slice(-12).map(({ role, text: body }) => ({ role, text: body })), student: student || '', context: context() });
      setMessages((current) => [...current, { role: 'assistant', text: reply }]);
    } catch (failure) { setError(failure.message); }
    finally { setBusy(false); }
  };
  const known = context();
  const knows = [known.lessonTitle && `${known.lessonTitle}${known.step !== null ? `, step ${known.step + 1} of ${known.steps.length}` : ''}`, known.letters && `tiles ${known.letters}`, known.game, student && `${student}'s recent notes`].filter(Boolean);

  return <section id='lesson-helper' data-lesson-helper aria-label='Lesson helper' role='complementary'
    className='fixed inset-x-2 bottom-2 z-[65] flex h-[min(58dvh,32rem)] flex-col rounded-2xl border border-slate-200 bg-white shadow-2xl lg:inset-x-auto lg:bottom-3 lg:right-3 lg:top-[4.5rem] lg:h-auto lg:w-[22rem]'>
    <header className='flex items-start justify-between gap-2 border-b border-slate-200 px-4 py-3'>
      <div className='min-w-0'>
        <h2 className='flex items-center gap-1.5 text-base font-bold text-slate-900'><Sparkles className='h-4 w-4 text-violet-600' aria-hidden='true' />Lesson helper</h2>
        <p className='mt-0.5 text-xs leading-5 text-slate-500'>Only you see this. {knows.length ? `Knows: ${knows.join(' · ')}.` : 'Open a lesson plan or add tiles to give it more to go on.'}</p>
      </div>
      <button type='button' onClick={onClose} aria-label='Close lesson helper' className={`inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 ${focus}`}><X className='h-5 w-5' aria-hidden='true' /></button>
    </header>
    {!student && onStudent && <form className='flex items-center gap-2 border-b border-slate-200 px-4 py-2' onSubmit={(event) => { event.preventDefault(); if (name.trim()) onStudent(name.trim()); }}>
      <label htmlFor='lesson-helper-student' className='shrink-0 text-xs font-semibold text-slate-600'>Student</label>
      <input id='lesson-helper-student' value={name} maxLength={100} onChange={(event) => setName(event.target.value)} placeholder='Name, to use past notes' autoComplete='off' className='min-h-10 min-w-0 flex-1 rounded-lg border border-slate-300 px-2 text-sm focus:border-violet-500 focus:outline-none focus:ring-2 focus:ring-violet-200' />
      <button type='submit' disabled={!name.trim()} className={`min-h-10 shrink-0 rounded-lg border border-slate-300 px-3 text-xs font-semibold text-slate-700 disabled:opacity-50 ${focus}`}>Use</button>
    </form>}
    <div ref={list} className='min-h-0 flex-1 space-y-3 overflow-y-auto px-4 py-3' aria-live='polite'>
      {messages.length === 0 && <p className='text-sm leading-6 text-slate-600'>Ask for words, ideas or a reminder. Answers are short so you can keep teaching.</p>}
      {messages.map((message, index) => <p key={index} className={`w-fit max-w-[90%] whitespace-pre-wrap rounded-2xl px-3 py-2 text-sm leading-6 ${message.role === 'user' ? 'ml-auto bg-violet-600 text-white' : 'border border-slate-200 bg-slate-50 text-slate-900'}`}>{message.shown || message.text}</p>)}
      {busy && <p role='status' className='text-sm text-slate-500'>Thinking…</p>}
      {error && <p role='alert' className='rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-800'>{error}</p>}
    </div>
    <div className='border-t border-slate-200 px-3 py-3'>
      <div className='mb-2 flex gap-1.5 overflow-x-auto pb-1'>
        {STARTERS.map((starter) => <button key={starter.label} type='button' disabled={busy} onClick={() => send(starter.text, starter.label)} className={`min-h-9 shrink-0 rounded-full border border-slate-300 px-3 text-xs font-semibold text-slate-700 hover:border-violet-400 hover:text-violet-800 disabled:opacity-50 ${focus}`}>{starter.label}</button>)}
      </div>
      <form className='flex gap-2' onSubmit={(event) => { event.preventDefault(); send(draft); }}>
        <label htmlFor='lesson-helper-input' className='sr-only'>Ask about this lesson</label>
        <input ref={input} id='lesson-helper-input' value={draft} maxLength={1500} onChange={(event) => setDraft(event.target.value)} placeholder='Ask about this lesson…' autoComplete='off'
          className='min-h-11 min-w-0 flex-1 rounded-xl border border-slate-300 px-3 text-base focus:border-violet-500 focus:outline-none focus:ring-2 focus:ring-violet-200' />
        <button type='submit' disabled={busy || !draft.trim()} aria-label='Send' className={`inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-violet-600 text-white hover:bg-violet-700 disabled:opacity-50 ${focus}`}><Send className='h-4 w-4' aria-hidden='true' /></button>
      </form>
    </div>
  </section>;
}
