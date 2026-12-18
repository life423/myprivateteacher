import { useEffect, useRef, useState } from 'react';
import '@fontsource-variable/lexend';
import { Maximize2 } from 'lucide-react';
import { matchingLetters } from './materialsView.js';
import { BOX_COUNTS, MAX_TILES, tileKind } from '../../../shared/tiles.js';
import { TILE_COLORS } from '../../../shared/tileColors.js';
import TeachingMarks from './TeachingMarks.jsx';
import { TEACHING_MARKS } from '../../../shared/teachingMarks.js';

// The tutor's tile controls, a card in the side column: add tiles, change a selected one,
// send them all home, clear them, and set the sound boxes.
export default function TileBar({ count, selected, onAdd, onEdit, onCancelEdit, onReset, onClear, boxes, onBoxes, boxTaps = [], onResetSoundBoxes, onShowSoundBoxes, onAddMark, onBrowseMarks, marksDisabled = false, query = '', embedded = false, canAdd = true, tiles = [], toolsOn = false }) {
  const [text, setText] = useState('');
  const [note, setNote] = useState(null);
  const [armed, setArmed] = useState(false);
  const inputRef = useRef(null);

  useEffect(() => {
    if (!selected) return;
    setText('');
    inputRef.current?.focus();
  }, [selected?.id]);

  useEffect(() => {
    if (!armed) return undefined;
    const timer = setTimeout(() => setArmed(false), 3000);
    return () => clearTimeout(timer);
  }, [armed]);

  useEffect(() => {
    if (!note) return undefined;
    const timer = setTimeout(() => setNote(null), 4000);
    return () => clearTimeout(timer);
  }, [note]);

  const submit = (event) => {
    event.preventDefault();
    if (selected) {
      if (onEdit(text)) setText('');
      else setNote('Letters only, up to 4');
      return;
    }
    const { added, skipped, full } = onAdd(text);
    if (added) setText('');
    if (skipped) setNote(`Skipped ${skipped}: letters only, up to 4 each`);
    else if (full) setNote(`That’s the ${MAX_TILES}-tile limit`);
  };

  const pill = 'rounded-full px-3 py-2 text-sm font-semibold disabled:opacity-40';

  const choices = matchingLetters(query);
  if (!canAdd) return <section aria-label='Letter tiles' className='flex flex-col gap-3'>
    {boxes > 0 && onShowSoundBoxes && <button type='button' onClick={onShowSoundBoxes} className='min-h-11 rounded-lg border border-violet-200 px-2 text-xs font-semibold text-violet-700 hover:bg-violet-50'>Show sound boxes in view</button>}
    <p className='text-xs leading-relaxed text-slate-600'>{toolsOn ? 'Move your tutor’s tiles on the board.' : 'Your tutor controls when you can move the letter tiles.'}</p>
    <ul aria-label='Available letter tiles' className='flex flex-wrap gap-2'>{tiles.filter((tile) => tile.text.toLowerCase().includes(query.trim().toLowerCase())).map((tile) => <li key={tile.id} style={{ background: (TILE_COLORS[tile.kind] || TILE_COLORS.consonant).fill, borderColor: (TILE_COLORS[tile.kind] || TILE_COLORS.consonant).edge }} className='min-w-11 rounded-[10px] border border-b-[3px] px-3 py-1.5 text-center font-head text-lg font-semibold text-slate-900'>{tile.text}</li>)}</ul>
    {!tiles.length && <p className='text-sm text-slate-500'>Your tutor hasn’t added letter tiles yet.</p>}
  </section>;
  return (
    <section aria-label='Letter tiles' className={embedded ? 'flex flex-col gap-3' : 'flex flex-col gap-3 rounded-2xl bg-white p-3 shadow'}>
      <div>
        <p id='sound-boxes-label' className='mb-1.5 text-xs font-semibold text-slate-600'>
          Sound boxes
        </p>
        <div role='group' aria-labelledby='sound-boxes-label' className='grid grid-cols-5 gap-1'>
          {BOX_COUNTS.map((n) => (
            <button
              key={n}
              type='button'
              aria-pressed={boxes === n}
              onClick={() => onBoxes(n)}
              className={`min-h-11 rounded-lg py-1.5 text-sm font-bold ${boxes === n ? 'bg-violet-600 text-white' : 'bg-slate-50 text-slate-700 hover:bg-violet-50'}`}
            >
              {n === 0 ? 'Off' : n}
            </button>
          ))}
        </div>
        {boxes > 0 && <>
          <p role='status' className='mt-2 text-xs text-slate-600'>{boxTaps.length} of {boxes} sound boxes tapped</p>
          <div className='mt-1 flex flex-wrap gap-1'>
            <button type='button' onClick={onResetSoundBoxes} disabled={!boxTaps.length} className='min-h-11 rounded-lg px-2 text-xs font-semibold text-slate-600 hover:bg-violet-50 disabled:opacity-40'>Reset counters</button>
            {onShowSoundBoxes && <button type='button' onClick={onShowSoundBoxes} className='min-h-11 rounded-lg px-2 text-xs font-semibold text-violet-700 hover:bg-violet-50'>Show boxes in view</button>}
          </div>
        </>}
      </div>
      <form onSubmit={submit} className='flex items-center gap-2'>
        <label htmlFor='tile-input' className='sr-only'>
          {selected ? 'Change the selected tile' : 'Add tiles'}
        </label>
        <input
          id='tile-input'
          ref={inputRef}
          value={text}
          onChange={(event) => setText(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Escape' && selected) onCancelEdit();
          }}
          placeholder={selected ? `“${selected.text}” to…` : 'sh i p'}
          autoComplete='off'
          autoCapitalize='off'
          spellCheck={false}
          className='min-w-0 flex-1 rounded-xl border-2 border-slate-200 px-3 py-2 font-mono text-lg text-slate-900 focus:border-violet-500 focus:outline-none'
        />
        <button type='submit' className={`${pill} min-h-11 bg-violet-600 text-white hover:bg-violet-700`}>
          {selected ? 'Change' : 'Add'}
        </button>
      </form>
      <p className='-mt-1 text-xs text-slate-500'>
        {selected ? (
          <>
            Type the new letters, or{' '}
            <button type='button' onClick={onCancelEdit} className='font-semibold text-violet-700 underline'>
              cancel
            </button>
            .
          </>
        ) : (
          'Spaces between tiles. Click a tile to change it.'
        )}
      </p>
      {onBrowseMarks && <button type="button" aria-haspopup="dialog" onClick={onBrowseMarks}
        className="flex min-h-11 items-center justify-between gap-2 rounded-xl border border-violet-200 bg-violet-50 px-3 text-sm font-semibold text-violet-800 hover:bg-violet-100 focus-visible:outline-violet-600">
        Teaching marks <Maximize2 size={16} aria-hidden="true" />
      </button>}
      {onAddMark && query.trim() && TEACHING_MARKS.some(mark => `${mark.label} ${mark.id}`.toLowerCase().includes(query.trim().toLowerCase())) &&
        <TeachingMarks onAdd={onAddMark} disabled={marksDisabled} query={query} />}
      <div>
        <div className="mb-2 flex items-center justify-between gap-2 text-xs font-semibold text-slate-600">
          <h2>Letters and sounds</h2>
          <span>{count}/{MAX_TILES}</span>
        </div>
        <div aria-label='Letter choices' className='grid grid-cols-[repeat(auto-fit,minmax(44px,1fr))] gap-1.5'>
          {choices.map((letter) => <button key={letter} type='button' disabled={count >= MAX_TILES} aria-label={`Add ${letter} tile`} onClick={() => onAdd(letter)} style={{ background: TILE_COLORS[tileKind(letter)].fill, borderColor: TILE_COLORS[tileKind(letter)].edge }} className='min-h-11 rounded-[10px] border border-b-[3px] px-1 font-head text-lg font-semibold text-slate-900 transition-transform hover:-translate-y-0.5 active:translate-y-0 disabled:opacity-40 motion-reduce:transition-none'>{letter}</button>)}
        </div>
        {!choices.length && <p className='text-xs text-slate-500'>No letter choices match. You can still type tiles above.</p>}
      </div>
      <div className='grid grid-cols-2 gap-2'>
        <button type='button' onClick={onReset} disabled={!count} className={`${pill} border border-slate-300 text-slate-700 hover:bg-slate-50`}>
          Back to tray
        </button>
        <button
          type='button'
          disabled={!count}
          onClick={() => {
            if (!armed) return setArmed(true);
            setArmed(false);
            onClear();
          }}
          className={`${pill} ${armed ? 'bg-rose-600 text-white' : 'border border-slate-300 text-slate-700 hover:bg-slate-50'}`}
        >
          {armed ? 'Sure?' : 'Clear tiles'}
        </button>
      </div>
      {note && (
        <p role='status' className='text-xs font-semibold text-amber-700'>
          {note}
        </p>
      )}
    </section>
  );
}
