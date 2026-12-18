import { TILE_COLORS } from '../../shared/tileColors.js';

// A letter tile for the public site, in the same sound colours as the whiteboard and games.
// kind: 'consonant' (white), 'vowel' (amber) or 'team' (blue). Size it with font-size.
export default function LetterTile({ kind = 'consonant', className = '', children, ...rest }) {
  const colors = TILE_COLORS[kind] || TILE_COLORS.consonant;
  return (
    <span className={`letter-tile ${className}`} style={{ background: colors.fill, borderColor: colors.edge }} {...rest}>
      {children}
    </span>
  );
}
