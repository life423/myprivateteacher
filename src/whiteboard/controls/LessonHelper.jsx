import { useEffect, useRef, useState } from 'react';
import { RotateCcw, Send, Sparkles } from 'lucide-react';

// The tutor's private lesson helper: a short chat that knows the lesson on screen. It lives in
// the Helper tab of the tutor's materials. The student's screen never shows it, and nothing is
// kept after the lesson.
export const WAIT_MS = 45_000;
const VOWELS = ['a', 'e', 'i', 'o', 'u'];
const MAX_STARTERS = 6;

// Suggestion chips that follow the lesson: what is on the board, the plan, the game, and what
// past notes say about this student. Each shows a short label and asks a fuller question.
export function lessonStarters(known, profile = {}, student = '') {
  const tiles = String(known.letters || '').toLowerCase().split(/\s+/).filter(Boolean);
  const vowels = [...new Set(tiles.filter((tile) => VOWELS.includes(tile)))];
  const teams = [...new Set(tiles.filter((tile) => tile.length > 1))];
  const working = (profile.sounds || []).filter((item) => item.status !== 'secure').map((item) => item.sound);
  const chips = [];
  const add = (label, text) => { if (!chips.some((chip) => chip.label === label)) chips.push({ label, text }); };
  const empty = !tiles.length && !known.lessonTitle && !known.game && !known.pictures?.length;
  if (empty) add("Pick today's sound", `Nothing is on the board yet. Suggest which sound to teach today${student ? ' from past notes' : ''}, and give 6 words for it.`);
  if (known.game) {
    add('Easier round', `We are playing ${known.game}. How could I make the next round easier?`);
    add('Harder round', `We are playing ${known.game}. How could I make the next round a little harder?`);
  }
  if (tiles.length) {
    const pattern = teams[0] ? `"${teams[0]}"` : vowels.length === 1 ? `short ${vowels[0]}` : '';
    add(pattern ? `More ${pattern.replace(/"/g, '')} words` : 'More words like these', `Give me 8 more decodable words that practise ${pattern || 'the same pattern as the tiles on the board'}.`);
    add('Sentence with these', 'Write two short decodable sentences using the words and sounds on the board.');
    add('Sound box set', 'Give me 5 words for sound boxes that practise the pattern on the board, each split into its sounds.');
  }
  if (known.pictures?.length) add('Ideas for this page', `On the board: ${known.pictures.join(', ')}. Give me two quick ways to use it with the pattern we are practising.`);
  for (const [a, b] of profile.mixups || []) add(`${a} vs ${b} practice`, `Past notes say "${a}" and "${b}" get mixed up. Give me a quick way to practise telling them apart, with word pairs.`);
  for (const sound of working.slice(0, 2)) add(`More ${sound} practice`, `Give me 6 decodable words to practise "${sound}", which we are still working on.`);
  if (known.lessonTitle) add('Next step', 'What would be a good next step in this lesson, in one or two lines?');
  if (student) add('Last time?', 'In two or three lines, what did we work on last time, and what was still tricky?');
  if (!known.game) add('Game idea', 'Suggest one quick, playful activity for the current pattern that takes under five minutes.');
  if (!tiles.length && !empty) add('Words for this', 'Give me 8 decodable words for what we are practising.');
  return chips.slice(0, MAX_STARTERS);
}

async function fetchProfile(student, signal) {
  const response = await fetch('/api/lesson-chat/student', { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ student }), signal });
  return response.ok ? response.json() : { sounds: [], mixups: [] };
}
const focus = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-500';

export async function askHelper(body, { fetchImpl = fetch, waitMs = WAIT_MS } = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), waitMs);
  let response;
  try {
    response = await fetchImpl('/api/lesson-chat', { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), signal: controller.signal });
  } catch {
    throw new Error(controller.signal.aborted ? 'The helper is taking too long to answer.' : 'Could not reach the helper. Check your connection.');
  } finally { clearTimeout(timer); }
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || 'The helper could not answer.');
  return { reply: String(data.reply || ''), words: Array.isArray(data.words) ? data.words : [] };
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

// The chat itself, kept by the lesson so switching tabs never loses it.
export function useLessonHelperChat({ context, ask = askHelper }) {
  const [messages, setMessages] = useState([]), [busy, setBusy] = useState(false), [error, setError] = useState('');
  const latest = useRef({ messages, busy });
  latest.current = { messages, busy };
  const request = async (next, student) => {
    latest.current = { messages: next, busy: true };
    setMessages(next); setBusy(true); setError('');
    try {
      const answer = await ask({ messages: next.slice(-12).map(({ role, text }) => ({ role, text })), student: student || '', context: context() });
      setMessages((current) => [...current, { role: 'assistant', text: answer.reply, words: answer.words }]);
    } catch (failure) { setError(failure.message); }
    finally { setBusy(false); }
  };
  // A starter shows its short label, and asks the fuller question behind it.
  const send = (text, shown, student) => {
    const question = text.trim();
    if (!question || latest.current.busy) return false;
    request([...latest.current.messages, { role: 'user', text: question, shown: (shown || text).trim() }], student);
    return true;
  };
  const retry = (student) => {
    const { messages: now, busy: waiting } = latest.current;
    if (waiting || now.at(-1)?.role !== 'user') return;
    request(now, student);
  };
  return { messages, busy, error, send, retry };
}

// What the helper is using, in a few words: "step 2 of 3, Blend short e · tiles b e d · Drew's recent notes".
export function usingLine(known, student) {
  const step = known.lessonTitle && (known.step !== null && known.step !== undefined
    ? `step ${known.step + 1} of ${known.steps.length}, ${known.steps[known.step]?.title || known.lessonTitle}`
    : known.lessonTitle);
  const pictures = known.pictures?.length ? `${known.pictures.length} picture${known.pictures.length === 1 ? '' : 's'}` : '';
  return [step, known.letters && `tiles ${known.letters}`, known.game, pictures, student && `${student}'s recent notes`].filter(Boolean).join(' · ');
}

export default function LessonHelper({ chat, student, onStudent, context, onWord, wordsDisabled = false }) {
  const { messages, busy, error, send, retry } = chat;
  const [draft, setDraft] = useState('');
  const [name, setName] = useState(student || '');
  const [profile, setProfile] = useState({});
  const list = useRef(null);
  useEffect(() => { setName(student || ''); }, [student]);
  useEffect(() => {
    if (!student) { setProfile({}); return undefined; }
    const controller = new AbortController();
    fetchProfile(student, controller.signal).then(setProfile).catch(() => {});
    return () => controller.abort();
  }, [student]);
  useEffect(() => { list.current?.scrollTo({ top: list.current.scrollHeight, behavior: 'smooth' }); }, [messages, busy, error]);

  // A typed name counts as soon as the tutor moves on: there is no button to press.
  const applyName = () => {
    const clean = name.trim();
    if (clean !== (student || '')) onStudent?.(clean);
    return clean;
  };
  const ask = (text, shown) => { if (send(text, shown, applyName())) setDraft(''); };
  const known = context();
  const using = usingLine(known, name.trim() || student);
  const starters = lessonStarters(known, profile, student);

  return <div id='lesson-helper' data-lesson-helper className='flex h-full min-h-0 flex-col'>
    <p className='line-clamp-2 shrink-0 border-b border-slate-200 px-3 py-1.5 text-xs leading-5 text-slate-600'>
      <span className='font-semibold text-violet-800'>Only you see this.</span>{' '}
      {using ? <>Using: <span className='font-semibold text-slate-800'>{using}</span></> : 'Open a lesson plan or add tiles to give it more to go on.'}
    </p>
    {onStudent && !student && <form className='flex shrink-0 items-center gap-2 border-b border-slate-200 px-3 py-1.5' onSubmit={(event) => { event.preventDefault(); applyName(); event.currentTarget.querySelector('input')?.blur(); }}>
      <label htmlFor='lesson-helper-student' className='shrink-0 text-xs font-semibold text-slate-600'>Student</label>
      <input id='lesson-helper-student' value={name} maxLength={100} onChange={(event) => setName(event.target.value)} onBlur={applyName} placeholder='Name, to use past notes' autoComplete='off'
        className='min-h-9 min-w-0 flex-1 rounded-lg border border-slate-300 px-2 text-sm focus:border-violet-500 focus:outline-none focus:ring-2 focus:ring-violet-200' />
    </form>}
    <div ref={list} className='min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain px-3 py-3' aria-live='polite'>
      {messages.length === 0 && <p className='text-sm leading-6 text-slate-600'>Ask for words, ideas or a reminder. Answers are short so you can keep teaching.</p>}
      {messages.map((message, index) => message.role === 'user'
        ? <p key={index} className='ml-auto w-fit max-w-[90%] whitespace-pre-wrap rounded-2xl bg-violet-600 px-3 py-2 text-sm leading-6 text-white'>{message.shown || message.text}</p>
        : <div key={index} data-helper-answer className='w-fit max-w-[95%] rounded-2xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm leading-6 text-slate-900'>
          {message.text && <p className='whitespace-pre-wrap'>{message.text}</p>}
          {message.words?.length > 0 && <>
            <div className='mt-1.5 flex flex-wrap gap-1.5'>
              {message.words.map((item) => <button key={item.word} type='button' data-helper-word disabled={wordsDisabled} onClick={() => onWord?.(item.tiles)}
                title={`Put ${item.tiles.join(' ')} on the board`}
                className={`min-h-9 rounded-full border border-violet-300 bg-white px-3 text-sm font-semibold text-violet-800 hover:bg-violet-50 disabled:opacity-50 ${focus}`}>{item.word}</button>)}
            </div>
            <p className='mt-1.5 text-xs text-slate-500'>Tap a word to put its tiles on the board.</p>
          </>}
        </div>)}
      {busy && <p role='status' className='text-sm text-slate-500'>Thinking…</p>}
      {error && <div role='alert' className='flex flex-wrap items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-800'>
        <span className='min-w-0 flex-1'>{error}</span>
        {messages.at(-1)?.role === 'user' && <button type='button' onClick={() => retry(applyName())} className={`inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-lg border border-rose-300 bg-white px-3 text-xs font-semibold text-rose-800 hover:bg-rose-100 ${focus}`}><RotateCcw className='h-3.5 w-3.5' aria-hidden='true' />Try again</button>}
      </div>}
    </div>
    <div className='shrink-0 border-t border-slate-200 px-3 py-2'>
      <div className='mb-2 flex gap-1.5 overflow-x-auto pb-1'>
        {starters.map((starter) => <button key={starter.label} type='button' disabled={busy} onClick={() => ask(starter.text, starter.label)} className={`min-h-9 shrink-0 rounded-full border border-slate-300 px-3 text-xs font-semibold text-slate-700 hover:border-violet-400 hover:text-violet-800 disabled:opacity-50 ${focus}`}>{starter.label}</button>)}
      </div>
      <form className='flex gap-2' onSubmit={(event) => { event.preventDefault(); ask(draft); }}>
        <label htmlFor='lesson-helper-input' className='sr-only'>Ask about this lesson</label>
        <input id='lesson-helper-input' value={draft} maxLength={1500} onChange={(event) => setDraft(event.target.value)} placeholder='Ask about this lesson…' autoComplete='off'
          className='min-h-11 min-w-0 flex-1 rounded-xl border border-slate-300 px-3 text-base focus:border-violet-500 focus:outline-none focus:ring-2 focus:ring-violet-200' />
        <button type='submit' disabled={busy || !draft.trim()} aria-label='Send' className={`inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-violet-600 text-white hover:bg-violet-700 disabled:opacity-50 ${focus}`}><Send className='h-4 w-4' aria-hidden='true' /></button>
      </form>
    </div>
  </div>;
}

export function HelperTabLabel() {
  return <span className='inline-flex items-center justify-center gap-1'><Sparkles className='h-3.5 w-3.5' aria-hidden='true' />Helper</span>;
}
