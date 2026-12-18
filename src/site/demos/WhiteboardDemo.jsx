import { useEffect, useRef, useState } from 'react';
import { Eraser, Undo2 } from 'lucide-react';

// The writing paper from the lesson board: handwriting lines (top, dashed midline, baseline)
// and pens. Strokes are kept as points in paper units, so they redraw sharply at any size.
const PENS = [
  { name: 'Ink', color: '#0f172a' },
  { name: 'Blue', color: '#1d4ed8' },
  { name: 'Red', color: '#be123c' },
  { name: 'Green', color: '#047857' },
];
const WIDTH = 1000; // paper units across; height follows the box
const ROWS = 2;

// Where the lines sit in one row, as fractions of the row's height.
const LINE = { top: 0.22, mid: 0.5, base: 0.78 };

function drawPaper(ctx, w, h) {
  ctx.clearRect(0, 0, w, h);
  const row = h / ROWS;
  for (let r = 0; r < ROWS; r++) {
    const y = (f) => Math.round(r * row + f * row) + 0.5;
    ctx.lineWidth = 1.5;
    ctx.setLineDash([]);
    ctx.strokeStyle = '#94a3b8';
    ctx.beginPath(); ctx.moveTo(0, y(LINE.top)); ctx.lineTo(w, y(LINE.top)); ctx.stroke();
    ctx.strokeStyle = '#fda4af';
    ctx.setLineDash([10, 8]);
    ctx.beginPath(); ctx.moveTo(0, y(LINE.mid)); ctx.lineTo(w, y(LINE.mid)); ctx.stroke();
    ctx.setLineDash([]);
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = '#475569';
    ctx.beginPath(); ctx.moveTo(0, y(LINE.base)); ctx.lineTo(w, y(LINE.base)); ctx.stroke();
  }
}

export default function WhiteboardDemo() {
  const canvas = useRef(null);
  const strokes = useRef([]);
  const current = useRef(null);
  const [pen, setPen] = useState(PENS[1].color);
  const [count, setCount] = useState(0); // strokes on the page, for the buttons

  const redraw = () => {
    const el = canvas.current;
    if (!el) return;
    const ctx = el.getContext('2d');
    const scale = el.width / WIDTH;
    drawPaper(ctx, el.width, el.height);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (const stroke of [...strokes.current, current.current].filter(Boolean)) {
      ctx.strokeStyle = stroke.color;
      ctx.lineWidth = 7 * scale;
      ctx.beginPath();
      stroke.points.forEach(([x, y], n) => (n ? ctx.lineTo(x * scale, y * scale) : ctx.moveTo(x * scale, y * scale)));
      if (stroke.points.length === 1) ctx.lineTo(stroke.points[0][0] * scale + 0.1, stroke.points[0][1] * scale);
      ctx.stroke();
    }
  };

  useEffect(() => {
    const el = canvas.current;
    const fit = () => {
      const ratio = window.devicePixelRatio || 1;
      el.width = Math.round(el.clientWidth * ratio);
      el.height = Math.round(el.clientHeight * ratio);
      redraw();
    };
    const resize = new ResizeObserver(fit);
    resize.observe(el);
    return () => resize.disconnect();
  }, []);

  const point = (event) => {
    const box = canvas.current.getBoundingClientRect();
    const unit = WIDTH / box.width;
    return [(event.clientX - box.left) * unit, (event.clientY - box.top) * unit];
  };
  const down = (event) => {
    event.preventDefault();
    canvas.current.setPointerCapture(event.pointerId);
    current.current = { color: pen, points: [point(event)] };
    redraw();
  };
  const move = (event) => {
    if (!current.current) return;
    const events = event.nativeEvent.getCoalescedEvents?.() || [event];
    for (const each of events) current.current.points.push(point(each));
    redraw();
  };
  const up = () => {
    if (!current.current) return;
    strokes.current.push(current.current);
    current.current = null;
    setCount(strokes.current.length);
    redraw();
  };
  const undo = () => { strokes.current.pop(); setCount(strokes.current.length); redraw(); };
  const clear = () => { strokes.current = []; setCount(0); redraw(); };

  return (
    <section className='wb-board site-demo' aria-label='Try it: handwriting paper'>
      <div className='wb-bar flex-wrap gap-2 py-2'>
        <div role='group' aria-label='Pen color' className='flex items-center gap-1.5'>
          {PENS.map(({ name, color }) => (
            <button key={color} type='button' onClick={() => setPen(color)} aria-pressed={pen === color} aria-label={`${name} pen`} title={`${name} pen`} className={`site-pen ${pen === color ? 'is-on' : ''}`}>
              <span style={{ background: color }} />
            </button>
          ))}
        </div>
        <div className='flex items-center gap-1'>
          <button type='button' className='wb-icon' onClick={undo} disabled={!count} aria-label='Undo the last stroke' title='Undo'><Undo2 size={20} aria-hidden='true' /></button>
          <button type='button' className='wb-icon' onClick={clear} disabled={!count} aria-label='Clear the page' title='Clear'><Eraser size={20} aria-hidden='true' /></button>
        </div>
      </div>
      <canvas
        ref={canvas}
        className='site-paper'
        aria-label='Handwriting paper. Draw with a finger, stylus or mouse.'
        role='img'
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
      />
      <p className='wb-message mb-4 px-4'>{count ? 'Tall letters reach the top line. Short ones stop at the dashed line.' : 'Write a word on the lines: try hat or ship.'}</p>
    </section>
  );
}
