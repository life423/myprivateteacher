import { useEffect, useState } from 'react';
import { FileText, Gamepad2, Plus } from 'lucide-react';
import { TILE_COLORS } from '../../../shared/tileColors.js';
import { tileKind } from '../../../shared/tiles.js';

function CardImage({ card, loadImage }) {
  const [src, setSrc] = useState(null);
  useEffect(() => {
    let live = true;
    setSrc(null);
    Promise.resolve().then(() => loadImage?.(card.id)).then((value) => { if (live) setSrc(value || null); }).catch(() => {});
    return () => { live = false; };
  }, [card.id, loadImage]);
  return src ? <img src={src} alt='' draggable={false} className='h-full w-full object-contain' /> : <span className='h-full w-full animate-pulse bg-slate-100' />;
}

const Tile = ({ text, big }) => {
  const tone = TILE_COLORS[tileKind(text)];
  return <span style={{ background: tone.fill, borderColor: tone.edge }}
    className={`inline-flex items-center justify-center rounded-md border border-b-[3px] font-semibold text-slate-900 ${big ? 'h-9 min-w-9 px-1.5 text-lg' : 'h-7 min-w-7 px-1 text-sm'}`}>{text}</span>;
};

const Heading = ({ children }) => <h3 className='mb-1.5 text-xs font-bold uppercase tracking-wide text-slate-500'>{children}</h3>;
const pick = 'flex min-w-0 flex-col gap-1 rounded-xl border border-slate-200 bg-white p-1 text-left hover:border-violet-300 hover:bg-violet-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-violet-500 disabled:cursor-not-allowed disabled:opacity-50';

// Everything that matches the dock search, grouped, with one tap to put each on the board.
export default function DockResults({ found, query, loadImage, srcFor, disabled, onAddTiles, onPlaceCard, onPlacePicture, onOpenSheet, onOpenGame, note }) {
  if (!found) return null;
  const { tiles, sounds, pictures, sheets, games } = found;
  const empty = !tiles.length && !sounds.length && !pictures.length && !sheets.length && !games.length;
  return <div data-dock-results className='space-y-4'>
    {note && <p role='status' className='text-xs font-semibold text-amber-700'>{note}</p>}
    {empty && <p className='text-sm leading-6 text-slate-600'>Nothing matches “{query}”. Try a sound like sh, a word like ship, or a picture name.</p>}
    {tiles.length > 0 && <section aria-label='Tiles'>
      <Heading>Tiles</Heading>
      <button type='button' disabled={disabled} onClick={() => onAddTiles(tiles)} aria-label={`Add tiles ${tiles.join(' ')}`}
        className='flex w-full items-center gap-2 rounded-xl border border-slate-200 bg-white p-2 hover:border-violet-300 hover:bg-violet-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-violet-500 disabled:opacity-50'>
        <span className='flex min-w-0 flex-1 flex-wrap gap-1'>{tiles.map((tile, index) => <Tile key={index} text={tile} big />)}</span>
        <span className='inline-flex shrink-0 items-center gap-1 text-xs font-bold text-violet-700'><Plus className='h-4 w-4' aria-hidden='true' />Add</span>
      </button>
    </section>}
    {sounds.length > 0 && <section aria-label='Sounds'>
      <Heading>Sounds</Heading>
      <div className='space-y-2'>{sounds.map(({ sound, cards }) => <div key={sound.id} className='flex items-start gap-2'>
        <span className='flex w-16 shrink-0 flex-col items-center gap-1 pt-1'><Tile text={sound.label} big /><span className='text-center text-[11px] leading-tight text-slate-600'>{sound.keyword}</span></span>
        {cards.length ? <span className='grid min-w-0 flex-1 grid-cols-2 gap-1.5'>{cards.map((card) => <button key={card.id} type='button' disabled={disabled} className={pick} onClick={() => onPlaceCard(card)} aria-label={`Add ${card.title}`}>
          <span className='flex aspect-square items-center justify-center overflow-hidden rounded-lg bg-slate-50'><CardImage card={card} loadImage={loadImage} /></span>
          <span className='truncate text-[11px] font-semibold text-slate-800'>{card.title}</span>
        </button>)}</span> : <span className='pt-2 text-xs text-slate-500'>No mouth card for this sound yet.</span>}
      </div>)}</div>
    </section>}
    {pictures.length > 0 && <section aria-label='Pictures'>
      <Heading>Pictures</Heading>
      <div className='grid grid-cols-3 gap-1.5'>{pictures.map(({ card, picture }) => {
        const item = card || picture;
        return <button key={item.id} type='button' disabled={disabled} className={pick} onClick={() => card ? onPlaceCard(card) : onPlacePicture(picture)} aria-label={`Add ${item.title || 'picture'}`}>
          <span className='flex aspect-square items-center justify-center overflow-hidden rounded-lg bg-slate-50'>{card ? <CardImage card={card} loadImage={loadImage} /> : <img src={srcFor(picture.id)} alt='' loading='lazy' className='h-full w-full object-contain' />}</span>
          <span className='truncate text-[11px] font-semibold text-slate-800'>{item.title || 'Picture'}</span>
        </button>;
      })}</div>
    </section>}
    {sheets.length > 0 && <section aria-label='Worksheets'>
      <Heading>Worksheets</Heading>
      <ul className='space-y-1'>{sheets.map((sheet) => <li key={sheet.id}><button type='button' onClick={() => onOpenSheet(sheet)} aria-label={`Open ${sheet.title || 'worksheet'}`}
        className='flex min-h-11 w-full items-center gap-2 rounded-xl border border-slate-200 bg-white px-2 text-left text-sm font-semibold text-slate-800 hover:border-violet-300 hover:bg-violet-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-violet-500'>
        <FileText className='h-4 w-4 shrink-0 text-violet-700' aria-hidden='true' /><span className='truncate'>{sheet.title || 'Worksheet'}</span></button></li>)}</ul>
    </section>}
    {games.length > 0 && <section aria-label='Games'>
      <Heading>Games</Heading>
      <ul className='space-y-1'>{games.map((game) => <li key={game.id}><button type='button' disabled={disabled} onClick={() => onOpenGame(game)} aria-label={game.open}
        className='flex min-h-11 w-full items-center gap-2 rounded-xl border border-slate-200 bg-white px-2 text-left text-sm font-semibold text-slate-800 hover:border-violet-300 hover:bg-violet-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-violet-500 disabled:opacity-50'>
        <Gamepad2 className='h-4 w-4 shrink-0 text-violet-700' aria-hidden='true' /><span className='truncate'>{game.name}</span><span className='ml-auto shrink-0 text-xs font-medium text-slate-500'>{game.skill}</span></button></li>)}</ul>
    </section>}
  </div>;
}
