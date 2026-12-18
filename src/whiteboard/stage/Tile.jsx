import { TILE_HEIGHT, tileWidth } from '../../../shared/tiles.js';
// Default colour groups. Each tile stores its kind, so a tutor's own scheme can replace these later.
import { TILE_COLORS, TILE_FONT, TILE_SHAPE } from '../../../shared/tileColors.js';
const HOLDER = { tutor: '#2563eb', student: '#7c3aed' };
const SMOOTH = 'motion-safe:transition-transform motion-safe:duration-100 motion-safe:ease-out';

// The tile's look, in stage units, from the shape the home page uses: a thin edge with a deeper
// bottom edge, so it reads like a key you can press.
const RADIUS = Math.round(TILE_HEIGHT * TILE_SHAPE.radius);
const SIDE = Math.round(TILE_HEIGHT * TILE_SHAPE.edge);
const BOTTOM = Math.round(TILE_HEIGHT * TILE_SHAPE.bottom);

// A letter tile. While someone holds it, it lifts and takes their colour on its edge.
export default function Tile({ tile, mine, selected = false, removable = false }) {
  const width = tileWidth(tile.text);
  const colors = TILE_COLORS[tile.kind] || TILE_COLORS.consonant;
  const lifted = Boolean(tile.heldBy);
  const draggingHere = tile.heldBy === mine;
  let edge = colors.edge;
  if (lifted) edge = HOLDER[tile.heldBy];
  if (selected) edge = '#7c3aed';
  const side = lifted || selected ? SIDE + 4 : SIDE;
  return (
    <g
      data-letter-tile={tile.id}
      pointerEvents='none'
      className={draggingHere ? '' : SMOOTH}
      style={{ transform: `translate(${tile.x}px, ${tile.y}px)` }}
    >
      {lifted && <rect x='6' y='12' width={width} height={TILE_HEIGHT} rx={RADIUS} fill='#0f172a' opacity='0.2' />}
      <rect width={width} height={TILE_HEIGHT} rx={RADIUS} fill={edge} />
      <rect x={side} y={side} width={width - side * 2} height={TILE_HEIGHT - side - BOTTOM} rx={RADIUS - side} fill={colors.fill} />
      <text
        x={width / 2}
        y={(TILE_HEIGHT - BOTTOM + side) / 2 + 2}
        textAnchor='middle'
        dominantBaseline='central'
        fill={TILE_FONT.ink}
        style={{ fontFamily: TILE_FONT.family, fontSize: 70, fontWeight: TILE_FONT.weight }}
      >
        {tile.text}
      </text>
      {removable && (
        <g transform={`translate(${width} 0)`}>
          <circle r='20' fill='#ffffff' stroke='#94a3b8' strokeWidth='3' />
          <path d='M -7 -7 L 7 7 M 7 -7 L -7 7' stroke='#475569' strokeWidth='4' strokeLinecap='round' />
        </g>
      )}
    </g>
  );
}
