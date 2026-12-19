import { PictureEditor } from './PictureEditor.jsx';
import { LibraryCatalog } from './LibraryCatalog.jsx';
import { card, primary, secondary } from './pictureStyles.js';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Check, Eye, LayoutGrid, Plus, X } from 'lucide-react';
import PdfWorksheetImport from './PdfWorksheetImport.jsx';
import StarterWorksheets from './StarterWorksheets.jsx';
import { documentPages, pageOf, worksheetDocuments } from './worksheetPages.js';
import { cleanCrop, uploadKind, uploadLimit } from '../../../shared/pieces.js';
import { defaultPictureCrop, picturePlacement, worksheetPageWidth } from '../objects/picturePlacement.js';
import { matchingMaterials } from './materialsView.js';
import { cleanPictureLibraryView, emptyPictureLibraryView, libraryFaceCrop, placeAsCrops } from './libraryCatalog.js';
import { TakeBackButton, TakenBackBadge } from './TakeBack.jsx';
import './pictureLibrary.css';

// The Pictures tab. The tutor adds pictures (a file, or paste), lifts any part out with Magic
// Select (or a drawn box), and chooses which parts the student may take: each one once, while
// the student's tools are on. The student sees only those parts. Parts are copies, so the
// picture itself stays whole.
export default function PicturesPanel({
  pictures,
  offers = [],
  srcFor,
  canAdd = false,
  uploadsReady = true,
  onAddFile,
  onAddPreparedPicture,
  pdfWriteContext = null,
  popupVideo,
  library = [],
  libraryState = { status: 'ready' },
  onRetryLibrary,
  loadLibraryImage,
  catalogView,
  onCatalogViewChange,
  onViewerChange,
  onAddFromLibrary,
  myUploads = null, // the tutor's own files: { onAdd, onGive, onOpenPdf }
  onGiveAll,
  onBrowse,
  layout = 'side', // Compact session list or expanded material browser.
  browseOnly = false, // Session gallery without uploads or paste.
  showLibrary = false, // a tutor can browse the full resource catalog before adding session pictures
  peerPic = null, // the picture the student is looking at (shown to the tutor, violet)
  guidePic = null, // the picture the tutor is pointing at (blue)
  onGuide, // tutor: show a picture on the student's screen, or stop (null)
  onOpenChange, // told which picture is open (or null)
  docked = false, // shown beside the board rather than in a window: pages stay open after adding a part
  notice = null, // a line at the top: { text, tone: 'violet' | 'sky', action?: { label, onClick } }
  onPlace,
  onPlaced,
  onOffer,
  onWithdraw,
  onReset,
  withheld = [], // pictures the tutor took back: the student no longer sees them
  onTakeBack, // tutor: take pictures back from the student (ids)
  onGiveBack, // tutor: give them back (ids)
  canTake = false,
  stageApi,
  onShow,
  material = 'picture',
  searchQuery,
  dockFilter, // the teaching dock's tab picks its part of the library
  dockEmptyText,
  cardFilter, // a part of the library, wherever it shows
  cardFilterNote,
  embedded = false,
  recent = null, // teacher sidebar, ordered by use on this device
  openPictureRequest,
  onViewPicture,
  incomingFile = null,
  onRemove = null, // tutor: delete an upload (TutorRoom shows Undo before it goes)
  onWorksheetReady, // a new worksheet's first page is in (its id)
  onImportDone, // every page of a dropped or uploaded worksheet is in, or the import stopped
  onIncomingTaken,
  onCropPiece,
  onCancelCrop,
  preparedPicture = null, // Tutor-private lesson source, never placed as a whole page.
  onAddPreparedSource,
  onClosePreparedPicture,
  onAddPreparedLetter,
  onAddPreparedBoxes,
}) {
  const student = !canAdd;
  const [openId, setOpenId] = useState(null);
  const [previewCardId, setPreviewCardId] = useState(null);
  const [preview, setPreview] = useState({ status: 'idle', src: null });
  const [previewAttempt, setPreviewAttempt] = useState(0);
  // A worksheet page starts with selecting off: nothing lights up until the tutor turns it on.
  const [mode, setMode] = useState(material === 'worksheet' ? null : 'magic');
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState(null);
  const [libraryNote, setLibraryNote] = useState(null);
  const [placedNote, setPlacedNote] = useState(null);
  const [localView, setLocalView] = useState(emptyPictureLibraryView);
  const view = catalogView || localView;
  const updateView = (patch) => onCatalogViewChange ? onCatalogViewChange(patch) : setLocalView((current) => cleanPictureLibraryView({ ...current, ...patch }));
  const catalogQuery = searchQuery === undefined ? view.query : searchQuery;
  const setCatalogQuery = (query) => updateView({ query, scrollTop: 0 });
  const [pendingCards, setPendingCards] = useState(new Set());
  const pendingCardIds = useRef(new Set());
  const busyCount = useRef(0);
  const busyRef = useRef(false);
  const onOpenChangeRef = useRef(onOpenChange);
  onOpenChangeRef.current = onOpenChange;
  useEffect(() => {
    onOpenChangeRef.current?.(openId);
  }, [openId]);
  const fileRef = useRef(null);
  const uploadTrigger = useRef(null);
  const [pdfFile, setPdfFile] = useState(null);
  const pdfContextRef = useRef(pdfWriteContext);
  pdfContextRef.current = pdfWriteContext;

  const worksheet = material === 'worksheet';
  const panelTitle = worksheet ? 'Worksheets' : 'Pictures';
  const withheldIds = useMemo(() => new Set(withheld), [withheld.join(',')]); // eslint-disable-line react-hooks/exhaustive-deps
  const visiblePictures = student ? pictures.filter(picture => picture.material !== 'lesson-source' && !withheldIds.has(picture.id)) : pictures;
  // A worksheet is given and taken back whole: every page at once.
  const idsOf = (p) => (p.docPages || (p.material === 'worksheet' ? documentPages(pictures, p.id) : [p])).map((page) => page.id);
  const hidden = (p) => { const ids = idsOf(p); return ids.length > 0 && ids.every((id) => withheldIds.has(id)); };
  const access = (p, name, variant) => <TakeBackButton variant={variant} given={!hidden(p)} name={name}
    giveText={p.material === 'worksheet' ? 'Give to student' : undefined}
    onTakeBack={onTakeBack && (() => onTakeBack(idsOf(p)))} onGiveBack={onGiveBack && (() => onGiveBack(idsOf(p)))} />;
  // In the worksheet lists a whole PDF is one card (its first page), not a card per page.
  const asDocuments = (list) => worksheet ? worksheetDocuments(list).map((doc) => ({ ...doc.pages[0], docName: doc.name, docPages: doc.pages })) : list;
  const nameOf = (p, fallback) => p.docName || p.title || fallback;
  const pagesNote = (p) => p.docPages?.length > 1 ? `${p.docPages.length} pages` : null;
  const scopedPictures = student && layout === 'drawer' && searchQuery === undefined ? visiblePictures : matchingMaterials(visiblePictures, material, recent ? '' : catalogQuery);
  const catalogVisible = canAdd && showLibrary && !worksheet;
  const catalogReady = libraryState.status === 'ready';
  const catalogIds = useMemo(() => new Set(library.map((item) => item.id)), [library]);
  // Starter worksheet pages live in the worksheet library, not among the pictures.
  const pictureCards = useMemo(() => library.filter((item) => item.kind !== 'worksheet'), [library]);
  // A library card appears once in the tutor's catalog, even after it enters the lesson.
  const sessionPictures = catalogVisible ? scopedPictures.filter((item) => !item.library || (catalogReady && !catalogIds.has(item.library))) : scopedPictures;
  const sessionEntries = asDocuments(sessionPictures);
  const shown = visiblePictures; // Source sheets back board pieces; they are not student worksheets.

  const previewCard = library.find((item) => item.id === previewCardId) || null;
  const pic = preparedPicture || previewCard || shown.find((p) => p.id === openId) || null;
  const sessionPic = preparedPicture ? pictures.find((item) => item.id === preparedPicture.id) || null : previewCard ? pictures.find((item) => item.library === previewCard.id) || null : pic;
  useEffect(() => { if (worksheet) setMode(null); }, [worksheet, pic?.id]); // each page opens with selecting off
  const src = preparedPicture ? preparedPicture.src : previewCard ? preview.src : pic ? srcFor(pic.id) : null;
  const cropMode = !student && Boolean(openPictureRequest?.pieceId && openPictureRequest.id === pic?.id);
  useLayoutEffect(() => { onViewerChange?.(Boolean(pic)); }, [Boolean(pic), onViewerChange]);
  useEffect(() => {
    if (!previewCard) { setPreview({ status: 'idle', src: null }); return undefined; }
    let live = true;
    setPreview({ status: 'loading', src: null });
    Promise.resolve().then(() => loadLibraryImage(previewCard.id)).then((image) => {
      if (live) setPreview({ status: 'ready', src: image });
    }).catch(() => { if (live) setPreview({ status: 'error', src: null }); });
    return () => { live = false; };
  }, [previewCard?.id, loadLibraryImage, previewAttempt]);
  // Worksheet pages, pictures and library cards each have their own allowance.
  const uploads = pictures.filter((p) => uploadKind(p) === (worksheet ? 'worksheet' : 'picture')).length;
  const uploadMax = uploadLimit(worksheet);
  const working = (value) => {
    busyCount.current = Math.max(0, busyCount.current + (value ? 1 : -1));
    busyRef.current = busyCount.current > 0;
    setBusy(busyRef.current);
  };

  const backToCatalog = () => { if (preparedPicture) { onClosePreparedPicture?.(); return; } setOpenId(null); setPreviewCardId(null); if (cropMode) onCancelCrop?.(); };
  const viewCard = (item) => { if (onViewPicture) { onViewPicture({ id: item.id, library: true }); return; } setNote(null); setPlacedNote(null); setOpenId(null); setPreview({ status: 'loading', src: null }); setPreviewCardId(item.id); };
  useEffect(() => {
    if (!openPictureRequest?.id) return;
    setNote(null);
    if (openPictureRequest.library) { setOpenId(null); setPreviewCardId(openPictureRequest.id); }
    else { setPreviewCardId(null); setOpenId(openPictureRequest.id); }
  }, [openPictureRequest]);
  const ensureSessionPicture = async (picture) => {
    if (preparedPicture && picture.id === preparedPicture.id) {
      const result = await onAddPreparedSource?.(preparedPicture);
      if (result?.error || !result?.id) throw new Error(result?.error || 'This lesson material could not be added. Please try again.');
      return { ...picture, ...result };
    }
    if (!library.some((item) => item.id === picture.id)) return picture;
    const existing = pictures.find((item) => item.library === picture.id);
    if (existing) return existing;
    const result = await onAddFromLibrary(picture);
    if (result?.error || !result?.id) throw new Error(result?.error || 'That card could not be added. Please try again.');
    return { ...picture, ...result, library: picture.id };
  };

  const placePicture = (picture, title = 'Picture', { crop, keepOpen = false } = {}) => {
    const centre = stageApi?.current?.centre?.();
    const bounds = stageApi?.current?.bounds?.();
    const page = worksheet || picture?.material === 'worksheet';
    const preferredWidth = page ? worksheetPageWidth(cleanCrop(crop || defaultPictureCrop(picture), picture), bounds) : undefined;
    const placement = picturePlacement(picture, centre, { bounds, crop, preferredWidth });
    if (!placement || !onPlace) return false;
    const pieceId = onPlace({ ...placement, automatic: true, centre, bounds, ...(preferredWidth ? { preferredWidth, shrink: true } : {}) });
    const status = stageApi?.current?.placementStatus?.();
    if (!pieceId) {
      setNote(status?.error || 'This picture could not be added to the board. Please try again.');
      return false;
    }
    stageApi?.current?.selectPiece?.(pieceId);
    stageApi?.current?.reportPlacement?.(status);
    setPlacedNote({ id: picture.id, text: `${title} added to the board. Drag to move it; drag the corner or use Size to resize.` });
    backToCatalog();
    onPlaced?.({ keepOpen, id: picture.id });
    return true;
  };

  const addFile = async (file) => {
    if (!file || !canAdd || !onAddFile || busyRef.current) return;
    if (!uploadsReady) { setNote('Reconnect to your lesson before uploading.'); return; }
    if (worksheet && (file.type === 'application/pdf' || /\.pdf$/i.test(file.name || ''))) {
      if (!onAddPreparedPicture || pdfWriteContext === null) { setNote('Reconnect to your lesson before importing a PDF.'); return; }
      firstOpened.current = false;
      setPdfFile(file);
      return;
    }
    working(true);
    setNote(null);
    setPlacedNote(null);
    try {
      const result = await onAddFile(file, { ...(worksheet ? { material: 'worksheet' } : {}), title: file.name || (worksheet ? 'Worksheet image' : 'Uploaded picture') });
      if (result?.error) setNote(result.error);
      else if (result?.id) {
        const picture = { ...pictures.find((p) => p.id === result.id), ...result };
        // A worksheet opens ready to use; a picture goes straight onto the board.
        if (worksheet) { onPlaced?.({ keepOpen: true, id: result.id }); setOpenId(result.id); onWorksheetReady?.(result.id); }
        else if (!placePicture(picture, picture.title, { keepOpen: view.keepOpen })) {
          setOpenId(result.id);
          setNote('Picture uploaded. Add it to the board below, or choose a part.');
        }
      }
    } catch {
      setNote('The picture couldn’t be uploaded. Please try again.');
    } finally {
      working(false);
      if (worksheet) onImportDone?.();
    }
  };

  // Adding a face is a mutation; viewing the complete card remains read-only.
  const addCard = async (item, options = {}) => {
    if (!canAdd || !onAddFromLibrary || pendingCardIds.current.has(item.id)) return;
    pendingCardIds.current.add(item.id);
    setPendingCards(new Set(pendingCardIds.current));
    working(true);
    setNote(null);
    setPlacedNote(null);
    try {
      const picture = await ensureSessionPicture(item);
      const { placeAs, ...rest } = options;
      const crops = placeAs ? placeAsCrops(item, placeAs) : [];
      if (crops.length > 1) {
        // Both parts, as separate pieces: each finds its own free spot on the board.
        for (const crop of crops) if (!placePicture(picture, item.title || 'Picture', { crop, ...rest })) break;
      } else placePicture(picture, item.title || 'Picture', { crop: crops[0] || libraryFaceCrop(item) || defaultPictureCrop(item), ...rest });
    } catch (error) {
      setNote(error.message || 'That picture couldn’t be added. Please try again.');
    } finally {
      pendingCardIds.current.delete(item.id);
      setPendingCards(new Set(pendingCardIds.current));
      working(false);
    }
  };

  // A file dropped or pasted onto the lesson (TutorRoom) comes here once the panel is open.
  const takenIncoming = useRef(null);
  useEffect(() => {
    if (!incomingFile || takenIncoming.current === incomingFile || !canAdd || !uploadsReady || browseOnly || busyRef.current) return;
    takenIncoming.current = incomingFile;
    onIncomingTaken?.(incomingFile);
    addFile(incomingFile.file);
  }, [incomingFile, canAdd, uploadsReady, browseOnly]);

  // Pasting an image anywhere on the page adds it (tutor only).
  useEffect(() => {
    if (!canAdd || !uploadsReady || browseOnly || pdfFile || pic) return undefined;
    const onPaste = (event) => {
      const file = [...(event.clipboardData?.files || [])].find((f) => f.type.startsWith('image/'));
      if (!file) return;
      event.preventDefault();
      onShow?.();
      addFile(file);
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  });

  // Outside the views below, so the import keeps going while page 1 is open in the editor.
  const firstOpened = useRef(false);
  const openFirst = (page) => { if (!page?.id || firstOpened.current) return; firstOpened.current = true; onPlaced?.({ keepOpen: true, id: page.id }); setOpenId(page.id); onWorksheetReady?.(page.id); };
  const importer = pdfFile && worksheet && canAdd && !browseOnly && <PdfWorksheetImport popupVideo={popupVideo} file={pdfFile} uploadCount={uploads} writeContext={pdfWriteContext} returnFocusRef={uploadTrigger} onClose={() => { setPdfFile(null); onImportDone?.(); }}
    onImportPage={(prepared, options) => onAddPreparedPicture(prepared, options)}
    onFirstPage={openFirst}
    // The first page opens right here, ready for Magic select or to read together.
    onFinished={(pages) => { setPdfFile(null); openFirst(pages.find(page => page?.id)); onImportDone?.(); }} />;
  const activity = { busy, busyRef, working };
  // Opens a starter worksheet: its pages join the lesson (once), then page 1 opens.
  const openStarter = async (pages) => {
    let first = null;
    for (const page of pages) {
      const result = pictures.find((item) => item.library === page.id) || await onAddFromLibrary(page);
      if (result?.error || !result?.id) throw new Error(result?.error || 'That worksheet could not be opened. Please try again.');
      first ??= result.id;
    }
    setNote(null);
    if (onViewPicture) onViewPicture({ id: first, material: 'worksheet' });
    else { onPlaced?.({ keepOpen: true, id: first }); setOpenId(first); }
  };
  const starters = worksheet && !student && canAdd && <StarterWorksheets library={library} loadLibraryImage={loadLibraryImage} ready={catalogReady}
    query={recent ? '' : catalogQuery} onOpen={openStarter} compact={Boolean(recent)} />;
  // Turning pages of an open PDF without going back to the list.
  const docPages = worksheet && pic && !preparedPicture ? documentPages(pictures, pic.id) : [];
  const pageAt = docPages.findIndex(p => p.id === pic?.id);
  const pageNav = docPages.length > 1 && pageAt >= 0 ? {
    label: `Page ${pageAt + 1} of ${docPages.length}`,
    prev: pageAt > 0 ? () => { setNote(null); setOpenId(docPages[pageAt - 1].id); } : null,
    next: pageAt < docPages.length - 1 ? () => { setNote(null); setOpenId(docPages[pageAt + 1].id); } : null,
  } : null;
  // A worksheet scrolls as one long strip of its pages; the page in view is the one being worked on.
  const pageStrip = worksheet && pic && !preparedPicture ? {
    pages: (docPages.length ? docPages : [pic]).map(p => ({ id: p.id, w: p.w, h: p.h, src: srcFor(p.id) })),
    go: (id) => { setNote(null); setOpenId(id); },
  } : null;
  if (pic) return <>{importer}<PictureEditor
    source={{ pic, sessionPic, src, preview, preparedPicture, openPictureRequest, cropMode }}
    sharing={{ guidePic, peerPic, offers, canTake, onGuide, onOffer, onReset, onWithdraw, access: !student && sessionPic && !preparedPicture ? access(sessionPic, worksheet ? pageOf(sessionPic.title).doc || 'this worksheet' : sessionPic.title || 'this picture', 'button') : null }}
    placement={{ stageApi, onAddPreparedBoxes, onAddPreparedLetter, onCropPiece, onPlace, onPlaced, ensureSessionPicture }}
    activity={activity}
    {...{ worksheet, student, layout, view, mode, setMode, note, setNote, setOpenId, setPreviewAttempt, backToCatalog, docked, pageNav, pageStrip }}
  /></>;

  if (recent) {
    const order = id => recent.includes(id) ? recent.indexOf(id) : recent.length;
    const used = (p) => Math.min(...(p.docPages || [p]).map((page) => order(page.id)));
    const items = asDocuments([...scopedPictures].reverse()).sort((a, b) => used(a) - used(b)).slice(0, 8);
    return <>{importer}
      {note && <p role="status" className="mb-2 text-sm text-amber-800">{note}</p>}
      {placedNote && <p role="status" className="sr-only">{placedNote.text}</p>}
      {items.length ? <ul aria-label={`Recent ${panelTitle.toLowerCase()}`} className="grid grid-cols-[repeat(auto-fill,minmax(min(6rem,100%),1fr))] gap-2">
        {items.map(item => {
          const crop = libraryFaceCrop(item);
          const name = nameOf(item, worksheet ? 'Worksheet' : 'Picture');
          const many = item.docPages?.length > 1;
          return <li key={item.id} className={`relative flex min-w-0 flex-col overflow-hidden rounded-xl border bg-white ${guidePic === item.id ? 'border-sky-500' : 'border-slate-200'}`}>
            {worksheet && hidden(item) && <TakenBackBadge text="Not given" />}
            <button type="button" aria-label={`Choose a part of ${name}`} title={name} onClick={() => onViewPicture({ id: item.id, material: item.material })}
              className="hover:bg-slate-50 focus-visible:outline-violet-600 focus-visible:-outline-offset-2">
              <img src={srcFor(item.id)} alt="" loading="lazy" className="aspect-square w-full object-contain p-1" />
              <span className="block truncate px-2 text-left text-xs font-bold text-slate-800">{name}</span>
              <span className="block px-2 pb-2 text-left text-xs text-slate-500">{pagesNote(item) || '\u00a0'}</span>
            </button>
            {many ? <button type="button" aria-label={`Open ${name}`} onClick={() => onViewPicture({ id: item.id, material: item.material })}
              className="flex min-h-11 items-center justify-center gap-1 border-t border-violet-100 bg-violet-50 text-xs font-bold text-violet-800 hover:bg-violet-100 focus-visible:outline-violet-600 focus-visible:-outline-offset-2">
              <Eye size={14} aria-hidden="true" />Open
            </button> : <button type="button" aria-label={crop ? `Add face from ${name}` : `Add ${name} to board`}
              onClick={() => { setNote(null); placePicture(item, name, { crop }); }}
              className="flex min-h-11 items-center justify-center gap-1 border-t border-violet-100 bg-violet-50 text-xs font-bold text-violet-800 hover:bg-violet-100 focus-visible:outline-violet-600 focus-visible:-outline-offset-2">
              <Plus size={14} aria-hidden="true" />{crop ? 'Add face' : 'Add'}
            </button>}
            {worksheet && access(item, name, 'row')}
            {guidePic === item.id && <button type="button" onClick={() => onGuide(null)} className="min-h-11 bg-sky-50 text-xs font-bold text-sky-800">Stop showing</button>}
          </li>;
        })}
      </ul> : <p className="text-sm leading-relaxed text-slate-600">{panelTitle} you add to this page will appear here.</p>}
      {starters && <div className="mt-3">{starters}</div>}
    </>;
  }

  return (<>{importer}
    <section aria-label={panelTitle} data-library-view='catalog' aria-busy={busy || (catalogVisible && libraryState.status === 'loading')} className={embedded ? 'flex flex-col gap-3' : card}>

      {canAdd && !browseOnly && <>
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          {worksheet && <input type="search" aria-label="Search worksheets" placeholder="Search worksheets" autoComplete="off"
            value={catalogQuery} onChange={event => setCatalogQuery(event.target.value)}
            className="min-h-11 min-w-0 flex-1 basis-44 rounded-xl border border-slate-300 px-3 text-sm focus-visible:outline-violet-600" />}
          <button ref={uploadTrigger} type="button" aria-label={worksheet ? 'Upload worksheet' : 'Upload picture'} disabled={busy || !uploadsReady || uploads >= uploadMax}
            onClick={() => fileRef.current?.click()} className={primary}>
            <Plus size={16} aria-hidden="true" />
            {busy ? 'Adding…' : <span>Upload<span className="max-[399px]:sr-only">{worksheet ? ' worksheet' : ' picture'}</span></span>}
          </button>
          <input ref={fileRef} type="file" accept={worksheet ? 'application/pdf,.pdf,image/*' : 'image/*'} className="hidden"
            onChange={event => {
              const file = event.target.files?.[0];
              event.target.value = '';
              addFile(file);
            }} />
          {uploads > 0 && <span className="text-xs font-semibold text-slate-600">{uploads}/{uploadMax}<span className="max-sm:sr-only"> uploads</span></span>}
          <label className="ml-auto inline-flex min-h-11 cursor-pointer items-center gap-2 text-xs font-semibold text-slate-700">
            <input type="checkbox" checked={view.keepOpen} onChange={event => updateView({ keepOpen: event.target.checked })} className="h-4 w-4 accent-violet-600" />
            <span>Keep<span className="max-sm:sr-only"> library</span> open</span>
          </label>
        </div>
        <p className="text-xs leading-relaxed text-slate-600">{worksheet ? 'Add PDF pages or an image to the board for this session.' : 'Upload or paste to add to the board for this session.'}</p>
        {!uploadsReady && <p role="status" className="text-xs font-semibold text-slate-600">Reconnect to your lesson to upload {worksheet ? 'worksheets' : 'pictures'}.</p>}
      </>}
      {placedNote && !catalogVisible && (
        <div role='status' className='rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-900'>
          <p className='flex items-start gap-2'><Check className='mt-0.5 h-4 w-4 shrink-0' aria-hidden='true' />{placedNote.text}</p>
          <button type='button' onClick={() => onViewPicture ? onViewPicture({ id: placedNote.id, ...(worksheet ? { material: 'worksheet' } : {}) }) : setOpenId(placedNote.id)} className='mt-1 min-h-10 rounded-lg px-2 text-xs font-bold underline underline-offset-2 hover:bg-emerald-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700'>
            Choose a part of this picture
          </button>
        </div>
      )}
      {note && (
        <p data-editor-control role='status' className='text-xs font-semibold text-amber-700'>
          {note}
        </p>
      )}
      {catalogVisible && <LibraryCatalog
        {...{ library: pictureCards, libraryState, catalogReady, loadLibraryImage, onRetryLibrary, viewCard,
          pictures, placedNote, guidePic, peerPic, pendingCards, addCard, onGiveAll, withheldIds, onTakeBack, access, uploads: myUploads,
          searchQuery, catalogQuery, setCatalogQuery, view, updateView,
          activity, libraryNote, setLibraryNote, dockFilter, emptyText: dockEmptyText, cardFilter, filterNote: cardFilterNote }}
      />}
      {notice && (
        <div
          role='status'
          className={`flex flex-wrap items-center gap-x-2 gap-y-1 rounded-xl px-3 py-2 text-sm font-semibold ${
            notice.tone === 'sky' ? 'bg-sky-50 text-sky-800' : 'bg-violet-50 text-violet-800'
          }`}
        >
          <span className={`h-2 w-2 shrink-0 rounded-full ${notice.tone === 'sky' ? 'bg-sky-500' : 'bg-violet-500'}`} aria-hidden='true' />
          {/* The text keeps room to read; in a narrow column the button wraps onto its own line. */}
          <span className='min-w-0 flex-1 basis-40'>{notice.text}</span>
          {notice.action && (
            <button type='button' onClick={notice.action.onClick} className='shrink-0 rounded-full bg-white px-2.5 py-0.5 text-xs font-bold shadow-sm ring-1 ring-current/20 hover:bg-slate-50'>
              {notice.action.label}
            </button>
          )}
        </div>
      )}
      {!student && sessionPictures.length > 0 && (
        <h3 className='mt-1 text-xs font-bold uppercase tracking-wide text-slate-500'>{catalogVisible ? 'Your session uploads' : 'In this session'} · {sessionEntries.length}</h3>
      )}
      {student && layout === 'side' && onBrowse && shown.length > 0 && (
        <button type='button' onClick={onBrowse} className={secondary}>
          <LayoutGrid className='h-4 w-4' aria-hidden='true' />
          Open picture library
        </button>
      )}
      {sessionPictures.length === 0 ? (catalogVisible ? null : (
        <p className='text-sm text-slate-500'>
          {catalogQuery ? 'No materials match your search.' : worksheet ? (student ? 'Your tutor hasn’t added any worksheets yet.' : 'Choose a page to add the whole worksheet or select a part with Magic Select.') : student ? 'Your tutor hasn’t added any pictures yet.' : 'Pick a library picture or upload your own. It appears on the board, ready to move and resize.'}
        </p>
      )) : (
        <ul aria-label='Session pictures' className={layout === 'drawer' ? 'grid grid-cols-[repeat(auto-fill,minmax(10.5rem,1fr))] gap-3' : embedded ? 'flex flex-col gap-2' : '-mx-1 flex max-h-[45vh] flex-col gap-2 overflow-y-auto px-1'}>
          {sessionEntries.map((p, i) => (
            <li
              key={p.id}
              // shrink-0: in the scrolling column a card keeps its height; without it, many pictures squash flat.
              className={`relative flex shrink-0 flex-col overflow-hidden rounded-xl border-2 bg-white hover:border-violet-400 ${
                p.id === guidePic
                  ? 'border-sky-400'
                  : p.id === peerPic
                    ? 'border-violet-400 ring-4 ring-violet-300'
                    : 'border-slate-200'
              }`}
            >
              {p.id === guidePic && (
                // Only the outline pulses: the picture itself stays solid.
                <span aria-hidden='true' className='pointer-events-none absolute inset-0 z-10 rounded-[10px] ring-4 ring-inset ring-sky-300 motion-safe:animate-pulse' />
              )}
              {!student && hidden(p) && <TakenBackBadge text={worksheet ? 'Not given' : undefined} />}
              {!student && onRemove && !p.library && (
                <button type='button' data-remove-picture aria-label={`Delete ${nameOf(p, `picture ${i + 1}`)}`} title='Delete from this lesson'
                  onClick={() => onRemove(p.docPages || p)}
                  className='absolute right-1 top-1 z-20 inline-flex h-11 w-11 items-center justify-center rounded-full text-slate-600 hover:text-rose-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-violet-600'>
                  <span className='inline-flex h-7 w-7 items-center justify-center rounded-full bg-white/95 shadow ring-1 ring-slate-200'><X size={16} aria-hidden='true' /></span>
                </button>
              )}
              {((student && p.id === guidePic) || (!student && p.id === peerPic)) && (
                <span
                  className={`pointer-events-none absolute left-2 top-2 z-10 rounded-full px-2 py-0.5 text-xs font-bold text-white shadow ${
                    student ? 'bg-sky-500' : 'bg-violet-600'
                  }`}
                >
                  {student ? 'Your tutor picked this' : 'Student is here'}
                </span>
              )}
              <button
                type='button'
                aria-label={student || p.docPages?.length > 1 ? `Open ${nameOf(p, `picture ${i + 1}`)}` : `Choose a part of ${nameOf(p, `picture ${i + 1}`)}`}
                onClick={() => {
                  if (onViewPicture) { onViewPicture({ id: p.id, material: p.material }); return; }
                  setNote(null);
                  setOpenId(p.id);
                }}
                className='block w-full'
              >
                <img
                  src={srcFor(p.id)}
                  alt=''
                  draggable={false}
                  loading='lazy'
                  decoding='async'
                  className={layout === 'drawer' ? 'block aspect-square h-auto w-full object-contain' : 'mx-auto block max-h-40 w-auto'}
                />
                {(layout === 'drawer' || embedded) && nameOf(p, '') && (
                  <span className='block border-t border-slate-100 px-2 py-1.5 text-left'>
                    <span className='block truncate text-sm font-bold text-slate-800'>{nameOf(p, '')}</span>
                    {pagesNote(p) && <span className='block text-xs text-slate-500'>{pagesNote(p)}</span>}
                  </span>
                )}
              </button>
              {!student && !(p.docPages?.length > 1) && (
                <button
                  type='button'
                  aria-label={`Add ${nameOf(p, `picture ${i + 1}`)} to board`}
                  onClick={() => {
                    setNote(null);
                    placePicture(p, p.title || `Picture ${i + 1}`, { keepOpen: view.keepOpen });
                  }}
                  className='flex min-h-11 items-center justify-center gap-2 border-t border-violet-100 bg-violet-50 px-3 py-2 text-sm font-bold text-violet-800 hover:bg-violet-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-violet-500'
                >
                  <Plus className='h-4 w-4' aria-hidden='true' />
                  Add to board
                </button>
              )}
              {onGuide && (
                <button
                  type='button'
                  aria-pressed={p.id === guidePic}
                  title={p.id === guidePic ? 'On your student’s screen now: click to stop' : 'Put this picture on your student’s screen'}
                  onClick={() => onGuide(p.id === guidePic ? null : p.id)}
                  className={`flex min-h-11 items-center justify-center gap-1.5 border-t px-2 py-2 text-sm font-bold ${
                    p.id === guidePic ? 'border-sky-500 bg-sky-500 text-white hover:bg-sky-600' : 'border-slate-100 text-sky-700 hover:bg-sky-50'
                  }`}
                >
                  <Eye className='h-4 w-4' aria-hidden='true' />
                  {p.id === guidePic ? 'Showing · Stop' : 'Show student'}
                </button>
              )}
              {!student && access(p, nameOf(p, `picture ${i + 1}`), 'row')}
            </li>
          ))}
        </ul>
      )}
      {starters}
    </section></>
  );
}
