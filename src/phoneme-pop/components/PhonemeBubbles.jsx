import { photoFor } from '../../articulation/ArticulationCard.jsx';
import { phonemeArticulationById } from '../../data/phonemeArticulation.js';
import { Volume2, X } from 'lucide-react';
import { phonemeSymbols } from '../data/phonemeSymbols.js';

const FEEDBACK_TEXT = {
  'wrong-order': 'Check your order and try again!',
  incomplete: 'Use all the sounds!',
};

export default function PhonemeBubbles({ tiles, size, checked, mouth, selected, feedback, locked, onTileClick, onCheck, onHearWord, onHearSound }) {
  const card = mouth && phonemeArticulationById(selected.at(-1)?.voice);
  const extra = tiles.length > size;
  const photo = card && photoFor(card.photoKey);
  return (
    <div data-slot='pop-bubbles' className='w-full flex flex-col items-center gap-4 sm:gap-5'>
      <div className='flex items-center gap-3'>
        <p className='text-center text-base sm:text-lg font-semibold text-purple-700'>{extra ? `Choose ${size} sounds. Leave one out.` : 'Put the sounds back in order!'}</p>
        {onHearWord && <button
          type='button'
          onClick={onHearWord}
          aria-label='Hear the word again'
          className='flex size-11 shrink-0 items-center justify-center rounded-full bg-white p-2 text-purple-600 shadow hover:bg-purple-50'
        >
          <Volume2 className='w-5 h-5' aria-hidden='true' />
        </button>}
      </div>

      <div className='pop-tray flex w-full flex-wrap items-start justify-center'>
        {tiles.map((tile, i) => {
          const isSelected = selected.some((t) => t.id === tile.id);
          const visual = tile.voice === 'th-voiced' ? { symbol: '👉', hint: 'this' } : phonemeSymbols[tile.sound];
          return (
            <button
              key={tile.id}
              type='button'
              disabled={locked || (!isSelected && selected.length === size)}
              data-sound={tile.sound}
              aria-pressed={isSelected}
              aria-label={visual ? `${tile.sound}, as in ${visual.hint}` : tile.sound}
              onClick={() => onTileClick(tile)}
              className='pop-choice flex min-h-11 min-w-[2.75rem] flex-col items-center gap-1 motion-safe:animate-pop disabled:cursor-default'
              style={{ animationDelay: `${i * 80}ms` }}
            >
              <span className='pop-symbol h-9 sm:h-10 text-2xl sm:text-3xl' aria-hidden='true'>{visual?.symbol}</span>
              <span
                className={`pop-chip grid w-full place-items-center rounded-full py-2 font-bold text-white shadow-xl transition-transform ${
                  isSelected
                    ? 'scale-105 bg-gradient-to-br from-green-600 to-green-700 ring-4 ring-green-300'
                    : 'bg-gradient-to-br from-blue-500 to-sky-600 hover:scale-105'
                }`}
              >
                {tile.sound}
              </span>
              <span className='pop-hint text-sm font-medium text-gray-700' aria-hidden='true'>{visual?.hint}</span>
            </button>
          );
        })}
      </div>

      {mouth && !photo && <p className="grid min-h-20 place-items-center text-center text-sm font-semibold text-slate-600">Choose a tile to see how to make its sound.</p>}
      {photo && <button type="button" onClick={() => onHearSound(card.id)} aria-label="Hear selected sound" data-slot="pop-mouth"
        className="flex max-w-sm items-center gap-3 rounded-xl bg-white p-2 text-left text-sm text-slate-700 shadow-sm">
        <img src={photo} className="size-16 shrink-0 rounded-lg object-cover" alt="" />
        <span><strong className="block text-violet-800">{card.title}</strong>{card.instruction}</span>
        <Volume2 aria-hidden="true" className="size-5 shrink-0 text-violet-700" />
      </button>}
      <div className={`pop-answer flex max-w-full min-h-[4.5rem] flex-wrap items-center justify-center gap-3 rounded-xl bg-white px-4 py-3 shadow-lg sm:flex-row sm:gap-4 ${feedback ? 'ring-4 ring-red-300' : ''}`}>
        <div data-slot='pop-picked' className='flex min-w-[6rem] flex-wrap items-center justify-center gap-2 text-2xl font-bold text-gray-800'>
          {selected.length === 0 ? (
            <span className='text-base font-medium text-gray-500'>Tap the sounds in order</span>
          ) : (
            selected.map((t, idx) => (
              <span key={t.id} className={`flex items-center ${feedback === 'wrong-order' ? 'text-red-700' : ''}`}>
                {t.sound}
                {idx < selected.length - 1 && <span className='mx-1 text-gray-400' aria-hidden='true'>→</span>}
              </span>
            ))
          )}
        </div>
        {onCheck && <button
          type='button'
          onClick={onCheck}
          disabled={locked || checked || selected.length === 0}
          className='min-h-11 whitespace-nowrap rounded-full bg-green-700 px-6 py-2 text-base font-bold text-white transition-colors hover:bg-green-800 disabled:opacity-40'
        >
          Check word
        </button>}
        <p role='status' className='flex items-center gap-2 rounded-lg bg-red-50 px-3 py-2 text-base sm:text-lg font-bold text-red-800 empty:hidden'>
          {feedback || checked ? (
            <>
              <X className='w-5 h-5' aria-hidden='true' />
              {checked ? 'Tap a chosen tile to undo and try again.' : FEEDBACK_TEXT[feedback]}
            </>
          ) : null}
        </p>
      </div>
    </div>
  );
}
