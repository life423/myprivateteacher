import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { ChevronDown, ArrowBigRight, Plus, Star, ArrowBigLeft, X } from 'lucide-react';
import { TakenBackBadge } from './TakeBack.jsx';
import WordTiles from './WordTiles.jsx';
import MyUploads from './MyUploads.jsx';
import { useTeachingDock } from '../layout/dock.js';
import { PLACE_AS, PLACE_AS_LABEL, SHELF_EVENT, articulationParts, loadLessonShelf, saveLessonShelf, toggleLessonShelf, catalogCollections, collectionLabel, filterLibraryCards, keepPictureLibraryOpen, placeAsAction, isSoundPicture, pictureKindOf, loadPictureKind, savePictureKind, PICTURE_KINDS, PICTURE_KIND_LABEL, wordSetLabel } from './libraryCatalog.js';

// Catalog previews remain private and do not consume session-picture slots.
export function LibraryPhoto({ card, loadImage, onOpen, disabled }) {
  const button = useRef(null);
  const [state, setState] = useState({ src: null, error: false, loading: false });
  const active = useRef(true);
  const load = () => {
    if (state.loading) return;
    setState({ src: null, error: false, loading: true });
    Promise.resolve().then(() => loadImage(card.id)).then((src) => {
      if (active.current) setState({ src, error: false, loading: false });
    }).catch(() => {
      if (active.current) setState({ src: null, error: true, loading: false });
    });
  };
  useEffect(() => {
    active.current = true;
    setState({ src: null, error: false, loading: false });
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) { observer.disconnect(); load(); }
    }, { rootMargin: '240px' });
    observer.observe(button.current);
    return () => { active.current = false; observer.disconnect(); };
  }, [card.id, loadImage]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <button ref={button} type='button' onClick={() => state.error ? load() : onOpen()} disabled={disabled || (!state.src && !state.error)}
      aria-label={state.error ? `Retry picture for ${card.title}` : `Preview ${card.title}`}
      className='relative block aspect-square min-h-11 w-full bg-slate-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-violet-500'>
      {state.src ? <img src={state.src} alt={card.title} width={card.w} height={card.h} loading='lazy' decoding='async' draggable={false} className='block h-full w-full object-contain' /> : (
        <span className='absolute inset-0 flex items-center justify-center p-3 text-center text-xs text-slate-500'>
          {state.error ? 'Picture unavailable. Tap to retry.' : <span role='status'>Loading picture…</span>}
        </span>
      )}
    </button>
  );
}

export function LibraryCatalog({
  library, libraryState, catalogReady, loadLibraryImage, onRetryLibrary, viewCard,
  pictures, placedNote, guidePic, peerPic, pendingCards, addCard, onGiveAll, withheldIds = new Set(), onTakeBack, access,
  searchQuery, catalogQuery, setCatalogQuery, view, updateView,
  activity, libraryNote, setLibraryNote,
  dockFilter, emptyText, // in the teaching dock: which cards this tab shows, and what to say when none do
  cardFilter, filterNote, // anywhere: a part of the library, with a line saying where the rest is
  uploads, // the tutor's own My uploads: { onAdd, onGive, onOpenPdf }, or nothing outside a signed-in lesson
}) {
  const { busy, busyRef, working } = activity;
  const catalogCollection = view.collection;

  const setCatalogCollection = (collection) => updateView({ collection, scrollTop: 0 });

  const faceGesture = useRef(null);
  const catalogSearch = useRef(null);
  const dock = useTeachingDock();
  const hasParts = useMemo(() => library.some((card) => articulationParts(card)), [library]);
  const placeAs = view.placeAs || 'mouth';
  const [shelf, setShelf] = useState(() => loadLessonShelf());
  useEffect(() => {
    const sync = (event) => setShelf(event.detail);
    window.addEventListener(SHELF_EVENT, sync);
    return () => window.removeEventListener(SHELF_EVENT, sync);
  }, []);
  const star = (item) => setShelf(saveLessonShelf(toggleLessonShelf(shelf, item.id)));
  const lessonCards = shelf.map((id) => library.find((card) => card.id === id)).filter(Boolean);
  const filtersTrigger = useRef(null);
  const filtersId = useId();
  const filtersOpen = view.filtersOpen === true;
  // The dock's Sounds and Pictures tabs each show their own part of the library.
  const scoped = useMemo(() => {
    const own = cardFilter ? library.filter(cardFilter) : library;
    return dock && dockFilter ? own.filter(dockFilter) : own;
  }, [library, dock, dockFilter, cardFilter]);
  // Mouth cards or word pictures: a switch picks one kind when the library holds both.
  // My uploads is a third kind, beside them, wherever the tutor's own files are available.
  const [savedKind, setKindState] = useState(() => loadPictureKind());
  const mine = Boolean(uploads) && !(dock && dockFilter);
  const kindOptions = useMemo(() => {
    if (dock && dockFilter) return [];
    const options = PICTURE_KINDS.filter((option) => option === 'mine' ? mine : scoped.some((item) => pictureKindOf(item) === option));
    return options.length > 1 ? options : [];
  }, [scoped, dock, dockFilter, mine]);
  const kind = kindOptions.includes(savedKind) ? savedKind : kindOptions.find((option) => option !== 'mine') || 'mouth';
  const bothKinds = kindOptions.filter((option) => option !== 'mine').length > 1;
  const showingMine = kind === 'mine' && mine;
  const shown = useMemo(() => bothKinds ? scoped.filter((item) => pictureKindOf(item) === kind) : scoped, [scoped, bothKinds, kind]);
  const setKind = (next) => {
    if (next === kind) return;
    setKindState(next);
    savePictureKind(next);
    updateView({ collection: '', scrollTop: 0 });
    setLibraryNote(null);
  };
  const collections = useMemo(() => catalogCollections(shown), [shown]);
  const activeCollection = collections.includes(catalogCollection) ? catalogCollection : '';
  const filteredLibrary = useMemo(() => filterLibraryCards(shown, { collection: activeCollection, query: catalogQuery }), [shown, activeCollection, catalogQuery]);
  const wordSets = bothKinds && kind === 'words' ? collections.filter((name) => shown.some((item) => item.collection === name && isSoundPicture(item))) : [];
  const filtersActive = Boolean(catalogQuery.trim() || activeCollection);
  const toggleFilters = () => {
    updateView({ filtersOpen: !filtersOpen });
    if (filtersOpen) filtersTrigger.current?.focus({ preventScroll: true });
  };
  const clearFilters = () => {
    updateView({ query: '', collection: '', scrollTop: 0 });
    setLibraryNote(null);
    catalogSearch.current?.focus({ preventScroll: true });
  };

  const inSession = (card) => pictures.some((p) => p.library === card.id);
  const sessionCard = (card) => pictures.find((p) => p.library === card.id);
  // The student has a card once it is in the session, until the tutor takes it back.
  const studentHas = (card) => { const p = sessionCard(card); return Boolean(p && !withheldIds.has(p.id)); };
  const givenIds = filteredLibrary.filter(studentHas).map((card) => sessionCard(card).id);
  const takeBackAll = () => {
    if (!onTakeBack || !givenIds.length) return;
    onTakeBack(givenIds);
    setLibraryNote(`${givenIds.length} card${givenIds.length === 1 ? '' : 's'} taken back. Your student no longer sees ${givenIds.length === 1 ? 'it' : 'them'}.`);
  };

  // One card at a time, right on the card: give it to the student, or take it back.
  const [giving, setGiving] = useState(() => new Set());
  const giveOne = async (card) => {
    if (!onGiveAll || giving.has(card.id)) return;
    setGiving((now) => new Set(now).add(card.id));
    setLibraryNote(null);
    try {
      const result = await onGiveAll([card]);
      setLibraryNote(result?.error || `${card.title} given. Your student can open it from Pictures.`);
    } catch {
      setLibraryNote(`${card.title} couldn’t be given. Please try again.`);
    } finally {
      setGiving((now) => { const next = new Set(now); next.delete(card.id); return next; });
    }
  };
  // Share the catalog selection, so a search or collection filter also limits bulk sharing.
  const giveAll = async () => {
    if (!onGiveAll || busyRef.current || !filteredLibrary.length) return;
    working(true);
    setLibraryNote(null);
    try {
      const result = await onGiveAll(filteredLibrary);
      setLibraryNote(result?.error || (result?.added ? `${result.added} card${result.added === 1 ? '' : 's'} added. Your student can open them from Pictures.` : 'These cards are already in this session.'));
    } catch {
      setLibraryNote('The library couldn’t be shared. Please try again.');
    } finally {
      working(false);
    }
  };

  // macOS Control-click may dispatch contextmenu as well as click. Each pointer
  // gesture activates the action once; a new press can add another face normally.
  const facePointerDown = (event) => { faceGesture.current = { element: event.currentTarget, handled: false }; };
  const activateFace = (item, event) => {
    if (event.type === 'contextmenu') {
      if (!event.ctrlKey) return;
      event.preventDefault();
    }
    const gesture = faceGesture.current;
    if ((event.detail !== 0 || event.type === 'contextmenu') && gesture?.element === event.currentTarget) {
      if (gesture.handled) return;
      gesture.handled = true;
    }
    addCard(item, { keepOpen: keepPictureLibraryOpen(event, view.keepOpen), placeAs: view.placeAs || 'mouth' });
  };

  const card = (item, onShelf) => {
          const existing = pictures.find((picture) => picture.library === item.id);
          const showing = existing?.id === guidePic;
          return (
            <li key={item.id} {...(onShelf ? { 'data-lesson-card': item.id } : { 'data-library-card': item.id })} className={`relative flex min-w-0 flex-col overflow-hidden rounded-xl border-2 bg-white ${showing ? 'border-sky-400' : existing?.id === peerPic ? 'border-violet-400 ring-2 ring-violet-200' : 'border-slate-200'}`}>
              {existing && withheldIds.has(existing.id) && <TakenBackBadge />}
              <button type='button' data-lesson-star={shelf.includes(item.id) ? 'on' : 'off'} aria-pressed={shelf.includes(item.id)} onClick={() => star(item)}
                aria-label={shelf.includes(item.id) ? `Remove ${item.title} from This lesson` : `Add ${item.title} to This lesson`} title={shelf.includes(item.id) ? 'Remove from This lesson' : 'Keep at the top for this lesson'}
                className={`absolute right-1 top-1 z-10 inline-flex h-9 w-9 items-center justify-center rounded-lg bg-white/90 shadow-sm ring-1 ring-slate-200 hover:bg-amber-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-violet-500 ${shelf.includes(item.id) ? 'text-amber-500' : 'text-slate-400'}`}>
                <Star className='h-4 w-4' fill={shelf.includes(item.id) ? 'currentColor' : 'none'} aria-hidden='true' />
              </button>
              <LibraryPhoto card={item} loadImage={loadLibraryImage} disabled={!catalogReady} onOpen={() => viewCard(item)} />
              {Array.isArray(item.parts) && item.parts.length
                ? <h3 className='border-t border-slate-100 px-2 py-1.5'><WordTiles parts={item.parts} label={item.title} /></h3>
                : <h3 className='border-t border-slate-100 px-2 py-1 text-[13px] font-bold leading-snug text-slate-800'>{item.title}</h3>}
              <div data-card-actions className={`mt-auto grid grid-cols-1 border-t border-slate-100 ${dock ? '' : 'min-[420px]:grid-cols-2'}`}>
                <button type='button' disabled={pendingCards.has(item.id) || !catalogReady} aria-label={placeAsAction(placeAs, item) === 'Add' ? `Add ${item.title}` : `${placeAsAction(placeAs, item)} from ${item.title}`} onPointerDown={facePointerDown} onClick={(event) => activateFace(item, event)} onContextMenu={(event) => activateFace(item, event)} className='flex min-h-11 min-w-0 items-center justify-center gap-1 bg-violet-600 px-1.5 py-2 text-[11px] font-bold text-white hover:bg-violet-700 disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-violet-300'>
                  <Plus className='h-3 w-3 shrink-0' aria-hidden='true' /> {pendingCards.has(item.id) ? 'Adding…' : placeAsAction(placeAs, item)}
                </button>
                <button type='button' disabled={!catalogReady} aria-label={`View ${item.title}`} onClick={() => viewCard(item)} className={`hidden min-h-11 min-w-0 items-center justify-center border-l border-slate-200 ${dock ? '' : 'min-[420px]:flex'} px-1.5 py-2 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-violet-500`}>View card</button>
                {onGiveAll && !existing && <button type='button' data-card-give aria-label={`Give ${item.title} to student`} disabled={giving.has(item.id) || !catalogReady} onClick={() => { void giveOne(item); }}
                    className={`flex min-h-11 min-w-0 items-center justify-center gap-1 border-t border-slate-200 bg-amber-50 px-1.5 py-2 text-[11px] font-semibold text-amber-900 hover:bg-amber-100 disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-violet-500 ${dock ? '' : 'min-[420px]:col-span-2'}`}>
                    <ArrowBigRight className='h-3 w-3 shrink-0' aria-hidden='true' />{giving.has(item.id) ? 'Giving…' : 'Give to student'}</button>}
              </div>
              {existing && access?.(existing, item.title, 'row')}
            </li>
          );
  };

  return (
    <section aria-label='Picture library catalog' className='flex flex-col gap-1.5'>
      {placedNote && <p role='status' className='sr-only'>{placedNote.text}</p>}
      {libraryState.status === 'waiting' && <p role='status' className='rounded-xl bg-slate-100 px-3 py-3 text-sm text-slate-700'>Reconnecting to your lesson. The picture library will load automatically.</p>}
      {libraryState.status === 'loading' && <p role='status' className='rounded-xl bg-violet-50 px-3 py-3 text-sm font-semibold text-violet-800'>Loading picture library…</p>}
      {libraryState.status === 'error' && (
        <div role='alert' className='rounded-xl border border-amber-200 bg-amber-50 px-3 py-3 text-sm text-amber-900'>
          <p>{libraryState.message || 'The picture library could not be loaded. Please try again.'}</p>
          <button type='button' onClick={onRetryLibrary} className='mt-2 inline-flex min-h-11 items-center rounded-lg border border-amber-300 bg-white px-3 py-2 text-sm font-bold hover:bg-amber-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-700'>Retry picture library</button>
        </div>
      )}
      {kindOptions.length > 1 && <div role='radiogroup' aria-label='Picture kind' data-picture-kind={kind} className='flex min-w-0 gap-1 rounded-xl bg-violet-50 p-1 ring-1 ring-inset ring-violet-200'>
        {kindOptions.map((option) => <button key={option} type='button' role='radio' aria-checked={kind === option} onClick={() => setKind(option)}
          className={`min-h-10 min-w-0 flex-1 rounded-lg px-2 text-sm font-bold focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-violet-500 ${kind === option ? 'bg-violet-600 text-white shadow-sm' : 'text-slate-700 hover:bg-white'}`}>{PICTURE_KIND_LABEL[option]}</button>)}
      </div>}
      {showingMine ? <MyUploads onAdd={uploads.onAdd} onGive={uploads.onGive} onOpenPdf={uploads.onOpenPdf} /> : <>
      {searchQuery === undefined && <div data-catalog-filters className='min-w-0'>
        <div className='flex min-h-11 flex-wrap items-center gap-1.5'>
          <input ref={catalogSearch} type='search' aria-label='Search picture library'
            placeholder='Search pictures' value={catalogQuery}
            onChange={(event) => { setCatalogQuery(event.target.value); setLibraryNote(null); }}
            autoComplete='off' spellCheck={false}
            className='min-h-11 min-w-0 flex-1 rounded-xl border border-slate-300 px-3 text-sm text-slate-800 focus-visible:outline-violet-500' />
          <button ref={filtersTrigger} type='button' onClick={toggleFilters} aria-expanded={filtersOpen} aria-controls={filtersId}
            className={`inline-flex min-h-11 min-w-0 items-center gap-1.5 rounded-lg border px-2 text-xs font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-500 ${filtersActive ? 'border-violet-200 bg-violet-50 text-violet-800' : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'}`}>
            <span className='truncate'>{activeCollection ? collectionLabel(activeCollection) : 'Filter & share'}</span>
            <ChevronDown className={`h-4 w-4 shrink-0 motion-safe:transition-transform motion-safe:duration-200 ${filtersOpen ? 'rotate-180' : ''}`} aria-hidden='true' />
          </button>
          {catalogReady && <p role='status' aria-label={`${filteredLibrary.length} of ${shown.length} cards`} className='ml-auto shrink-0 text-xs text-slate-600 max-sm:sr-only'>{filtersActive ? `${filteredLibrary.length}/${shown.length}` : shown.length} cards</p>}
          {filtersActive && <button type='button' onClick={clearFilters} aria-label='Clear filters' title='Clear filters' className='inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-violet-700 hover:bg-violet-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-500'><X className='h-4 w-4' aria-hidden='true' /></button>}
        </div>
        <div id={filtersId} aria-hidden={!filtersOpen} inert={filtersOpen ? undefined : ''} className={`grid transition-[grid-template-rows,opacity] duration-200 ease-out motion-reduce:transition-none ${filtersOpen ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'}`}>
          <div className='min-h-0 overflow-hidden'>
            <div role='group' aria-label='Picture library filters' className='mt-2 grid min-w-0 gap-2'>
            <label className='flex min-w-0 flex-col gap-1'>
              <span className='text-xs font-semibold text-slate-600'>Collection</span>
              <select
                aria-label='Card collection'
                value={activeCollection}
                onChange={(event) => { setCatalogCollection(event.target.value); setLibraryNote(null); }}
                className='min-h-11 min-w-0 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-500'
              >
                <option value=''>All collections</option>
                {collections.map((name) => <option key={name} value={name}>{collectionLabel(name)}</option>)}
              </select>
            </label>
            {onGiveAll && (
              <button
                type='button'
                disabled={busy || !catalogReady || !filteredLibrary.length || filteredLibrary.every(studentHas)}
                onClick={giveAll}
                className='inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-500'
              >
                <ArrowBigRight className='h-3.5 w-3.5' aria-hidden='true' />
                {busy ? 'Adding…' : `Give all ${filteredLibrary.length} to student`}
              </button>
            )}
            {onTakeBack && givenIds.length > 0 && (
              <button
                type='button'
                onClick={takeBackAll}
                className='inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs font-semibold text-slate-700 hover:border-rose-300 hover:bg-rose-50 hover:text-rose-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-500'
              >
                <ArrowBigLeft className='h-3.5 w-3.5' aria-hidden='true' />
                {`Take back ${givenIds.length === filteredLibrary.length ? 'all ' : ''}${givenIds.length} from student`}
              </button>
            )}
            </div>
          </div>
        </div>
      </div>}
      {filterNote && scoped.length < library.length && <p data-library-filter-note className='text-xs text-slate-600'>{filterNote}</p>}
      {libraryNote && (
        <p role='status' className='text-xs font-semibold text-slate-600'>
          {libraryNote}
        </p>
      )}
      {wordSets.length > 1 && <div role='radiogroup' aria-label='Word picture sets' data-word-sets className='flex min-w-0 flex-wrap items-center gap-1'>
        {['', ...wordSets].map((name) => <button key={name || 'all'} type='button' role='radio' aria-checked={activeCollection === name} onClick={() => { setCatalogCollection(name); setLibraryNote(null); }}
          className={`min-h-9 rounded-full px-3 text-xs font-bold focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-violet-500 ${activeCollection === name ? 'bg-violet-600 text-white' : 'bg-white text-slate-700 ring-1 ring-inset ring-slate-200 hover:bg-violet-50'}`}>{name ? wordSetLabel(name) : 'All'}</button>)}
      </div>}
      {hasParts && !(bothKinds && kind === 'words') && <div role='radiogroup' aria-label='Place as' data-place-as={placeAs} className='flex min-w-0 flex-wrap items-center gap-1'>
        <span aria-hidden='true' className={dock ? 'sr-only' : 'mr-1 text-xs font-semibold text-slate-600'}>Place as</span>
        {PLACE_AS.map((option) => <button key={option} type='button' role='radio' aria-checked={placeAs === option} onClick={() => updateView({ placeAs: option })}
          title={{ mouth: 'Add the mouth photo', diagram: 'Add the mouth diagram', both: 'Add the photo and the diagram, as two pieces', card: 'Add the whole card' }[option]}
          className={`min-h-9 rounded-full text-xs font-bold ${dock ? 'flex-1 px-1.5' : 'px-3'} focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-violet-500 ${placeAs === option ? 'bg-violet-600 text-white' : 'bg-white text-slate-700 ring-1 ring-inset ring-slate-200 hover:bg-violet-50'}`}>{PLACE_AS_LABEL[option]}</button>)}
      </div>}
      {/* In the teaching dock the cards size to the dock, not the window; a tap on the photo views the card. */}
      {lessonCards.length > 0 && !catalogQuery.trim() && <div data-this-lesson className='flex flex-col gap-1.5'>
        <div className='flex items-center gap-2'>
          <h3 className='text-sm font-semibold text-slate-800'>This lesson</h3>
          <span className='text-xs text-slate-500'>{lessonCards.length} starred</span>
          <button type='button' onClick={() => setShelf(saveLessonShelf([]))} className='ml-auto min-h-9 rounded-lg px-2 text-xs font-semibold text-violet-700 hover:bg-violet-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-violet-500'>Clear</button>
        </div>
        <ul aria-label='This lesson' className={dock ? 'grid grid-cols-[repeat(auto-fill,minmax(7rem,1fr))] gap-2' : 'grid grid-cols-2 gap-2 sm:grid-cols-3 sm:gap-3 lg:grid-cols-4'}>{lessonCards.map((item) => card(item, true))}</ul>
        <h3 className='mt-1 text-sm font-semibold text-slate-800'>All cards</h3>
      </div>}
      <ul aria-label='Library cards' className={dock ? 'grid grid-cols-[repeat(auto-fill,minmax(7rem,1fr))] gap-2' : 'grid grid-cols-2 gap-2 sm:grid-cols-3 sm:gap-3 lg:grid-cols-4'}>
        {filteredLibrary.map((item) => card(item, false))}
      </ul>
      {catalogReady && !filteredLibrary.length && <p className='rounded-xl bg-slate-50 px-3 py-3 text-sm text-slate-600'>{shown.length ? 'No cards match. Try another sound or keyword, or clear the filters.' : emptyText || 'No library cards are available yet.'}</p>}
      </>}
    </section>
  );
}
