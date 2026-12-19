import { TILE_COLORS, TILE_FONT } from '../../../shared/tileColors.js';

// A word as small letter tiles, one per sound spelling, in the app's sound colours: the label of
// a sound picture card. parts: [{ text: 'sh', tone: 'consonant' }, { text: 'i', tone: 'vowel' }, …]
export default function WordTiles({ parts, label, className = '' }) {
  return (
    <span role='img' aria-label={label} data-word-tiles className={`inline-flex flex-wrap gap-[3px] ${className}`}>
      {parts.map((part, index) => {
        const colors = TILE_COLORS[part.tone] || TILE_COLORS.consonant;
        return <span key={index} aria-hidden='true' style={{ background: colors.fill, borderColor: colors.edge, fontFamily: TILE_FONT.family, color: TILE_FONT.ink }}
          className='inline-grid h-[1.45em] min-w-[1.25em] place-items-center rounded-[0.3em] border border-b-2 px-[0.2em] text-[13px] font-semibold leading-none'>{part.text}</span>;
      })}
    </span>
  );
}
