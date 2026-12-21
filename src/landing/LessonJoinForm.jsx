import { forwardRef, useId, useImperativeHandle, useRef, useState } from 'react';
import { ArrowRight, KeyRound } from 'lucide-react';
import { navigate } from '../router.jsx';
import { isRoomCode } from '../../shared/whiteboard.js';
import CodeBoxes, { CODE_LENGTH } from './CodeBoxes.jsx';

// Students type the tutor's 4-digit code and go straight into the lesson: no account and no
// second join page. The fourth number joins on its own. Used in the header's Join dialog ("dialog",
// with a Join button for anyone who prefers it) and as one quiet line in the hero ("strip").
const LessonJoinForm = forwardRef(function LessonJoinForm({ variant = 'dialog' }, ref) {
  const fieldId = useId();
  const hintId = `${fieldId}-hint`;
  const input = useRef(null);
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [joining, setJoining] = useState(false);
  const overflowed = useRef(false);
  useImperativeHandle(ref, () => ({ open: () => requestAnimationFrame(() => input.current?.focus({ preventScroll: true })) }), []);

  const join = (value) => {
    if (!isRoomCode(value)) {
      setError(`Type all ${CODE_LENGTH} numbers from your tutor.`);
      input.current?.focus();
      return;
    }
    setJoining(true);
    navigate(`/whiteboard/${value}`);
  };
  const strip = variant === 'strip';
  const hint = error || (strip ? 'No account needed.' : 'No account needed. Just your lesson code.');

  return (
    <form id={strip ? undefined : 'join-lesson'} noValidate onSubmit={(event) => { event.preventDefault(); join(code); }} className={strip ? 'join-strip' : ''} aria-label='Join your lesson'>
      <label htmlFor={fieldId} className={strip ? 'join-strip-label' : 'block text-base leading-relaxed text-slate-700'}>
        {strip ? <><KeyRound className='h-4 w-4 shrink-0 text-tile-vowel-edge' aria-hidden='true' /> Got a lesson code?</> : 'Type the 4-digit code from your tutor.'}
      </label>
      <div className={`flex items-center gap-3 ${strip ? '' : 'mt-4 flex-wrap'}`}>
        <CodeBoxes
          ref={input}
          id={fieldId}
          size={strip ? 'sm' : 'lg'}
          value={code}
          describedBy={hintId}
          invalid={Boolean(error)}
          done={joining}
          onOverflow={() => { overflowed.current = true; setError(`Lesson codes have ${CODE_LENGTH} numbers. Check the code and type it again.`); }}
          onChange={(digits) => {
            setCode(digits);
            // Too many numbers pasted: say so, and never join whatever the first four happen to be.
            if (overflowed.current) { overflowed.current = false; return; }
            if (digits.length < CODE_LENGTH) setError('');
            else if (digits !== code) join(digits);
          }}
        />
        {!strip && <button type='submit' className='join-go' disabled={joining}>
          {joining ? 'Joining…' : 'Join'} <ArrowRight className='h-4 w-4' aria-hidden='true' />
        </button>}
      </div>
      <p id={hintId} role={error ? 'alert' : undefined} className={`join-hint ${error ? 'is-error' : ''} ${strip && !error ? 'sr-only' : ''}`}>{hint}</p>
    </form>
  );
});

export default LessonJoinForm;
