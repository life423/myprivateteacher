import { useState } from 'react';
import { Plus } from 'lucide-react';
import { photoFor } from '../../articulation/ArticulationCard.jsx';
import { phonemeDiagramUrl } from '../../articulation/phonemeDiagrams.js';
import { TILE_COLORS } from '../../../shared/tileColors.js';
import { tileKind } from '../../../shared/tiles.js';
import { PLACE_AS, PLACE_AS_LABEL } from './libraryCatalog.js';
import { cardMatchesSound, soundsForTile } from './soundShelf.js';
import { tilesFor } from './dockFinder.js';

const chip = (on) => `min-h-9 rounded-full px-3 text-xs font-bold focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-violet-500 ${on ? 'bg-violet-600 text-white' : 'bg-white text-slate-700 ring-1 ring-inset ring-slate-200 hover:bg-violet-50'}`;
const action = 'inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl px-3 text-sm font-bold focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-violet-500 disabled:cursor-not-allowed disabled:opacity-50';

// What a letter tile on the board says: its mouth photo and diagram, how to make the sound,
// and one tap to put the mouth card, the keyword's tiles or its sound boxes on the board.
export default function TileSoundCard({ text, library = [], placeAs = 'mouth', onPlaceAs, onPlace, onBuildWord, disabled = false }) {
  const sounds = soundsForTile(text);
  const [chosen, setChosen] = useState(sounds[0]?.id || null);
  const sound = sounds.find((item) => item.id === chosen) || sounds[0];
  if (!sound) return <p className='text-sm leading-6 text-slate-600'>“{text}” isn’t a single sound. Tap one of its letters to see each sound.</p>;
  const card = sound.card;
  const photo = photoFor(card.photoKey), diagram = phonemeDiagramUrl(card);
  const libraryCard = library.find((item) => item.id === `phoneme-${sound.id}`) || library.find((item) => cardMatchesSound(item, sound));
  const word = tilesFor(sound.keyword);
  const tone = TILE_COLORS[tileKind(text)];
  const spellings = sound.graphemes.filter((item) => item !== text.toLowerCase());
  return <div data-tile-sound-card={sound.id} className='space-y-3'>
    {sounds.length > 1 && <div role='radiogroup' aria-label={`Sounds for ${text}`} className='flex flex-wrap gap-1'>
      {sounds.map((item) => <button key={item.id} type='button' role='radio' aria-checked={item.id === sound.id} onClick={() => setChosen(item.id)} className={chip(item.id === sound.id)}>
        {item.title.replace(/ sound$/, '')} · {item.keyword}</button>)}
    </div>}
    <div className='flex items-center gap-3'>
      <span style={{ background: tone.fill, borderColor: tone.edge }} className='inline-flex h-14 min-w-14 items-center justify-center rounded-xl border border-b-4 px-2 text-3xl font-semibold text-slate-900'>{text}</span>
      <div className='min-w-0'>
        <p className='text-base font-bold text-slate-900'>{sound.title} <span className='font-medium text-slate-500'>/{sound.ipa}/</span></p>
        <p className='text-sm text-slate-600'>as in <strong className='text-slate-800'>{sound.keyword}</strong>{spellings.length > 0 && <> · also spelled {spellings.join(', ')}</>}</p>
      </div>
    </div>
    <div className='grid grid-cols-2 gap-2'>
      <figure className='overflow-hidden rounded-xl border border-slate-200 bg-slate-50'>
        {photo ? <img src={photo} alt={`Mouth for ${sound.title}`} className='aspect-square w-full object-cover' /> : <span className='flex aspect-square items-center justify-center text-xs text-slate-500'>No photo yet</span>}
        <figcaption className='px-2 py-1 text-xs font-semibold text-slate-600'>Mouth</figcaption>
      </figure>
      <figure className='overflow-hidden rounded-xl border border-slate-200 bg-white'>
        {diagram ? <img src={diagram} alt={`Diagram for ${sound.title}`} className='aspect-square w-full object-contain' /> : <span className='flex aspect-square items-center justify-center text-xs text-slate-500'>No diagram yet</span>}
        <figcaption className='px-2 py-1 text-xs font-semibold text-slate-600'>Inside the mouth</figcaption>
      </figure>
    </div>
    <p className='text-sm leading-6 text-slate-700'>{card.instruction}</p>
    {libraryCard && <div className='space-y-2 rounded-xl bg-violet-50/60 p-2'>
      <div role='radiogroup' aria-label='Place as' className='flex flex-wrap gap-1'>
        {PLACE_AS.map((option) => <button key={option} type='button' role='radio' aria-checked={placeAs === option} onClick={() => onPlaceAs(option)} className={chip(placeAs === option)}>{PLACE_AS_LABEL[option]}</button>)}
      </div>
      <button type='button' disabled={disabled} onClick={() => onPlace(libraryCard, placeAs)} className={`${action} w-full bg-violet-600 text-white hover:bg-violet-700`}>
        <Plus className='h-4 w-4' aria-hidden='true' />Add {PLACE_AS_LABEL[placeAs].toLowerCase()} to the board</button>
    </div>}
    {word.length > 0 && <div className='flex flex-wrap gap-2'>
      <button type='button' disabled={disabled} onClick={() => onBuildWord(word, false)} className={`${action} flex-1 bg-white text-violet-800 ring-1 ring-inset ring-violet-200 hover:bg-violet-50`}>Add “{sound.keyword}” as tiles</button>
      {word.length >= 2 && word.length <= 5 && <button type='button' disabled={disabled} onClick={() => onBuildWord(word, true)} className={`${action} flex-1 bg-white text-violet-800 ring-1 ring-inset ring-violet-200 hover:bg-violet-50`}>{word.length} sound boxes for “{sound.keyword}”</button>}
    </div>}
  </div>;
}
