import { useEffect, useState } from 'react';
import { Trash2 } from 'lucide-react';

// Removing every picture and worksheet from the lesson is a plain, labelled action at the end of
// the list. It asks once more before it happens, and the question goes away on its own.
export default function RemoveAllPictures({ count, onRemove, disabled = false }) {
  const [asking, setAsking] = useState(false);
  useEffect(() => {
    if (!asking) return undefined;
    const timer = setTimeout(() => setAsking(false), 6000);
    return () => clearTimeout(timer);
  }, [asking]);
  const base = 'inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl px-3 text-sm font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 disabled:opacity-50';
  return <div data-remove-all-pictures className='mt-4 border-t border-slate-200 pt-3'>
    {asking ? <div role='alert' className='rounded-xl bg-rose-50 p-2'>
      <p className='px-1 pb-2 text-sm text-rose-900'>Remove all {count} pictures and worksheets from this lesson? Your student’s board loses them too.</p>
      <div className='flex gap-2'>
        <button type='button' disabled={disabled} onClick={() => { setAsking(false); onRemove(); }} className={`${base} flex-1 bg-rose-600 text-white hover:bg-rose-700 focus-visible:outline-rose-600`}>Remove all</button>
        <button type='button' data-cancel-remove autoFocus onClick={() => setAsking(false)} className={`${base} flex-1 bg-white text-slate-700 ring-1 ring-inset ring-slate-300 hover:bg-slate-50 focus-visible:outline-violet-500`}>Keep them</button>
      </div>
    </div> : <button type='button' disabled={disabled} onClick={() => setAsking(true)} className={`${base} w-full text-rose-700 hover:bg-rose-50 focus-visible:outline-rose-600`}>
      <Trash2 className='h-4 w-4' aria-hidden='true' />Remove all pictures and worksheets ({count})</button>}
  </div>;
}
