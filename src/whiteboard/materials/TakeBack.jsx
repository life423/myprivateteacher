import { ArrowBigRight, ArrowBigLeft } from 'lucide-react';

// What the tutor gives the student, the tutor can take back with one tap, and give back again.
// 'row' sits along the bottom of a picture card; 'button' stands on its own in the editor.
export function TakeBackButton({ given, name, onTakeBack, onGiveBack, variant = 'row', disabled = false, giveText = 'Give back' }) {
  if (!onTakeBack || !onGiveBack) return null;
  const label = given ? `Take ${name} back from your student` : giveText === 'Give back' ? `Give ${name} back to your student` : `Give ${name} to your student`;
  const row = variant === 'row';
  const look = given
    ? row ? 'border-slate-100 text-slate-600 hover:bg-rose-50 hover:text-rose-700' : 'border-slate-300 bg-white text-slate-700 hover:border-rose-300 hover:bg-rose-50 hover:text-rose-700'
    : row ? 'border-amber-200 bg-amber-50 text-amber-900 hover:bg-amber-100' : 'border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100';
  const Icon = given ? ArrowBigLeft : ArrowBigRight;
  return (
    <button
      type='button'
      data-take-back={given ? 'take' : 'give'}
      aria-label={label}
      title={given ? 'Remove it from your student’s screen' : 'Put it back on your student’s screen'}
      disabled={disabled}
      onClick={() => (given ? onTakeBack() : onGiveBack())}
      className={`flex min-h-11 min-w-0 items-center justify-center gap-1.5 px-2 py-2 font-bold focus-visible:outline focus-visible:outline-2 focus-visible:outline-violet-500 disabled:opacity-50 ${
        row ? 'border-t text-xs focus-visible:outline-inset' : 'rounded-xl border text-xs focus-visible:outline-offset-2'
      } ${look}`}
    >
      <Icon className='h-4 w-4 shrink-0' aria-hidden='true' />
      {given ? 'Take back' : giveText}
    </button>
  );
}

// A corner label on a card the student no longer has.
export function TakenBackBadge({ text = 'Taken back' }) {
  return (
    <span className='pointer-events-none absolute left-2 top-2 z-10 rounded-full bg-amber-500 px-2 py-0.5 text-xs font-bold text-white shadow'>
      {text}
    </span>
  );
}
