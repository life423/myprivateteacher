import { guideRows } from './guides.js';
import { memo } from 'react';
import { EraserMarker, PenMarker } from './Markers.jsx';
import { HIGHLIGHT, INK } from './board.js';
import { CELL_WIDTH, LETTERS, STAGE, STRIP, boardRect, stripRect } from '../../../shared/whiteboard.js';
import { soundBoxes } from '../../../shared/tiles.js';
import { TILE_FONT } from '../../../shared/tileColors.js';

// Letter highlights: violet under the student's hand, blue under the tutor's.
// A letter a hand points at lights up in the hands' blue. `pointed` is those letters as one string.
function letterTone(letter, pointed) {
  if (!pointed.includes(letter)) return { cell: 'fill-white stroke-slate-200', text: 'fill-slate-800', width: 3 };
  return { cell: 'fill-blue-100 stroke-blue-500', text: 'fill-blue-800', width: 5 };
}

// The bottom layer: the alphabet strip (unless hidden), the board, its guide lines and the sound boxes.
export const Backdrop = memo(function Backdrop({ pointed, strip, boxes, boxFrame = null, lines, viewBox, bar = false, activeBox = null, boxTaps = [] }) {
  const board = boardRect(strip);
  const cells = stripRect(strip);
  return (
    <svg viewBox={viewBox} preserveAspectRatio='xMidYMid meet' className='absolute inset-0 h-full w-full' aria-hidden='true'>
      <rect width={STAGE.width} height={STAGE.height} rx='28' className='fill-slate-100' />
      {strip &&
        !bar && // the alphabet has its own bar (phones): no second alphabet on the board
        LETTERS.map((letter, i) => {
          const tone = letterTone(letter, pointed);
          const x = STRIP.x + i * CELL_WIDTH;
          return (
            <g key={letter}>
              <rect x={x + 3} y={cells.y} width={CELL_WIDTH - 6} height={cells.height} rx='14' strokeWidth={tone.width} className={tone.cell} />
              <text
                x={x + CELL_WIDTH / 2}
                y={cells.y + cells.height / 2}
                textAnchor='middle'
                dominantBaseline='central'
                className={tone.text}
                style={{ fontFamily: TILE_FONT.family, fontSize: Math.round(58 * Math.min(1, (cells.height + 20) / (STRIP.height + 20))), fontWeight: TILE_FONT.weight }}
              >
                {letter}
              </text>
            </g>
          );
        })}
      <rect x={board.x} y={board.y} width={board.width} height={board.height} rx='20' strokeWidth='3' className='fill-white stroke-slate-200' />
      {/* Handwriting lines: top line, dashed midline, and a slightly stronger baseline per row. */}
      {guideRows(board, lines).map((row) => (
        <g key={row.top} strokeWidth='3'>
          <line x1={board.x + 40} x2={board.x + board.width - 40} y1={row.top} y2={row.top} className='stroke-slate-200' />
          <line x1={board.x + 40} x2={board.x + board.width - 40} y1={row.mid} y2={row.mid} strokeDasharray='16 14' className='stroke-slate-200' />
          <line x1={board.x + 40} x2={board.x + board.width - 40} y1={row.base} y2={row.base} className='stroke-slate-300' />
        </g>
      ))}
      {soundBoxes(boxes, boxFrame).map((box, index) => {
        const pressed = boxTaps.includes(index);
        const cx = box.x + box.width / 2, cy = box.y + box.height / 2;
        return <g key={index}>
          <rect data-sound-box={index} data-sound-pressed={pressed ? 'true' : 'false'} data-drop-target={activeBox === index ? 'true' : undefined}
            x={box.x} y={box.y} width={box.width} height={box.height} rx='16' strokeWidth='4'
            strokeDasharray={activeBox === index || pressed ? undefined : '14 10'}
            className={activeBox === index || pressed ? 'fill-violet-50 stroke-violet-500' : 'fill-slate-50 stroke-slate-400'} />
          <circle cx={cx} cy={cy} r='25' strokeWidth='3' className={pressed ? 'fill-violet-600 stroke-violet-600' : 'fill-white stroke-violet-300'} />
          {pressed ? <path d={`M${cx - 11} ${cy}l8 8 15-18`} fill='none' stroke='white' strokeWidth='5' strokeLinecap='round' strokeLinejoin='round' /> : <circle cx={cx} cy={cy} r='7' className='fill-violet-200' />}
        </g>;
      })}

    </svg>
  );
});

// Each person's pen or eraser where they are. (The hands are shared, and drawn separately.)
export function Marker({ kind, x, y, by, smooth }) {
  if (kind === 'pen') return <PenMarker x={x} y={y} color={INK[by]} smooth={smooth} />;
  if (kind === 'highlighter') return <PenMarker x={x} y={y} color={HIGHLIGHT} smooth={smooth} />;
  if (kind === 'eraser') return <EraserMarker x={x} y={y} smooth={smooth} />;
  return null;
}
