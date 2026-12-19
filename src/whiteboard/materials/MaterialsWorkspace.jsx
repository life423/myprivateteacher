import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowLeft, BookOpen, Gamepad2, Search, X } from 'lucide-react';
import { cleanMaterialsView, loadMaterialsView, saveMaterialsView } from './materialsView.js';
import { useTeachingDock } from '../layout/dock.js';
import ThisLessonRow from './ThisLessonRow.jsx';

const destination = 'flex min-h-11 w-full min-w-0 flex-1 flex-wrap items-center justify-center gap-x-2 gap-y-1 rounded-lg border border-violet-200 bg-violet-50 px-2 py-2 text-sm font-bold leading-5 text-violet-900 hover:bg-violet-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-violet-600';

function TeachingNavigation({ lesson, activity, lessonTrigger, activityTrigger, onOpenGames, uid, slot, compact = false }) {
  const row = useRef(null);
  const [fits, setFits] = useState(false);
  // Measure only the space left by pages, Layers and zoom. Keep the original
  // panel shortcuts whenever the complete labelled pair can't fit.
  useLayoutEffect(() => {
    if (!slot) return;
    const buttons = row.current;
    const measure = () => setFits(buttons.offsetWidth <= slot.clientWidth);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(slot);
    observer.observe(buttons);
    return () => observer.disconnect();
  }, [slot]);
  const inFooter = slot && fits;
  const shortcut = 'inline-flex min-h-11 items-center gap-1.5 rounded-lg px-2 text-xs font-semibold text-violet-800 hover:bg-violet-100 focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-violet-600';
  return <>
    {slot && createPortal(
      <nav ref={row} data-teaching-shortcuts aria-label="Teaching tools" className={`flex w-max shrink-0 items-center gap-1 whitespace-nowrap ${fits ? '' : 'invisible'}`}>
        <section aria-label="Lesson shortcuts">
          <button type="button" ref={fits ? lessonTrigger : null} aria-label={lesson.title} title={lesson.detail || lesson.title} onClick={lesson.onOpen} className={shortcut}>
            <BookOpen className="h-4 w-4" aria-hidden="true" />{lesson.title}
          </button>
        </section>
        {activity && <button type="button" ref={fits ? activityTrigger : null} aria-controls={uid + '-games'} aria-expanded={false} onClick={onOpenGames} className={shortcut}>
          <Gamepad2 className="h-4 w-4" aria-hidden="true" />Games
        </button>}
      </nav>, slot)}
    {!inFooter && !activity?.open && (compact
      ? <button type="button" ref={lessonTrigger} data-dock-lesson aria-label={lesson.title} title={lesson.detail || 'Create or open a lesson plan'} onClick={lesson.onOpen} className={destination + ' !flex-none !flex-nowrap !justify-start'}>
        <BookOpen className="h-4 w-4 shrink-0 text-violet-700" aria-hidden="true" />
        <span className="min-w-0 truncate text-left">{lesson.title}{lesson.detail && <span className="block truncate text-xs font-medium text-slate-600">{lesson.detail}</span>}</span>
      </button>
      : <PanelShortcuts {...{ lesson, activity, lessonTrigger, activityTrigger, onOpenGames, uid }} />)}
  </>;
}

function PanelShortcuts({ lesson, activity, lessonTrigger, activityTrigger, onOpenGames, uid }) {
  const gameDetail = [activity?.current, activity?.detail].filter(Boolean).join(' · ');
  return (
    <nav data-workspace-shortcuts aria-labelledby={uid + '-tools-heading'} className="shrink-0 rounded-2xl border border-slate-200 bg-white p-2 max-md:border-0 max-md:bg-transparent max-md:p-0 [@media(max-height:540px)]:border-0 [@media(max-height:540px)]:p-0">
      <h2 id={uid + '-tools-heading'} className="mb-2 px-1 text-sm font-bold text-slate-800 max-md:sr-only [@media(max-height:540px)]:sr-only">Teaching tools</h2>
      <div className={lesson && activity ? 'grid grid-cols-2 gap-2' : 'grid'}>
        {lesson && (
          <section aria-label="Lesson shortcuts" className="flex min-w-0">
            <button type="button" ref={lessonTrigger} aria-label={lesson.title} aria-describedby={uid + '-lesson-detail'} aria-expanded={false} onClick={lesson.onOpen} className={destination + ' !py-1'}>
              {lesson.detail ? <>
                <BookOpen className="h-4 w-4 shrink-0 text-violet-700" aria-hidden="true" />
                <span className="min-w-min flex-1 text-left">{lesson.title}
                  <span id={uid + '-lesson-detail'} className="block w-0 min-w-full truncate text-xs font-medium text-slate-600">{lesson.detail}</span>
                </span>
              </> : <span className="min-w-0 text-center">
                <span className="block">{lesson.title}</span>
                <span id={uid + '-lesson-detail'} className="block text-xs font-medium leading-4 text-slate-600">Create or open</span>
              </span>}
            </button>
          </section>
        )}
        {activity && (
          <section aria-label="Game shortcuts" className="flex min-w-0">
            <button type="button" ref={activityTrigger} aria-label="Games" aria-expanded={false} aria-controls={uid + '-games'} aria-describedby={gameDetail ? uid + '-current-game' : undefined} onClick={onOpenGames} className={destination}>
              <Gamepad2 className="h-5 w-5 shrink-0 text-violet-700" aria-hidden="true" />
              <span className={gameDetail ? 'min-w-min flex-1 text-left' : 'min-w-min'}>Games
                {gameDetail && <span id={uid + '-current-game'} className="block w-0 min-w-full truncate text-xs font-medium text-slate-600">{gameDetail}</span>}
              </span>
            </button>
          </section>
        )}
      </div>
    </nav>
  );
}

// Search and scroll belong to each materials tab. The content can unmount safely;
// changing a tab never overwrites another tab's saved browsing position.
// In the tutor's teaching dock (see layout/dock.js) the categories become Letters, Sounds,
// Pictures, Marks, Sheets and Games, always in view: beside the content when the dock is under
// the board, above it when the dock is under the video. Games is a category there too.
export default function MaterialsWorkspace({ scope, tabs: allTabs, activity, lesson, shortcutSlot, pinned, finder }) {
  const dock = useTeachingDock();
  const tabs = dock ? allTabs.filter((tab) => !tab.dockHidden) : allTabs.filter((tab) => !tab.dockOnly);
  const [view, setView] = useState(() => loadMaterialsView(scope));
  const area = useRef(null), buttons = useRef({}), restoring = useRef(false);
  const frame = useRef(null);
  const [measuredConstrained, setConstrained] = useState(false);
  // The dock under the board is short by design: its header stays put and only the results scroll.
  const current = tabs.some((tab) => tab.id === view.active) ? view.active : tabs[0]?.id;
  const selected = tabs.find((tab) => tab.id === current);
  // A tab that fills the panel (the lesson helper) shrinks its own list instead, keeping its input in view.
  const constrained = measuredConstrained && dock !== 'bottom' && !selected?.fill;
  const scrollArea = constrained ? frame : area;
  const uid = useId();
  const gamesTab = dock && activity ? [{ id: 'games', label: 'Games' }] : [];
  // A tab marked last (the lesson helper) sits after Games.
  const tabList = [...tabs.filter((tab) => !tab.last), ...gamesTab, ...tabs.filter((tab) => tab.last)];
  const search = useRef(null);
  const activityTrigger = useRef(null), activityHeading = useRef(null);
  const lessonTrigger = useRef(null), lessonFrame = useRef(null), wasLessonOpen = useRef(false);
  const activityOpen = Boolean(activity?.open);
  const lessonOpen = Boolean(lesson?.open);
  const wasActivityOpen = useRef(activityOpen);
  useEffect(() => { saveMaterialsView(scope, view); }, [scope, view]);
  const update = (patch) => setView((old) => cleanMaterialsView({ ...old, ...patch }));
  // One search for the whole dock. Typing shows everything that matches; a category clears it.
  const finding = Boolean(dock && finder);
  const finderInput = useRef(null);
  const [finderQuery, setFinderQuery] = useState('');
  const searching = finding && finderQuery.trim() !== '';
  useEffect(() => {
    if (!finding) return undefined;
    const onKey = (event) => {
      if (event.key !== '/' || event.ctrlKey || event.metaKey || event.altKey || event.defaultPrevented) return;
      const target = event.target;
      if (target?.closest?.('input, textarea, select, [contenteditable="true"], [role="dialog"]')) return;
      if (!finderInput.current || finderInput.current.offsetParent === null) return;
      event.preventDefault();
      finderInput.current.focus();
      finderInput.current.select();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [finding]);
  const changeFinder = (value) => {
    setFinderQuery(value);
    if (value.trim() && activityOpen) activity.onClose();
    if (scrollArea.current) scrollArea.current.scrollTop = 0;
  };
  const finderBox = finding && <div data-dock-search className='relative shrink-0'>
    <Search className='pointer-events-none absolute left-3 top-3.5 h-4 w-4 text-slate-500' aria-hidden='true' />
    <input ref={finderInput} type='search' aria-label='Search tiles, sounds, pictures, sheets and games' aria-keyshortcuts='/' placeholder={finder.placeholder || 'Search, or type a word'}
      value={finderQuery} onChange={(event) => changeFinder(event.target.value)} onKeyDown={(event) => { if (event.key === 'Escape' && finderQuery) { event.preventDefault(); event.stopPropagation(); changeFinder(''); } }}
      autoComplete='off' spellCheck={false} className='[&::-webkit-search-cancel-button]:appearance-none min-h-11 w-full min-w-0 rounded-xl border border-slate-300 bg-white py-2 pl-9 pr-10 text-sm text-slate-800 placeholder:text-slate-500 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-violet-500' />
    {finderQuery ? <button type='button' aria-label='Clear search' onClick={() => { changeFinder(''); finderInput.current?.focus(); }} className='absolute right-0 top-0 inline-flex h-11 w-10 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100'><X className='h-4 w-4' aria-hidden='true' /></button>
      : <kbd aria-hidden='true' className='pointer-events-none absolute right-2.5 top-3 rounded border border-slate-300 bg-slate-50 px-1.5 text-xs font-semibold text-slate-500 max-lg:hidden'>/</kbd>}
  </div>;
  const choose = (id, focus = false) => {
    if (finderQuery) setFinderQuery('');
    if (id === 'games') { if (!activityOpen) openActivity(); if (focus) buttons.current[id]?.focus({ preventScroll: true }); return; }
    if (dock && activityOpen) activity.onClose();
    const scrollTop = scrollArea.current?.scrollTop || 0;
    setView((old) => cleanMaterialsView({ ...old, [current]: { ...old[current], scrollTop }, active: id }));
    if (focus) buttons.current[id]?.focus({ preventScroll: true });
  };
  useLayoutEffect(() => {
    const element = scrollArea.current;
    if (!element || !selected || activityOpen || lessonOpen) return undefined;
    restoring.current = true;
    const restore = () => {
      if (!restoring.current) return;
      const maximum = Math.max(0, element.scrollHeight - element.clientHeight);
      element.scrollTop = Math.min(view[current].scrollTop, maximum);
      if (maximum >= view[current].scrollTop) restoring.current = false;
    };
    const observer = new ResizeObserver(restore);
    if (element.firstElementChild) observer.observe(element.firstElementChild);
    if (area.current && area.current !== element) observer.observe(area.current);
    restore();
    const frame = requestAnimationFrame(restore);
    return () => { cancelAnimationFrame(frame); observer.disconnect(); };
  }, [current, view[current]?.query, activityOpen, lessonOpen, constrained]);
  // A pinned header must not leave a tiny results slit beside an active call.
  // At constrained heights the same panel scrolls as a whole, with one scroll owner.
  useLayoutEffect(() => {
    const element = frame.current;
    if (!element) return undefined;
    const measure = () => {
      if (element.clientHeight > 0) setConstrained(element.clientHeight < 260);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [activityOpen]);
  useLayoutEffect(() => {
    if (activityOpen !== wasActivityOpen.current) {
      // In the dock the Games category keeps focus, like any other category.
      if (!dock) (activityOpen ? activityHeading.current : activityTrigger.current)?.focus({ preventScroll: true });
      wasActivityOpen.current = activityOpen;
    }
  }, [activityOpen]);
  useLayoutEffect(() => {
    if (lessonOpen !== wasLessonOpen.current) {
      (lessonOpen ? lessonFrame.current?.querySelector('h2') : lessonTrigger.current)?.focus({ preventScroll: true });
      wasLessonOpen.current = lessonOpen;
    }
  }, [lessonOpen]);
  const openActivity = () => {
    const scrollTop = scrollArea.current?.scrollTop || 0;
    setView((old) => cleanMaterialsView({ ...old, [current]: { ...old[current], scrollTop } }));
    activity.onOpen();
  };
  const changeQuery = (query) => update({ [current]: { ...view[current], query, scrollTop: 0 } });
  const stopRestoring = () => { restoring.current = false; };
  const rememberScroll = (event) => {
    if (activityOpen || lessonOpen || restoring.current || event.currentTarget !== scrollArea.current) return;
    const scrollTop = scrollArea.current.scrollTop;
    setView((old) => ({ ...old, [current]: { ...old[current], scrollTop } }));
  };
  // A tab that fills the panel (the lesson helper) keeps its own scrolling and its input at the bottom.
  const fill = Boolean(selected?.fill) && !searching;
  const shownTab = searching ? null : dock && activityOpen ? 'games' : current;
  const tabStrip = (
    <div role='tablist' aria-label='Materials' aria-orientation={dock === 'bottom' ? 'vertical' : undefined} data-dock-tabs={dock || undefined}
      className={dock === 'bottom' ? `grid ${tabList.length > 3 ? 'grid-cols-2' : 'grid-cols-3'} gap-1` : `grid ${tabList.length > 3 ? 'grid-cols-4' : 'grid-cols-3'} ${dock ? 'shrink-0 gap-1 rounded-2xl border border-slate-200 bg-white p-1' : 'gap-1 border-b border-slate-200'}`}>
      {tabList.map((tab, index) => <button key={tab.id} ref={(node) => { buttons.current[tab.id] = node; }} id={`${uid}-${tab.id}-tab`} role='tab' type='button' aria-selected={shownTab === tab.id} aria-controls={tab.id === 'games' ? `${uid}-games` : `${uid}-${tab.id}-panel`} tabIndex={shownTab === tab.id || (!shownTab && index === 0) ? 0 : -1} aria-haspopup={tab.browse ? 'dialog' : undefined} onClick={() => { choose(tab.id); tab.browse?.(); }} onKeyDown={(event) => {
        const forward = ['ArrowRight', ...(dock === 'bottom' ? ['ArrowDown'] : [])], back = ['ArrowLeft', ...(dock === 'bottom' ? ['ArrowUp'] : [])];
        const next = forward.includes(event.key) ? (index + 1) % tabList.length : back.includes(event.key) ? (index + tabList.length - 1) % tabList.length : event.key === 'Home' ? 0 : event.key === 'End' ? tabList.length - 1 : null;
        if (next === null) return;
        event.preventDefault(); choose(tabList[next].id, true);
      }} className={dock
        ? `min-h-11 min-w-0 rounded-xl px-1 text-xs font-bold transition-colors duration-150 motion-reduce:transition-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-violet-500 ${shownTab === tab.id ? 'bg-violet-600 text-white' : 'bg-white text-slate-700 ring-1 ring-inset ring-slate-200 hover:bg-violet-50'}`
        : `min-h-11 min-w-0 rounded-t-lg border-b-2 px-1 text-xs font-bold transition-colors duration-150 motion-reduce:transition-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-violet-500 ${current === tab.id ? 'border-violet-600 bg-violet-50 text-violet-800' : 'border-transparent text-slate-600 hover:bg-slate-50 hover:text-slate-900'}`}>{dock ? tab.dockLabel || tab.label : tab.label}</button>)}
    </div>
  );
  // In the dock the lesson's steps and starred cards are pinned above every category, and the
  // Lesson plans button sits in that row's header.
  // An empty row gives up its column in the short bottom strip; Lesson plans stays in the rail.
  // On a tablet's short sheet the helper's chat gets that room instead.
  const row = dock && pinned && (pinned.items.length || dock !== 'bottom') && !(dock === 'sheet' && fill && !searching) ? <ThisLessonRow {...pinned} dock={dock} loadImage={pinned.loadImage}
    lesson={lesson && { onOpen: lesson.onOpen, label: pinned.planOpen ? 'Guide' : 'Lesson plans', detail: lesson.detail }} lessonTrigger={lesson?.trigger || lessonTrigger} /> : null;
  const navigation = !row && !lessonOpen && (lesson || activity) && (
    <TeachingNavigation
      // In the dock Lesson plans always has its own button, never only a small link under the board.
      slot={dock || activityOpen ? null : shortcutSlot}
      lesson={lesson}
      activity={dock ? null : activity}
      lessonTrigger={lesson?.trigger || lessonTrigger}
      activityTrigger={activityTrigger}
      onOpenGames={openActivity}
      uid={uid}
      compact={Boolean(dock)}
    />
  );
  return (
    <div data-materials-workspace data-workspace-view={activityOpen ? 'games' : 'materials'} className={`flex h-full min-h-0 flex-1 gap-2 ${dock === 'bottom' ? 'flex-row' : 'flex-col'}`}>
      {dock === 'bottom'
        ? <div data-dock-rail className='flex w-48 shrink-0 flex-col gap-2 overflow-y-auto'>{finderBox}{tabStrip}{navigation}</div>
        : <>{row}{finderBox}{dock && tabStrip}{navigation}</>}
      {dock === 'bottom' && row && <div data-dock-pinned className='flex min-h-0 w-[min(34%,26rem)] shrink-0 flex-col [&>section]:h-full [&>section]:overflow-hidden'>{row}</div>}
      {/* Keep materials mounted while game controls are open, including unsent tile text. */}
      <section ref={frame} aria-label='Materials' hidden={(activityOpen && !searching) || lessonOpen} data-materials-scroll={constrained || undefined} onWheel={stopRestoring} onPointerDown={stopRestoring} onKeyDownCapture={stopRestoring} onScroll={rememberScroll} className={`${(activityOpen && !searching) || lessonOpen ? 'hidden' : 'flex'} ${constrained ? 'overflow-y-auto' : 'overflow-hidden'} min-h-0 min-w-0 flex-1 flex-col rounded-2xl border border-slate-200 bg-white`}>
        {!searching && <header className={`${dock && !selected?.actions && !selected?.browse ? 'sr-only' : ''} shrink-0 border-b border-slate-200 px-3 ${dock ? 'py-1' : selected?.browse ? 'pt-2' : constrained ? 'py-2' : 'pb-3 pt-2'}`}>
          <h2 data-workspace-heading className={dock || constrained || tabs.some(tab => tab.browse) ? 'sr-only' : 'mb-2 text-sm font-bold text-slate-800'}>Materials</h2>
          {!dock && tabStrip}
          {selected?.search === false || (finding && !selected?.browse) ? <div className={`flex items-center gap-1 ${selected?.fill && !selected.actions ? 'sr-only' : dock ? 'py-1' : 'mt-3'}`}>
            <h3 className={dock || selected.fill ? 'sr-only' : 'text-sm font-semibold text-slate-800'}>{selected.heading || selected.label}</h3>
            {selected.actions && <div key={current} data-materials-actions className='ml-auto flex shrink-0 items-center'>{selected.actions}</div>}
          </div> : selected?.browse ? <div className="flex items-center justify-between gap-1 pt-1">
            <h3 className="text-sm font-semibold text-slate-800">Recent</h3>
            <button type="button" data-browse-all aria-haspopup="dialog" aria-label={`Browse all ${selected.label.toLowerCase()}`} onClick={selected.browse}
              className="ml-auto min-h-11 rounded-lg px-2 text-sm font-semibold text-violet-700 hover:bg-violet-50 focus-visible:outline-violet-600">Browse all</button>
            {selected.actions}
          </div> : <div className={`flex items-center gap-1 ${dock ? 'py-1' : constrained ? 'mt-2' : 'mt-3'}`}>
            <div className='relative min-w-0 flex-1'>
            <Search className='pointer-events-none absolute left-3 top-3.5 h-4 w-4 text-slate-500' aria-hidden='true' />
            <input ref={search} type='search' aria-label={`Search ${selected?.label.toLowerCase()}`} placeholder={selected?.placeholder || `Search ${selected?.label.toLowerCase()}`} value={view[current]?.query || ''} onChange={(event) => changeQuery(event.target.value)} autoComplete='off' spellCheck={false} className='min-h-11 w-full min-w-0 rounded-xl border border-slate-300 bg-white py-2 pl-9 pr-10 text-sm text-slate-800 placeholder:text-slate-500 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-violet-500' />
            {view[current]?.query && <button type='button' aria-label={`Clear ${selected?.label.toLowerCase()} search`} onClick={() => { changeQuery(''); search.current?.focus(); }} className='absolute right-0 top-0 inline-flex h-11 w-10 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100'><X className='h-4 w-4' aria-hidden='true' /></button>}
            </div>
            {selected?.actions && <div key={current} data-materials-actions className='flex shrink-0 items-center'>{selected.actions}</div>}
          </div>}
        </header>}
        <div ref={area} data-materials-scroll={!constrained || undefined} onScroll={rememberScroll} className={`min-h-0 ${fill ? 'flex flex-col' : 'p-3'} ${constrained ? 'shrink-0' : fill ? 'flex-1 overflow-hidden' : 'flex-1 overflow-y-auto'}`} onWheel={stopRestoring} onPointerDown={stopRestoring} onKeyDownCapture={stopRestoring}>
          {searching ? <div role='region' aria-label='Search results' className='min-w-0'>{finder.render(finderQuery.trim())}</div>
            : <div key={current} id={`${uid}-${current}-panel`} role='tabpanel' aria-labelledby={`${uid}-${current}-tab`} className={fill ? 'flex min-h-0 min-w-0 flex-1 flex-col' : 'min-w-0'}>{selected?.content(finding ? '' : view[current]?.query || '')}</div>}
        </div>
      </section>
      {lesson && <div ref={lessonFrame} hidden={!lessonOpen} className={`${lessonOpen ? 'flex' : 'hidden'} min-h-0 min-w-0 flex-1 flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white`}>{lesson.content}</div>}

      {activity && <>
        <section id={`${uid}-games`} aria-label='Games' hidden={!activityOpen || lessonOpen} className={`${activityOpen && !lessonOpen ? 'flex' : 'hidden'} min-h-0 min-w-0 flex-1 flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white`}>
          <header className={dock ? 'sr-only' : 'shrink-0 border-b border-slate-200 px-3 pb-3 pt-2'}>
            {!dock && <button type='button' onClick={activity.onClose} className='-ml-2 mb-1 inline-flex min-h-11 items-center gap-2 rounded-lg px-2 text-sm font-semibold text-violet-800 transition-colors duration-150 motion-reduce:transition-none hover:bg-violet-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-violet-500'>
              <ArrowLeft className='h-4 w-4' aria-hidden='true' />Return to materials
            </button>}
            <h2 ref={activityHeading} tabIndex={-1} data-workspace-heading className='rounded text-base font-bold text-slate-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-violet-500'>Games</h2>
            <p className='mt-1 text-xs leading-relaxed text-slate-500'>Choose an activity for your board.</p>
          </header>
          <div data-games-panel className='min-h-0 flex-1 overflow-y-auto overscroll-contain'>{activity.content}</div>
        </section>

      </>}

    </div>
  );
}
