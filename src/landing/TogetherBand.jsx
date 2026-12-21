import { useEffect, useRef, useState } from 'react';
import { ArrowRight, RotateCcw, Volume2, VolumeX } from 'lucide-react';
import { Link } from '../router.jsx';
import { Band, SectionHeading } from './blocks.jsx';
import LetterTile from './LetterTile.jsx';
import { ladderCues } from '../../shared/ladderCues.js';
import { popSounds } from '../../shared/popSounds.js';
import { tileKind } from '../../shared/tiles.js';
import { useCueAudio } from './useCueAudio.js';
import { focusRing, textLink } from './ui.js';

// "Two screens, one lesson": the tutor's laptop beside a student's tablet, sharing one board.
// The visitor drags or taps a tile on either screen and the other screen follows a moment later,
// as it does in a real lesson. After the visitor's first move, Maya (a sample student, labelled as
// one) moves a tile on her tablet and it shows up on the laptop. Runs in the browser only.
// "chop" has three sounds and ch is one of them, so it is one tile (TEACHING.md); colours follow
// the whiteboard's own rule (multi-letter tiles are blue).
// Phones have room for one screen at full size, so they show one at a time with a switch: after a
// move, the view flips to the screen the tile reached (Maya's tablet, or the laptop when Maya
// moves), holds it for a moment, then flips back to the laptop. Tapping the switch stops that.
const START = '/whiteboard/teach';
const WORD = 'chop';
export const ANSWER = ['ch', 'o', 'p'];
const TRAY = ['p', 'ch', 'o'];
const SOUNDS = { ch: popSounds.ch, o: popSounds['short-o'], p: popSounds.p };
const SYNC_MS = 320; // how long a move takes to reach the other screen
const MAYA_MS = 1500; // how long after the visitor's first move Maya answers
const FLIP_HOLD_MS = 1400; // phones: how long the view stays on the screen a tile just reached
const PHONE = '(max-width: 639.98px)';
const EMPTY = [null, null, null];

// Board moves, kept pure so they can be tested. A board is three boxes, each a tile id or null.
// Put a tile into a box (the first empty one when no box is given). A tile already on the board
// moves; a tile already in the target box goes back to the tray.
export function placeTile(boxes, id, target = boxes.indexOf(null)) {
  if (target < 0 || target >= boxes.length) return boxes;
  const next = boxes.map((tile) => (tile === id ? null : tile));
  next[target] = id;
  return next;
}
export const removeTile = (boxes, index) => boxes.map((tile, n) => (n === index ? null : tile));
export const checkWord = (boxes) => (!boxes.every(Boolean) ? 'building' : boxes.join() === ANSWER.join() ? 'built' : 'wrong');
// Maya's move: the next sound the word still needs, into its own box if that is free.
export function mayaMove(boxes) {
  const id = ANSWER.find((tile) => !boxes.includes(tile));
  if (!id) return null;
  const own = ANSWER.indexOf(id);
  const target = boxes[own] ? boxes.indexOf(null) : own;
  return target < 0 ? null : { id, target };
}

const reducedMotion = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

function Tile({ id, className = '' }) {
  return <LetterTile kind={tileKind(id)} className={className}>{id}</LetterTile>;
}

// One screen of the shared board. Tiles can be tapped (tray tile → next empty box, box tile → back
// to the tray) or dragged onto a box. Drag uses pointer events, so it works with a mouse, a finger
// or a pen; a tap or Enter on the same button is the fallback.
function Screen({ who, label, boxes, flash, built, onPlace, onRemove, cursor, compact = false }) {
  const [drag, setDrag] = useState(null);
  const press = useRef(null);
  const skipClick = useRef(false);
  const tray = TRAY.filter((id) => !boxes.includes(id));

  const down = (event, id, from) => {
    if (event.button > 0) return;
    press.current = { id, from, x: event.clientX, y: event.clientY, moved: false };
    event.currentTarget.setPointerCapture?.(event.pointerId);
  };
  const move = (event) => {
    const p = press.current;
    if (!p) return;
    if (!p.moved && Math.hypot(event.clientX - p.x, event.clientY - p.y) < 6) return;
    p.moved = true;
    setDrag({ id: p.id, x: event.clientX, y: event.clientY });
  };
  const up = (event) => {
    const p = press.current;
    press.current = null;
    if (!p?.moved) return; // a plain tap: the click handler does the work
    // The browser may follow a drag with a click on the same button; ignore that one click.
    skipClick.current = true;
    setTimeout(() => { skipClick.current = false; }, 0);
    setDrag(null);
    const hit = document.elementFromPoint(event.clientX, event.clientY)?.closest(`[data-together-box][data-screen='${who}']`);
    if (hit) onPlace(p.id, Number(hit.dataset.togetherBox));
    else if (p.from !== null) onRemove(p.from); // dragged off the boxes: back to the tray
  };
  const cancel = () => { press.current = null; setDrag(null); };
  const click = (action) => () => {
    if (skipClick.current) { skipClick.current = false; return; }
    action();
  };
  const dragProps = (id, from) => ({ onPointerDown: (event) => down(event, id, from), onPointerMove: move, onPointerUp: up, onPointerCancel: cancel });

  return (
    <div className={`tg-screen ${compact ? 'is-compact' : ''}`} data-screen={who}>
      <div className='tg-bar'>
        <span>{label}</span>
        {who === 'tablet' ? <span className='tg-live'><span aria-hidden='true'>●</span> live</span> : <span className='tg-code'>4821</span>}
      </div>
      <div className='tg-stage'>
        <div className='tg-boxes' role='group' aria-label={`${label}: sound boxes`}>
          {boxes.map((id, index) => (
            <span key={index} className={`tg-box ${built ? 'is-built' : ''} ${flash === index ? 'is-arrived' : ''}`} data-together-box={index} data-screen={who}>
              {id && (
                <button type='button' className={`tg-tile ${drag?.id === id ? 'is-lifted' : ''} ${focusRing}`} {...dragProps(id, index)}
                  onClick={click(() => onRemove(index))} aria-label={`${label}, box ${index + 1}: ${id}. Send it back`}>
                  <Tile id={id} />
                </button>
              )}
            </span>
          ))}
        </div>
        <div className='tg-tray' role='group' aria-label={`${label}: letter tiles`}>
          {tray.map((id) => (
            <button key={id} type='button' className={`tg-tile ${drag?.id === id ? 'is-lifted' : ''} ${focusRing}`} {...dragProps(id, null)}
              onClick={click(() => onPlace(id))} aria-label={`${label}: tile ${id}`}>
              <Tile id={id} />
            </button>
          ))}
        </div>
      </div>
      {cursor && <span className={`tg-cursor ${cursor}`} aria-hidden='true'>Maya</span>}
      {drag && <span className='tg-ghost' style={{ left: drag.x, top: drag.y }} aria-hidden='true'><Tile id={drag.id} /></span>}
    </div>
  );
}

export default function TogetherBand() {
  const { play, muted, toggleMute } = useCueAudio();
  const [screens, setScreens] = useState({ laptop: EMPTY, tablet: EMPTY });
  const [flash, setFlash] = useState({ laptop: -1, tablet: -1 });
  const [maya, setMaya] = useState('idle'); // idle → waiting → moving → done
  const [view, setView] = useState('laptop'); // phones: the one screen on show
  const truth = useRef(EMPTY);
  const timers = useRef([]);
  const later = (fn, ms) => timers.current.push(setTimeout(fn, ms));
  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  // Phones flip between the screens by themselves until the visitor picks one with the switch.
  const autoFlip = useRef(true);
  const holding = useRef(false); // a finger or the mouse is down on the board: never flip then
  const flipTimer = useRef(null);
  const onPhone = () => typeof window !== 'undefined' && window.matchMedia?.(PHONE).matches;
  const flipTo = (screen) => {
    if (!autoFlip.current || !onPhone()) return;
    clearTimeout(flipTimer.current);
    const show = (next, then) => {
      if (holding.current) { flipTimer.current = setTimeout(() => show(next, then), 300); return; }
      setView(next);
      then?.();
    };
    show(screen, () => { if (screen !== 'laptop') flipTimer.current = setTimeout(() => show('laptop'), FLIP_HOLD_MS); });
  };
  useEffect(() => () => clearTimeout(flipTimer.current), []);
  // The press can end anywhere on the page, so the release is heard on the window.
  const hold = () => {
    holding.current = true;
    const release = () => {
      holding.current = false;
      window.removeEventListener('pointerup', release, true);
      window.removeEventListener('pointercancel', release, true);
    };
    window.addEventListener('pointerup', release, true);
    window.addEventListener('pointercancel', release, true);
  };
  const pick = (screen) => { autoFlip.current = false; clearTimeout(flipTimer.current); setView(screen); };

  // A move happens on one screen straight away and reaches the other one a moment later.
  const commit = (from, next, changed) => {
    const before = truth.current;
    truth.current = next;
    const to = from === 'laptop' ? 'tablet' : 'laptop';
    setScreens((s) => ({ ...s, [from]: next }));
    later(() => {
      setScreens((s) => ({ ...s, [to]: truth.current }));
      if (changed >= 0) {
        flipTo(to);
        setFlash((f) => ({ ...f, [to]: changed }));
        later(() => setFlash((f) => ({ ...f, [to]: -1 })), 900);
      }
    }, SYNC_MS);
    const result = checkWord(next);
    if (result === 'built' && checkWord(before) !== 'built') play(SOUNDS[next[changed]] ?? SOUNDS.p, ladderCues[WORD]);
    else if (changed >= 0 && next[changed] && before[changed] !== next[changed]) play(SOUNDS[next[changed]]);
  };

  // Maya's cursor travels first; her move is worked out from the board as it is when she lands,
  // so a tile the visitor placed meanwhile is never overwritten.
  const mayaTurn = () => {
    if (!mayaMove(truth.current)) { setMaya('done'); return; }
    setMaya('moving');
    flipTo('tablet'); // on phones, show Maya's screen while she moves
    clearTimeout(flipTimer.current); // and stay there until her tile reaches the laptop
    later(() => {
      const step = mayaMove(truth.current);
      if (step) commit('tablet', placeTile(truth.current, step.id, step.target), step.target);
      setMaya('done');
    }, reducedMotion() ? 0 : 700);
  };

  const place = (from) => (id, target) => {
    const index = target ?? truth.current.indexOf(null);
    if (index < 0) return;
    commit(from, placeTile(truth.current, id, index), index);
    if (maya === 'idle') { setMaya('waiting'); later(mayaTurn, MAYA_MS); }
  };
  const remove = (from) => (index) => commit(from, removeTile(truth.current, index), -1);
  const reset = () => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
    truth.current = EMPTY;
    setScreens({ laptop: EMPTY, tablet: EMPTY });
    setFlash({ laptop: -1, tablet: -1 });
    setMaya('idle');
    clearTimeout(flipTimer.current);
    autoFlip.current = true;
    setView('laptop');
  };

  const state = checkWord(screens.laptop);
  const tabletBuilt = checkWord(screens.tablet) === 'built';
  const message = state === 'built'
    ? 'You and Maya built chop together, on two screens.'
    : state === 'wrong'
      ? 'Not quite. Tap a box to send a tile back.'
      : maya === 'done' ? 'Maya moved a tile on her tablet. It showed up on your laptop too.'
        : screens.laptop.some(Boolean) || screens.tablet.some(Boolean) ? 'It’s on Maya’s tablet too. Watch her screen.' : 'Drag or tap a tile to build chop.';
  const cursor = maya === 'moving' ? 'is-moving' : maya === 'done' && state !== 'built' ? 'is-done' : '';

  return (
    <Band tone='tint' id='together' aria-labelledby='together-title' data-landing-chapter data-together className='scroll-mt-20'>
      <div className='flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between'>
        <SectionHeading id='together-title' label='Two screens, one lesson' title='You teach. They move the tiles. You both see it.' />
        <p className='max-w-sm text-lg leading-relaxed text-slate-700'>Move a tile on your laptop and Maya’s tablet follows. <span className='text-slate-600'>Maya is a sample student.</span></p>
      </div>

      {/* Phones: one screen at a time, with a switch between them. */}
      <div className='tg-switch mt-8' role='group' aria-label='Screen to show'>
        <button type='button' className={focusRing} aria-pressed={view === 'laptop'} onClick={() => pick('laptop')} data-together-view='laptop'>Your laptop</button>
        <button type='button' className={focusRing} aria-pressed={view === 'tablet'} onClick={() => pick('tablet')} data-together-view='tablet'>Maya’s tablet <span className='tg-live' aria-hidden='true'>●</span></button>
      </div>
      <div className='tg-desk mt-4 sm:mt-10 lg:mt-12' data-view={view}
        onPointerDownCapture={hold}>
        <div className='tg-laptop'>
          <div className='tg-lid'>
            <Screen who='laptop' label='Your laptop' boxes={screens.laptop} flash={flash.laptop} built={state === 'built'} onPlace={place('laptop')} onRemove={remove('laptop')} />
          </div>
          <div className='tg-base' aria-hidden='true' />
        </div>
        <div className='tg-tablet'>
          <Screen who='tablet' label='Maya’s tablet' boxes={screens.tablet} flash={flash.tablet} built={tabletBuilt} onPlace={place('tablet')} onRemove={remove('tablet')} cursor={cursor} compact />
        </div>
      </div>

      <div className='mt-6 flex flex-wrap items-center justify-center gap-x-4 gap-y-2 text-center'>
        <p className={`text-base ${state === 'built' ? 'font-semibold text-good' : 'text-slate-700'}`} role='status' data-together-message>{message}</p>
        <span className='flex items-center gap-1'>
          <button type='button' className={`tg-icon ${focusRing}`} onClick={toggleMute} aria-pressed={muted} aria-label={muted ? 'Turn sound on' : 'Turn sound off'} title={muted ? 'Sound off' : 'Sound on'}>
            {muted ? <VolumeX size={18} aria-hidden='true' /> : <Volume2 size={18} aria-hidden='true' />}
          </button>
          <button type='button' className={`tg-icon ${focusRing}`} onClick={reset} aria-label='Start again' title='Start again' data-together-reset><RotateCcw size={18} aria-hidden='true' /></button>
        </span>
      </div>
      <p className='mt-4 text-center text-base text-slate-700'>
        Students join with a four-digit code: no account, no download.{' '}
        <Link to={START} className={`${textLink} inline-flex items-center gap-1`}>Start teaching free <ArrowRight className='h-4 w-4 shrink-0' aria-hidden='true' /></Link>
      </p>
    </Band>
  );
}
