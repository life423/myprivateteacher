import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowLeft, BoxSelect, Check, ChevronLeft, ChevronRight, Eye, ArrowBigRight, Plus, ArrowBigLeft, Wand2, X } from 'lucide-react';
import { mergePictureRegions, regionAt } from './regions.js';
import { pictureRegions } from './pictures.js';
import { isFacePiece, nativePieceMetrics, pieceSize, startingWidth } from '../../../shared/pieces.js';
import { TILE_HEIGHT, tileWidth } from '../../../shared/tiles.js';
import Tile from '../stage/Tile.jsx';
import NativePieceContent from '../objects/NativePieceContent.jsx';
import { defaultPictureCrop, picturePlacement, worksheetPageWidth } from '../objects/picturePlacement.js';
import { keepPictureLibraryOpen, libraryFaceCrop } from './libraryCatalog.js';
import { DRAG_START, card, primary, secondary } from './pictureStyles.js';

const inside = (p, r) => p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;
const partOf = (r) => ({ x: r.x, y: r.y, w: r.w, h: r.h, r: r.r || 0 });
const sameCrop = (a, b) => Boolean(a && b) && a.x === b.x && a.y === b.y && a.w === b.w && a.h === b.h;
const teachingSelection = (picture, crop) => [...(picture?.selectionParts || []), ...(picture?.parts || [])].find(part => sameCrop(part, crop));
const boxFrom = (a, b) => ({
  x: Math.round(Math.min(a.x, b.x)),
  y: Math.round(Math.min(a.y, b.y)),
  w: Math.round(Math.abs(a.x - b.x)),
  h: Math.round(Math.abs(a.y - b.y)),
  r: 0,
});
// The smallest given part under a point.
const offerAt = (list, p) =>
  list.filter((o) => inside(p, o.crop)).sort((a, b) => a.crop.w * a.crop.h - b.crop.w * b.crop.h)[0] || null;

// The part being dragged to the board, drawn under the finger.
function Ghost({ src, pic, crop, width }) {
  const semantic = teachingSelection(pic, crop);
  if (semantic?.letter) return <svg width={width} height={width * TILE_HEIGHT / tileWidth(semantic.letter)} viewBox={`0 0 ${tileWidth(semantic.letter) + 6} ${TILE_HEIGHT + 7}`}><Tile tile={{ id: 'preview', text: semantic.letter, kind: 'aeiou'.includes(semantic.letter.toLowerCase()) ? 'vowel' : 'consonant', x: 0, y: 0 }} /></svg>;
  const metrics = nativePieceMetrics(semantic?.content);
  if (metrics) return <NativePieceContent content={semantic.content} width={width} height={width * metrics.h / metrics.w} />;
  return (
    <svg
      width={width}
      height={(width * crop.h) / crop.w}
      viewBox={`${crop.x} ${crop.y} ${crop.w} ${crop.h}`}
      preserveAspectRatio='none'
      className='block'
    >
      <defs>
        <clipPath id='ghost-clip'>
          <rect x={crop.x} y={crop.y} width={crop.w} height={crop.h} rx={crop.r} />
        </clipPath>
      </defs>
      <image href={src} width={pic.w} height={pic.h} clipPath='url(#ghost-clip)' preserveAspectRatio='none' />
    </svg>
  );
}

function Outline({ r, className, dashed = false }) {
  return (
    <rect
      x={r.x}
      y={r.y}
      width={r.w}
      height={r.h}
      rx={r.r || 0}
      strokeWidth='3'
      strokeDasharray={dashed ? '8 6' : undefined}
      vectorEffect='non-scaling-stroke'
      className={className}
    />
  );
}

// A small label pinned to the top-left corner of a given part.
function Badge({ offer, pic, children }) {
  return (
    <span
      className='pointer-events-none absolute rounded-full bg-amber-300 px-2 py-0.5 text-[10px] font-bold text-slate-900 shadow'
      style={{ left: `calc(${(offer.crop.x / pic.w) * 100}% + 4px)`, top: `calc(${(offer.crop.y / pic.h) * 100}% + 4px)` }}
    >
      {children}
    </span>
  );
}

export function PictureEditor({
  source, sharing, placement, activity, worksheet, student, layout, view,
  mode, setMode, note, setNote, setOpenId, setPreviewAttempt, backToCatalog, docked = false, pageNav = null, pageStrip = null,
}) {
  const { pic, sessionPic, src, preview, preparedPicture, openPictureRequest, cropMode } = source;
  const { guidePic, peerPic, offers, canTake, onGuide, onOffer, onReset, onWithdraw, access } = sharing;
  const { stageApi, onAddPreparedBoxes, onAddPreparedLetter, onCropPiece, onPlace, onPlaced, ensureSessionPicture } = placement;
  const { busy, busyRef, working } = activity;
  const [selection, setSelection] = useState(null);
  const [regions, setRegions] = useState([]);
  const [findingRegions, setFindingRegions] = useState(false);
  const [hover, setHover] = useState(null);
  const [box, setBox] = useState(null);
  const [ghost, setGhost] = useState(null);

  const svgRef = useRef(null);
  const press = useRef(null);

  const size = pic ? `${pic.w}x${pic.h}` : '';
  const picOffers = sessionPic ? offers.filter((o) => o.pic === sessionPic.id) : [];
  const face = libraryFaceCrop(pic);
  const selectedTeachingPart = teachingSelection(preparedPicture, selection);
  const readyLetters = new Set((preparedPicture?.parts || []).map(part => part.letter).filter(Boolean));
  const readyParts = [...(preparedPicture?.parts || []), ...(preparedPicture?.selectionParts || []).filter(part => {
    if (!part.letter || readyLetters.has(part.letter)) return false;
    readyLetters.add(part.letter);
    return true;
  })];
  // Reviewed source glyphs are semantic hit targets. They take priority over
  // the coarse image analysis, which deliberately groups nearby text blocks.
  const selectableRegionAt = (point) => regionAt(preparedPicture?.selectionParts || [], point.x, point.y) || regionAt(regions, point.x, point.y);

  const guiding = Boolean(sessionPic && guidePic === sessionPic.id);

  const available = picOffers.filter((o) => !o.taken);
  // First-party cards (the articulation cards) come with predefined regions, like the mouth
  // photo: Magic Select offers exactly those, and a student may take them with tools on.
  const predefined = pic?.regions?.length ? pic.regions : null;
  const predefinedKey = predefined ? predefined.map((r) => `${r.id}:${r.x},${r.y},${r.w},${r.h}`).join(';') : '';
  const takeable = student && predefined ? predefined : [];

  const previewArea = useRef(null);
  const [previewSize, setPreviewSize] = useState(null);
  // In the side panel a worksheet is a scrolling strip of full-width pages with a gap between
  // them, instead of one page shrunk to fit with empty space above and below it.
  // A worksheet page is too small to pick parts from in the side panel, so choosing Magic select
  // or Draw a box there opens the page big, in a window of its own.
  const canEnlarge = layout === 'drawer' && worksheet && !student && !cropMode && !preparedPicture;
  const [big, setBig] = useState(false);
  // Leaving the big page also turns selecting off again: a worksheet never highlights on its own.
  const closeBig = () => { setBig(false); if (worksheet) { setMode(null); setSelection(null); setHover(null); } };
  const fitted = layout === 'drawer' || big;
  const strip = layout === 'drawer' && pageStrip && !big ? pageStrip : null;
  useEffect(() => {
    if (!big) return undefined;
    const close = (event) => { if (event.key === 'Escape') { event.stopPropagation(); closeBig(); } };
    window.addEventListener('keydown', close, true);
    return () => window.removeEventListener('keydown', close, true);
  }, [big]);
  useLayoutEffect(() => {
    if (!pic || !fitted || !previewArea.current) return undefined;
    const area = previewArea.current;
    const fit = () => {
      const width = strip ? Math.min(area.clientWidth - 8, 768) : Math.min(area.clientWidth, area.clientHeight * pic.w / pic.h);
      setPreviewSize({ width: Math.max(1, width), height: Math.max(1, width * pic.h / pic.w) });
    };
    const observer = new ResizeObserver(fit);
    observer.observe(area);
    fit();
    return () => observer.disconnect();
  }, [pic?.id, pic?.w, pic?.h, fitted, Boolean(strip)]); // eslint-disable-line react-hooks/exhaustive-deps

  // Turning the page with the arrows (or opening one) scrolls it into view; scrolling to a
  // page makes it the one being worked on once the scroll settles.
  const scrolledTo = useRef(null);
  const firstScroll = useRef(true);
  useLayoutEffect(() => {
    if (!strip || !pic || !previewSize) return;
    if (scrolledTo.current === pic.id) { scrolledTo.current = null; return; }
    const area = previewArea.current;
    const page = area?.querySelector(`[data-page-id="${CSS.escape(String(pic.id))}"]`);
    if (page) area.scrollTo({ top: area.scrollTop + page.getBoundingClientRect().top - area.getBoundingClientRect().top - 4, behavior: firstScroll.current ? 'auto' : 'smooth' });
    firstScroll.current = false;
  }, [pic?.id, Boolean(strip), Boolean(previewSize)]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const area = previewArea.current;
    if (!strip || !area) return undefined;
    let timer = 0;
    const settle = () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        if (press.current) return; // never switch pages under a drag
        const line = area.getBoundingClientRect().top + area.clientHeight * 0.4;
        const pages = [...area.querySelectorAll('[data-page-id]')];
        const inView = pages.find(el => { const r = el.getBoundingClientRect(); return r.top <= line && r.bottom >= line; });
        const id = inView?.getAttribute('data-page-id');
        if (id && id !== String(pic?.id)) { scrolledTo.current = strip.pages.find(p => String(p.id) === id)?.id ?? null; strip.go(scrolledTo.current); }
      }, 160);
    };
    area.addEventListener('scroll', settle, { passive: true });
    return () => { area.removeEventListener('scroll', settle); clearTimeout(timer); };
  }, [strip, pic?.id]);


  // Each picture's parts are found once, when the tutor first opens it.
  useLayoutEffect(() => {
    setRegions([]);
    setFindingRegions(false);
    setSelection(cropMode && openPictureRequest.crop ? { ...openPictureRequest.crop } : null);
    setHover(null);
    if (!src) return undefined;
    // Keep the curated mouth crop ready immediately, but let the tutor select
    // every other part too. Students retain only their allowed regions/offers.
    if (predefined) setRegions(predefined);
    if (student) return undefined;
    setFindingRegions(true);
    const [w, h] = size.split('x').map(Number);
    let live = true;
    pictureRegions(src, { w, h }).then((found) => {
      if (live) {
        setRegions(mergePictureRegions(found, predefined || []));
        setFindingRegions(false);
      }
    });
    return () => {
      live = false;
    };
  }, [src, size, student, predefinedKey, cropMode, openPictureRequest?.n]); // eslint-disable-line react-hooks/exhaustive-deps

  const showCurrentPicture = async () => {
    if (!pic || !onGuide) return;
    working(true);
    setNote(null);
    try {
      const picture = await ensureSessionPicture(pic);
      onGuide(guidePic === picture.id ? null : picture.id);
    } catch (error) { setNote(error.message || 'That picture could not be shown. Please try again.'); }
    finally { working(false); }
  };

  const giveSelection = async () => {
    if (!pic || !selection || !onOffer) return;
    const crop = { ...selection };
    working(true);
    setNote(null);
    try { const picture = await ensureSessionPicture(pic); onOffer({ pic: picture.id, crop }); }
    catch (error) { setNote(error.message || 'That part could not be shared. Please try again.'); }
    finally { working(false); }
  };

  // Capture deliberate drop coordinates before an asynchronous library copy.
  // Button placement uses the current board and its collision-aware placement.
  const place = async (crop, clientX, clientY, offerId, regionId, options = {}) => {
    const sourcePicture = pic;
    const automatic = clientX === undefined;
    const dropAt = !automatic ? stageApi?.current?.pointAt(clientX, clientY) : null;
    if (!sourcePicture || (!automatic && !dropAt)) {
      if (!automatic) setNote('Drop it on the board to place it.');
      return false;
    }
    working(true);
    setNote(null);
    try {
      const teachingPart = teachingSelection(preparedPicture, crop);
      if (teachingPart?.boxes) {
        if (!onAddPreparedBoxes?.(teachingPart.boxes, preparedPicture)) throw new Error('The sound boxes could not be added. Reconnect and try again.');
        setSelection(null); setNote(`${teachingPart.boxes} sound boxes added to the board.`);
        return true;
      }
      if (teachingPart?.letter) {
        const result = onAddPreparedLetter?.(teachingPart.letter, preparedPicture, dropAt ? { at: dropAt } : undefined);
        if (!result?.added || result.skipped || result.full || result.cancelled) throw new Error('This letter tile could not be added. Reconnect or make space and try again.');
        setSelection(null);
        setNote(dropAt ? `${teachingPart.letter} letter tile added where you dropped it.` : `${teachingPart.letter} letter tile added to the tray. Drag it into a sound box or onto the board.`);
        return true;
      }
      const picture = await ensureSessionPicture(sourcePicture);
      const centre = stageApi?.current?.centre?.();
      const bounds = stageApi?.current?.bounds?.();
      if (preparedPicture && !bounds) throw new Error('Wait for the board to be ready, then add the piece again.');
      const scale = stageApi?.current?.scale || 1;
      const content = teachingPart?.content;
      const metrics = nativePieceMetrics(content);
      const preferredWidth = metrics ? Math.min(content.kind === 'breve' ? 40 : metrics.w, bounds.w * 0.8, bounds.h * metrics.w / metrics.h * 0.8) : preparedPicture ? Math.min(bounds.w * 0.8, bounds.h * crop.w / crop.h * 0.8,
        teachingPart?.fontSize ? Math.max(120 / scale, 32 * crop.w / teachingPart.fontSize / scale) : 200 / scale * crop.w / Math.max(crop.w, crop.h)) : undefined;
      // A whole worksheet page goes on the board large, the same as from its card.
      const wholePage = automatic && worksheet && !preparedPicture && !content && sameCrop(crop, defaultPictureCrop(picture));
      const pageWidth = wholePage ? worksheetPageWidth(crop, bounds) : undefined;
      let placement = picturePlacement(picture, centre, { bounds, crop, preferredWidth: preferredWidth ?? pageWidth, content });
      if (!placement) return false;
      if (!automatic) {
        const size = pieceSize(crop, metrics ? content.kind === 'breve' ? 40 : metrics.w : startingWidth(crop), content);
        placement = { pic: picture.id, crop, x: dropAt.x - size.w / 2, y: dropAt.y - size.h / 2, w: size.w };
      }
      const pieceId = onPlace({ ...placement, ...(content ? { content } : {}), offer: offerId, region: regionId,
        ...(automatic ? { automatic: true, centre, bounds, preferredWidth: preferredWidth ?? pageWidth, ...(pageWidth ? { shrink: true } : {}) } : {}) });
      const status = stageApi?.current?.placementStatus?.();
      if (!pieceId) {
        setNote(status?.error || 'This picture could not be added to the board. Please try again.');
        return false;
      }
      stageApi?.current?.selectPiece?.(pieceId, { preserveView: Boolean(preparedPicture) });
      stageApi?.current?.reportPlacement?.(status);
      setNote(student && isFacePiece({ crop }, picture)
        ? 'Added to the board. Drag to move it. Your tutor controls its size.'
        : 'Added to the board. Drag to move it; drag the corner or use Size to resize.');
      // Beside the board the page stays open, so the tutor can pull out part after part.
      if (preparedPicture || docked) setSelection(null);
      else backToCatalog();
      onPlaced?.({ keepOpen: Boolean(preparedPicture || options.keepOpen), id: picture.id });
      if (student) setSelection(null);
      return true;
    } catch (error) {
      setNote(error.message || 'This picture could not be added. Please try again.');
      return false;
    } finally { working(false); }
  };

  const toPic = (event) => {
    const r = svgRef.current.getBoundingClientRect();
    return {
      x: Math.min(pic.w, Math.max(0, ((event.clientX - r.left) / r.width) * pic.w)),
      y: Math.min(pic.h, Math.max(0, ((event.clientY - r.top) / r.height) * pic.h)),
    };
  };

  const pickUp = (event, part, offerId, regionId) => {
    press.current = { kind: 'part', part, offer: offerId, region: regionId, sx: event.clientX, sy: event.clientY, dragging: false };
  };

  // Press on a part to pick it up. The tutor can also press anywhere else to draw a box.
  const onDown = (event) => {
    if (busyRef.current || !src) return;
    event.preventDefault();
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      // works without capture too
    }
    setNote(null);
    const p = toPic(event);
    if (student) {
      const offer = offerAt(available, p);
      const region = offer ? null : takeable.find((r) => inside(p, r));
      if (!offer && !region) return;
      if (!canTake) {
        setNote('Your tutor needs to turn on your tools first.');
        return;
      }
      const crop = offer ? offer.crop : partOf(region);
      setSelection(crop);
      pickUp(event, crop, offer?.id, region?.id);
      return;
    }
    if (cropMode) {
      if (mode === 'magic') {
        const region = selectableRegionAt(p);
        if (region) setSelection(partOf(region));
        return;
      }
      press.current = { kind: 'box', start: p };
      setBox(boxFrom(p, p));
      return;
    }
    let part = selection && inside(p, selection) ? selection : null;
    if (!part && !mode) return; // nothing to pick with until Magic select or Draw a box is on
    if (!part) {
      const offer = offerAt(picOffers, p);
      if (offer) part = offer.crop;
    }
    if (!part && mode === 'magic') {
      const region = selectableRegionAt(p);
      if (region) part = { x: region.x, y: region.y, w: region.w, h: region.h, r: region.r };
    }
    if (part) {
      setSelection(part);
      if (!big) pickUp(event, part); // the big window covers the board: add with the button
    } else {
      press.current = { kind: 'box', start: p };
      setBox(boxFrom(p, p));
    }
  };

  const onMove = (event) => {
    const current = press.current;
    if (!current) {
      if (event.pointerType !== 'mouse') return;
      const p = toPic(event);
      if (student) setHover(offerAt(available, p)?.crop || null);
      else if (mode === 'magic') setHover(selectableRegionAt(p));
      return;
    }
    if (current.kind === 'box') {
      setBox(boxFrom(current.start, toPic(event)));
      return;
    }
    if (!current.dragging && Math.hypot(event.clientX - current.sx, event.clientY - current.sy) < DRAG_START) return;
    current.dragging = true;
    const scale = stageApi?.current?.scale || 0.6;
    const semantic = teachingSelection(preparedPicture, current.part);
    const metrics = semantic?.letter ? { w: tileWidth(semantic.letter), h: TILE_HEIGHT } : nativePieceMetrics(semantic?.content);
    const width = (metrics ? semantic?.content?.kind === 'breve' ? 40 : metrics.w : startingWidth(current.part)) * scale;
    setGhost({ x: event.clientX, y: event.clientY, width, height: width * (metrics ? metrics.h / metrics.w : current.part.h / current.part.w), part: current.part });
  };

  const onUp = async (event) => {
    const current = press.current;
    press.current = null;
    if (!current) return;
    if (current.kind === 'box') {
      const drawn = boxFrom(current.start, toPic(event));
      setBox(null);
      const min = Math.max(12, Math.min(pic.w, pic.h) * 0.02);
      if (drawn.w >= min && drawn.h >= min) setSelection(drawn);
      return;
    }
    setGhost(null);
    if (current.dragging && event.type === 'pointerup') {
      const x = event.clientX, y = event.clientY;
      await place(current.part, x, y, current.offer, current.region, { keepOpen: !student && keepPictureLibraryOpen(event, view.keepOpen) });
    }
  };

  const offered = !student && selection ? picOffers.find((o) => sameCrop(o.crop, selection)) : null;
  const chosen = student && selection ? available.find((o) => sameCrop(o.crop, selection)) : null;
  const chosenRegion = student && selection ? takeable.find((r) => sameCrop(partOf(r), selection)) : null;
  let hint = 'Tap a part to select it, or drag across the picture to draw a box.';
  if (mode === 'box') hint = 'Drag across the picture to draw a box around what you want.';
  if (mode === 'magic') hint = findingRegions
    ? 'Finding selectable parts… You can still draw a box.'
    : 'Tap a photo, heading, diagram or text to select it. Draw a box for any other area.';
  if (selection) hint = big ? 'Add it to the board, or give it to your student. Then pick another part.' : 'Drag the selected part onto the board, or use the buttons below.';
  if (!mode && !selection) hint = 'Turn on Magic select or Draw a box to pick parts of the page.';
  if (canEnlarge && !big && !selection) hint = 'Choose Magic select or Draw a box to open the page big and pick parts from it.';
  if (offered) hint = offered.taken ? 'Your student has taken this part.' : 'Your student can take this part once, while their tools are on.';
  if (student && takeable.length) {
    const what = takeable[0].label.toLowerCase();
    hint = canTake ? `Drag the ${what} onto the board.` : `Your tutor will turn on your tools so you can take the ${what}.`;
  } else if (student) {
    if (available.length && canTake) hint = 'Drag the bright part onto the board. You can take it once.';
    else if (available.length) hint = 'Your tutor will turn on your tools so you can take the bright part.';
    else if (picOffers.length) hint = 'You’ve used the part your tutor gave you.';
    else hint = 'Your tutor hasn’t given you a part of this picture yet.';
  }
  if (cropMode) hint = 'Choose the area to keep, then apply the crop to the selected picture.';
  if (preparedPicture) hint = selectedTeachingPart?.content?.kind === 'breve' ? 'Breve selected. Adds a clean mark that you can place above a vowel.' : selectedTeachingPart?.letter ? `${selectedTeachingPart.letter} selected. Adds a letter tile in the board’s font and style.` : selectedTeachingPart?.content?.kind === 'text' ? `${selectedTeachingPart.label} selected. Adds board text with no image background.` : selection ? 'Add this piece, then choose another. The complete sheet is not placed on the board.' : 'Tap an individual letter or breve. Choose a word below, or draw a box around another picture.';
  const bright = [...available.map((o) => o.crop), ...takeable];
  const dim = `M0 0H${pic.w}V${pic.h}H0Z${bright.map((c) => `M${c.x} ${c.y}h${c.w}v${c.h}h${-c.w}Z`).join('')}`;
  const currentPage = (
      <div style={fitted && previewSize ? previewSize : undefined} className='relative max-w-full overflow-hidden rounded-xl border border-slate-200 bg-white'>
        {src ? <img
          src={src}
          alt=''
          draggable={false}
          className={fitted ? 'block h-full w-full select-none object-contain' : 'block w-full select-none'}
        /> : <div role='status' className='flex h-full min-h-32 items-center justify-center p-4 text-center text-sm text-slate-600'>
          {preview.status === 'error' ? <div><p>This card could not be loaded.</p><button type='button' onClick={() => setPreviewAttempt((attempt) => attempt + 1)} className={`${secondary} mt-2`}>Retry card</button></div> : 'Loading card…'}
        </div>}
        {src && <svg
          ref={svgRef}
          viewBox={`0 0 ${pic.w} ${pic.h}`}
          preserveAspectRatio='none'
          className={`absolute inset-0 h-full w-full touch-none ${student ? 'cursor-pointer' : 'cursor-crosshair'}`}
          role='img'
          aria-label={student ? 'Picture. Drag the bright part onto the board.' : 'Picture. Tap a part to select it, then drag it onto the board.'}
          onPointerDown={onDown}
          onPointerMove={onMove}
          onPointerUp={onUp}
          onPointerCancel={onUp}
          onPointerLeave={() => setHover(null)}
        >
          {student && bright.length > 0 && <path d={dim} fillRule='evenodd' className='fill-slate-900/40' />}
          {(student ? available : picOffers).map((o) => (
            <Outline key={o.id} r={o.crop} className='fill-none stroke-amber-400' />
          ))}
          {hover && !sameCrop(hover, selection) && <Outline r={hover} dashed className='fill-violet-500/10 stroke-violet-400' />}
          {selection && <Outline r={selection} className='fill-violet-500/15 stroke-violet-600' />}
          {box && <Outline r={box} dashed className='fill-sky-500/10 stroke-sky-600' />}
        </svg>}
        {picOffers
          .filter((o) => !student || o.taken)
          .map((o) => (
            <Badge key={o.id} offer={o} pic={pic}>
              {student ? 'Used' : o.taken ? 'Taken' : 'For student'}
            </Badge>
          ))}
      </div>
  );
  const editor = (
    <section aria-label={big ? 'Pick parts of the worksheet' : 'Pictures'} data-library-view='preview' data-big-page={big ? '' : undefined} role={big ? 'dialog' : undefined} aria-modal={big || undefined}
      className={`${card} ${big ? 'picture-editor fixed inset-2 z-[81] mx-auto flex max-w-6xl flex-col gap-2 overflow-hidden shadow-2xl sm:inset-6' : layout === 'drawer' ? 'picture-editor h-full min-h-0 gap-2 overflow-hidden' : ''}`}>
      {/* Wraps as whole buttons, never squeezing a label onto two lines. */}
      <div data-editor-control data-editor-header className='flex shrink-0 flex-wrap items-center gap-x-2 gap-y-1 [&_button]:whitespace-nowrap'>
      {big ? <button type='button' data-big-page-done onClick={closeBig} className='order-last ml-auto inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-slate-100 px-3 text-sm font-bold text-slate-700 hover:bg-slate-200'>
        <X className='h-4 w-4' aria-hidden='true' />Done
      </button> : <button
        type='button'
        onClick={backToCatalog}
        className='flex min-h-11 items-center gap-1 self-start rounded-lg px-2 text-sm font-semibold text-violet-700 hover:bg-violet-50'
      >
        <ArrowLeft className='h-4 w-4' aria-hidden='true' />
        {preparedPicture ? 'Back to tutor guide' : worksheet ? 'All worksheets' : 'All pictures'}
      </button>}
      {pageNav && <div data-page-nav className='flex shrink-0 items-center'>
        <button type='button' aria-label='Previous page' disabled={!pageNav.prev} onClick={pageNav.prev || undefined} className='inline-flex h-11 w-11 items-center justify-center rounded-lg text-violet-700 hover:bg-violet-50 disabled:opacity-30'><ChevronLeft className='h-5 w-5' aria-hidden='true' /></button>
        <span className='whitespace-nowrap px-1 text-xs font-bold text-slate-700'>{pageNav.label}</span>
        <button type='button' aria-label='Next page' disabled={!pageNav.next} onClick={pageNav.next || undefined} className='inline-flex h-11 w-11 items-center justify-center rounded-lg text-violet-700 hover:bg-violet-50 disabled:opacity-30'><ChevronRight className='h-5 w-5' aria-hidden='true' /></button>
      </div>}
      {student && guidePic && guidePic !== pic.id && (
        <div role='status' className='flex flex-wrap items-center gap-2 rounded-xl bg-sky-50 px-3 py-2 text-sm font-semibold text-sky-800'>
          <span className='h-2 w-2 shrink-0 rounded-full bg-sky-500' aria-hidden='true' />
          <span className='min-w-0 flex-1'>Your tutor picked a different picture.</span>
          <button type='button' onClick={() => setOpenId(guidePic)} className='rounded-full bg-white px-2.5 py-0.5 text-xs font-bold shadow-sm ring-1 ring-sky-200 hover:bg-sky-50'>
            Show me
          </button>
        </div>
      )}
      {student && guidePic === pic.id && <p className='text-sm font-semibold text-sky-700'>Your tutor picked this one.</p>}
      {!student && peerPic === sessionPic?.id && <p className='text-sm font-semibold text-violet-700'>Your student is looking at this too.</p>}
      {onGuide && !preparedPicture && (
        <button
          type='button'
          aria-pressed={guiding}
          disabled={busy || !src}
          onClick={showCurrentPicture}
          className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-3 py-2 text-xs font-bold ${
            guiding ? 'bg-sky-500 text-white hover:bg-sky-600' : 'bg-sky-50 text-sky-800 ring-1 ring-sky-200 hover:bg-sky-100'
          }`}
        >
          <Eye className='h-4 w-4' aria-hidden='true' />
          {guiding ? 'Showing on your student’s screen · Stop' : 'Show student'}
        </button>
      )}
      {access}
      </div>
      <div data-editor-preview ref={previewArea} className={strip ? 'min-h-0 flex-1 overflow-y-auto overscroll-contain rounded-xl bg-slate-100 p-1' : fitted ? 'flex min-h-0 flex-1 items-center justify-center' : ''}>
      {strip ? <div data-page-strip className='flex flex-col items-center gap-3'>
        {strip.pages.map((p, i) => p.id === pic.id
          ? <div key={p.id} data-page-id={p.id} data-current-page=''>{currentPage}</div>
          : <button key={p.id} type='button' data-page-id={p.id} aria-label={`Open page ${i + 1}`} onClick={() => strip.go(p.id)}
            style={previewSize ? { width: previewSize.width, height: previewSize.width * p.h / p.w } : undefined}
            className='block max-w-full overflow-hidden rounded-xl border border-slate-200 bg-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-violet-500'>
            <img src={p.src} alt='' loading='lazy' draggable={false} className='block h-full w-full select-none object-contain' />
          </button>)}
      </div> : currentPage}
      </div>
      {!student && (
        <div data-editor-control role='group' aria-label='How to select' className='grid shrink-0 grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1'>
          {[
            ['magic', 'Magic select', Wand2],
            ['box', 'Draw a box', BoxSelect],
          ].map(([value, label, Icon]) => (
            <button
              key={value}
              type='button'
              aria-pressed={mode === value}
              onClick={() => { setMode(value); setSelection(null); setHover(null); if (canEnlarge) setBig(true); }}
              className={`flex min-h-11 items-center justify-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-bold ${
                mode === value ? 'bg-white text-violet-700 shadow' : 'text-slate-600 hover:text-violet-700'
              }`}
            >
              <Icon className='h-4 w-4' aria-hidden='true' />
              {label}
            </button>
          ))}
        </div>
      )}
      {readyParts.length > 0 && <div data-editor-control role='group' aria-label='Ready teaching pieces' className='flex max-h-28 shrink-0 flex-wrap gap-1 overflow-y-auto rounded-lg border border-slate-200 p-1'>
        {readyParts.map(part => <button key={part.id} type='button' disabled={busy || !src} aria-pressed={Boolean(selection && sameCrop(part, selection))} onClick={() => { setSelection(partOf(part)); setHover(null); }} className={`min-h-11 rounded-lg px-3 text-sm font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-violet-500 disabled:opacity-50 ${selection && sameCrop(part, selection) ? 'bg-violet-100 text-violet-900' : 'text-slate-700 hover:bg-slate-100'}`}>{part.label}</button>)}
      </div>}
      <p data-editor-control className='shrink-0 text-xs text-slate-500'>{hint}</p>
      <div data-editor-control className='flex shrink-0 flex-wrap gap-2 [&>button]:min-h-11 [&>button]:flex-1'>
      {cropMode && <button type='button' disabled={busy || !src || !selection} onClick={() => {
        if (!onCropPiece?.(openPictureRequest.pieceId, selection)) { setNote('This picture cannot be cropped right now. Try again when it is not being moved.'); return; }
        onPlaced?.({ keepOpen: false, cropped: true });
      }} className={primary}><Check className='h-4 w-4' aria-hidden='true' />Apply crop</button>}
      {!cropMode && (!student || (selection && (chosen || chosenRegion) && canTake)) && (
        <button type='button' disabled={busy || !src || (preparedPicture && !selection)} onClick={(event) => place(selection || (!student && face) || defaultPictureCrop(pic), undefined, undefined, chosen?.id, chosenRegion?.id, { keepOpen: !student && keepPictureLibraryOpen(event, view.keepOpen) })} className={primary}>
          <Plus className='h-4 w-4' aria-hidden='true' />
          {preparedPicture && busy ? 'Adding piece…' : selection || preparedPicture ? 'Add selected part to board' : face ? 'Add face' : worksheet ? 'Add worksheet to board' : 'Add picture to board'}
        </button>
      )}
      {!cropMode && !student && face && !preparedPicture && <button type='button' disabled={busy || !src} onClick={(event) => place(defaultPictureCrop(pic), undefined, undefined, undefined, undefined, { keepOpen: keepPictureLibraryOpen(event, view.keepOpen) })} className={secondary}>Add whole card</button>}
      {!cropMode && !student && !preparedPicture && selection && !offered && (
        <button type='button' disabled={busy || !src} onClick={giveSelection} className={secondary}>
          <ArrowBigRight className='h-4 w-4' aria-hidden='true' />
          Give to student
        </button>
      )}
      {offered?.taken && (
        <button type='button' onClick={() => onReset(offered.id)} className={secondary}>
          Let them take it again
        </button>
      )}
      </div>
      {!student && picOffers.length > 0 && onWithdraw && (
        <section data-editor-control aria-label='Parts given to your student' className='flex shrink-0 flex-col gap-1 rounded-xl border border-amber-200 bg-amber-50/60 p-1.5'>
          <h4 className='flex items-center gap-1.5 px-1 text-xs font-bold text-amber-900'><ArrowBigRight className='h-3.5 w-3.5' aria-hidden='true' />Given to your student</h4>
          <ul className='flex flex-col gap-1'>
            {picOffers.map((o, i) => (
              <li key={o.id} className='flex min-w-0 items-center gap-2 rounded-lg bg-white px-2 py-1'>
                <span className='min-w-0 flex-1 truncate text-xs font-semibold text-slate-700'>Part {i + 1} · {o.taken ? 'taken' : 'not taken yet'}</span>
                <button type='button' data-take-back='take' aria-label={`Take part ${i + 1} back from your student`} title='Remove it from your student’s screen' onClick={() => { onWithdraw(o.id); if (offered?.id === o.id) setSelection(null); }}
                  className='inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-lg px-2 text-xs font-bold text-slate-600 hover:bg-rose-50 hover:text-rose-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-violet-500'>
                  <ArrowBigLeft className='h-4 w-4' aria-hidden='true' />Take back
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
      {note && (
        <p data-editor-control role='status' className='text-xs font-semibold text-amber-700'>
          {note}
        </p>
      )}
      {ghost && (
        <div
          className='pointer-events-none fixed z-50 opacity-90'
          style={{ left: ghost.x - ghost.width / 2, top: ghost.y - ghost.height / 2 }}
        >
          <Ghost src={src} pic={pic} crop={ghost.part} width={ghost.width} />
        </div>
      )}
    </section>
  );
  if (!big) return editor;
  return createPortal(<>
    <div aria-hidden='true' className='fixed inset-0 z-[80] bg-slate-900/50' onClick={closeBig} />
    {editor}
  </>, document.body);
}
