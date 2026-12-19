// Letter tile colours by sound type, shared by the whiteboard, the games and the public site,
// so a vowel looks like a vowel everywhere a student sees one. Each pairs a fill with a darker
// edge; letters are always dark ink on the fill.
export const TILE_COLORS = {
  vowel: { fill: '#fde68a', edge: '#d97706' },
  consonant: { fill: '#ffffff', edge: '#94a3b8' },
  team: { fill: '#bfdbfe', edge: '#3b82f6' },
};

// One tile shape everywhere, as fractions of the tile's height: corner radius, side edge and
// the deeper bottom edge. The home page's .letter-tile uses the same proportions in em.
export const TILE_SHAPE = { radius: 0.185, edge: 0.027, bottom: 0.1 };
export const TILE_FONT = { family: "'Lexend Variable', 'Lexend Fallback', ui-sans-serif, system-ui, sans-serif", weight: 600, ink: '#0f172a' };
