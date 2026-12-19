import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { ArrowBigRight, ArrowUp, ChevronRight, FileText, Folder, FolderPlus, MoreHorizontal, Pencil, Plus, Trash2, Upload, FolderInput, X } from 'lucide-react';
import { FROM_LESSONS } from '../../../shared/uploads.js';
import {
  UPLOAD_DRAG, canMoveInto, childrenOf, countInside, fileAsFile, fileUrl, folderPath, formatSize, isImageFile, isPdfFile,
  loadUploadsFolder, myUploads, nextSelection, saveUploadsFolder,
} from './myUploads.js';

const button = 'inline-flex min-h-10 min-w-0 items-center justify-center gap-1.5 rounded-lg px-2.5 text-xs font-bold focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-violet-500 disabled:opacity-50';
const hasFiles = (event) => [...(event.dataTransfer?.types || [])].includes('Files');
const hasItems = (event) => [...(event.dataTransfer?.types || [])].includes(UPLOAD_DRAG);
const mod = (event) => event.ctrlKey || event.metaKey;

function Thumb({ item }) {
  const [src, setSrc] = useState(null);
  const [failed, setFailed] = useState(false);
  const box = useRef(null);
  useEffect(() => {
    if (item.kind !== 'image') return undefined;
    let alive = true;
    const observer = new IntersectionObserver((entries) => {
      if (!entries.some((entry) => entry.isIntersecting)) return;
      observer.disconnect();
      fileUrl(item.id).then((url) => alive && setSrc(url), () => alive && setFailed(true));
    }, { rootMargin: '200px' });
    observer.observe(box.current);
    return () => { alive = false; observer.disconnect(); };
  }, [item.id, item.kind]);
  return (
    <span ref={box} className='flex aspect-square w-full items-center justify-center overflow-hidden rounded-lg bg-slate-50'>
      {item.type === 'folder' ? <Folder className='h-12 w-12 text-amber-400' fill='currentColor' aria-hidden='true' />
        : item.kind === 'pdf' ? <span className='flex flex-col items-center text-rose-600'><FileText className='h-10 w-10' aria-hidden='true' /><span className='text-[10px] font-bold'>PDF</span></span>
          : src ? <img src={src} alt='' draggable={false} className='h-full w-full object-contain' />
            : <span className='px-1 text-center text-[11px] text-slate-500'>{failed ? 'No preview' : 'Loading…'}</span>}
    </span>
  );
}

// My uploads: the teacher's own pictures and PDFs, in folders, laid out like File Explorer
// or Finder. Click to select (Ctrl/⌘ or Shift for more), double-click to open, drag onto a
// folder to move, right-click or ⋯ for the menu, Delete to remove, F2 to rename. Files dropped
// from the computer upload into the folder they land on.
export default function MyUploads({ onAdd, onGive, onOpenPdf, api = myUploads }) {
  const [state, setState] = useState({ status: 'loading', items: [], used: 0, message: '' });
  const [folderId, setFolderIdState] = useState(() => loadUploadsFolder());
  const [selection, setSelection] = useState(() => new Set());
  const anchor = useRef(null);
  const [renaming, setRenaming] = useState(null);
  const [menu, setMenu] = useState(null); // { x, y, ids } or { x, y, empty: true }
  const [moving, setMoving] = useState(null); // ids
  const [confirming, setConfirming] = useState(null); // ids
  const [note, setNote] = useState(null);
  const [sending, setSending] = useState([]); // names uploading now
  const [dropTarget, setDropTarget] = useState(null); // folder id, 'here', or null
  const [busyIds, setBusyIds] = useState(() => new Set());
  const fileInput = useRef(null);
  const grid = useRef(null);
  const headingId = useId();

  const load = useCallback(async () => {
    try {
      const data = await api.list();
      setState({ status: 'ready', items: data.items || [], used: data.used || 0, message: '' });
    } catch (error) {
      setState((now) => ({ ...now, status: error.status === 401 ? 'signed-out' : 'error', message: error.message }));
    }
  }, [api]);
  useEffect(() => { void load(); }, [load]);

  const { items } = state;
  const folder = folderId && items.some((item) => item.id === folderId && item.type === 'folder') ? folderId : null;
  const shown = useMemo(() => childrenOf(items, folder), [items, folder]);
  const ids = shown.map((item) => item.id);
  const path = useMemo(() => folderPath(items, folder), [items, folder]);
  const byId = useMemo(() => new Map(items.map((item) => [item.id, item])), [items]);
  const setFolder = (id) => {
    setFolderIdState(id);
    saveUploadsFolder(id);
    setSelection(new Set());
    setRenaming(null);
    anchor.current = null;
  };
  const selectedIds = [...selection].filter((id) => byId.has(id));
  const report = (text) => setNote(text);

  const upload = async (files, parentId = folder) => {
    const list = [...files].filter((file) => isPdfFile(file) || isImageFile(file));
    if (!list.length) { report('Only pictures and PDFs can go in My uploads.'); return; }
    setSending((now) => [...now, ...list.map((file) => file.name)]);
    let done = 0;
    let lastError = null;
    for (const file of list) {
      try { await api.addFile(file, parentId); done += 1; } catch (error) { lastError = error.message; }
      setSending((now) => { const next = [...now]; next.splice(next.indexOf(file.name), 1); return next; });
    }
    await load();
    const where = parentId ? byId.get(parentId)?.name || 'the folder' : 'My uploads';
    report(lastError ? `${done} of ${list.length} added. ${lastError}` : `${done} file${done === 1 ? '' : 's'} added to ${where}.`);
  };

  const newFolder = async () => {
    try {
      const { item } = await api.addFolder('New folder', folder);
      await load();
      setSelection(new Set([item.id]));
      setRenaming(item.id); // like Finder: a new folder starts with its name ready to type
    } catch (error) { report(error.message); }
  };
  const rename = async (id, name) => {
    setRenaming(null);
    const item = byId.get(id);
    if (!item || !name.trim() || name.trim() === item.name) return;
    try { await api.rename(id, name); await load(); } catch (error) { report(error.message); }
  };
  const move = async (moveIds, parentId) => {
    setMoving(null);
    if (!canMoveInto(items, moveIds, parentId)) return;
    try {
      const { moved } = await api.move(moveIds, parentId);
      await load();
      report(`${moved.length} moved to ${parentId ? byId.get(parentId)?.name : 'My uploads'}.`);
    } catch (error) { report(error.message); }
  };
  const remove = async (removeIds) => {
    setConfirming(null);
    try {
      const { removed } = await api.remove(removeIds);
      await load();
      setSelection(new Set());
      report(`${removed.length} deleted.`);
    } catch (error) { report(error.message); }
  };
  const askDelete = (removeIds) => { if (removeIds.length) setConfirming(removeIds); };

  // Open: a folder goes in; a picture goes on the board; a PDF opens as a worksheet.
  const open = async (item) => {
    if (!item) return;
    if (item.type === 'folder') { setFolder(item.id); return; }
    if (busyIds.has(item.id)) return;
    if (item.kind === 'pdf' ? !onOpenPdf : !onAdd) return;
    setBusyIds((now) => new Set(now).add(item.id));
    try {
      const result = item.kind === 'pdf' ? await onOpenPdf(await fileAsFile(item)) : await onAdd(item);
      report(result?.error || (item.kind === 'pdf' ? `${item.name} is opening.` : `${item.name} added to the board.`));
    } catch (error) { report(error.message || 'That file couldn’t be opened.'); }
    finally { setBusyIds((now) => { const next = new Set(now); next.delete(item.id); return next; }); }
  };
  const give = async (item) => {
    if (!onGive || item?.kind !== 'image') return;
    try { const result = await onGive(item); report(result?.error || `${item.name} given. Your student can open it from Pictures.`); }
    catch (error) { report(error.message); }
  };

  const click = (event, item) => {
    event.stopPropagation();
    setMenu(null);
    setSelection((now) => nextSelection(now, ids, item.id, { toggle: mod(event), range: event.shiftKey, anchor: anchor.current }));
    if (!event.shiftKey) anchor.current = item.id;
  };
  const openMenu = (event, item) => {
    event.preventDefault();
    event.stopPropagation();
    const rect = event.currentTarget.getBoundingClientRect();
    const x = event.type === 'contextmenu' ? event.clientX : rect.right - 8;
    const y = event.type === 'contextmenu' ? event.clientY : rect.bottom;
    if (!item) { setMenu({ x, y, empty: true }); return; }
    const chosen = selection.has(item.id) ? selectedIds : [item.id];
    if (!selection.has(item.id)) { setSelection(new Set([item.id])); anchor.current = item.id; }
    setMenu({ x, y, ids: chosen });
  };
  useEffect(() => {
    if (!menu) return undefined;
    const close = (event) => { if (event.type === 'keydown' && event.key !== 'Escape') return; setMenu(null); };
    window.addEventListener('pointerdown', close);
    window.addEventListener('keydown', close);
    window.addEventListener('blur', close);
    return () => { window.removeEventListener('pointerdown', close); window.removeEventListener('keydown', close); window.removeEventListener('blur', close); };
  }, [menu]);

  const keyDown = (event) => {
    if (renaming || event.target.tagName === 'INPUT') return;
    const focused = event.target.closest?.('[data-upload-item]')?.dataset.uploadItem;
    if ((event.key === 'Delete' || (event.key === 'Backspace' && event.metaKey)) && selectedIds.length) { event.preventDefault(); askDelete(selectedIds); }
    else if (event.key === 'F2' && selectedIds.length === 1) { event.preventDefault(); setRenaming(selectedIds[0]); }
    else if (event.key === 'Enter' && focused) { event.preventDefault(); void open(byId.get(focused)); }
    else if (mod(event) && event.key.toLowerCase() === 'a') { event.preventDefault(); setSelection(new Set(ids)); }
    else if (event.key === 'Escape') setSelection(new Set());
    else if ((event.altKey || event.metaKey) && event.key === 'ArrowUp' && folder) { event.preventDefault(); setFolder(byId.get(folder)?.parentId || null); }
    else if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key) && focused) {
      event.preventDefault();
      const tiles = [...grid.current.querySelectorAll('[data-upload-item]')];
      const index = tiles.findIndex((tile) => tile.dataset.uploadItem === focused);
      const perRow = Math.max(1, Math.round(grid.current.clientWidth / (tiles[0]?.offsetWidth || 1)));
      const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -perRow, ArrowDown: perRow }[event.key];
      const target = tiles[Math.min(tiles.length - 1, Math.max(0, index + step))];
      target?.focus();
      if (target) {
        const id = target.dataset.uploadItem;
        setSelection((now) => (event.shiftKey ? new Set([...now, id]) : new Set([id])));
        if (!event.shiftKey) anchor.current = id;
      }
    }
  };

  // Dragging: tiles onto folders (move), files from the computer anywhere (upload).
  const dragStart = (event, item) => {
    const chosen = selection.has(item.id) ? selectedIds : [item.id];
    if (!selection.has(item.id)) setSelection(new Set([item.id]));
    event.dataTransfer.setData(UPLOAD_DRAG, JSON.stringify(chosen));
    event.dataTransfer.effectAllowed = 'move';
  };
  const targetProps = (targetId) => ({
    onDragOver: (event) => {
      if (!hasFiles(event) && !hasItems(event)) return;
      event.preventDefault();
      event.stopPropagation();
      event.dataTransfer.dropEffect = hasItems(event) ? 'move' : 'copy';
      setDropTarget(targetId ?? 'top');
    },
    onDragLeave: (event) => { if (!event.currentTarget.contains(event.relatedTarget)) setDropTarget(null); },
    onDrop: (event) => {
      if (!hasFiles(event) && !hasItems(event)) return;
      event.preventDefault();
      event.stopPropagation();
      setDropTarget(null);
      const dragged = event.dataTransfer.getData(UPLOAD_DRAG);
      if (dragged) { try { void move(JSON.parse(dragged), targetId ?? null); } catch { /* not ours */ } return; }
      if (event.dataTransfer.files?.length) void upload(event.dataTransfer.files, targetId ?? null);
    },
  });
  const panelDrop = {
    onDragEnter: (event) => { if (hasFiles(event)) event.stopPropagation(); },
    onDragOver: (event) => { if (!hasFiles(event)) return; event.preventDefault(); event.stopPropagation(); setDropTarget('here'); },
    onDragLeave: (event) => { if (!event.currentTarget.contains(event.relatedTarget)) setDropTarget(null); },
    onDrop: (event) => {
      if (!hasFiles(event) || hasItems(event)) return;
      event.preventDefault();
      event.stopPropagation();
      setDropTarget(null);
      void upload(event.dataTransfer.files, folder);
    },
  };

  const menuItems = (() => {
    if (!menu) return [];
    if (menu.empty) return [
      { label: 'New folder', icon: FolderPlus, run: newFolder },
      { label: 'Upload files…', icon: Upload, run: () => fileInput.current?.click() },
    ];
    const chosen = menu.ids.map((id) => byId.get(id)).filter(Boolean);
    const one = chosen.length === 1 ? chosen[0] : null;
    return [
      one?.type === 'folder' && { label: 'Open', icon: Folder, run: () => open(one) },
      one?.kind === 'image' && onAdd && { label: 'Add to board', icon: Plus, run: () => open(one) },
      one?.kind === 'pdf' && onOpenPdf && { label: 'Open worksheet', icon: FileText, run: () => open(one) },
      one?.kind === 'image' && onGive && { label: 'Give to student', icon: ArrowBigRight, run: () => give(one) },
      one && { label: 'Rename', icon: Pencil, hint: 'F2', run: () => setRenaming(one.id) },
      { label: chosen.length > 1 ? `Move ${chosen.length} to…` : 'Move to…', icon: FolderInput, run: () => setMoving(menu.ids) },
      { label: chosen.length > 1 ? `Delete ${chosen.length}` : 'Delete', icon: Trash2, hint: 'Del', danger: true, run: () => askDelete(menu.ids) },
    ].filter(Boolean);
  })();

  if (state.status === 'signed-out') return <p data-my-uploads='signed-out' className='rounded-xl bg-slate-50 px-3 py-3 text-sm text-slate-700'>Sign in to keep your own pictures and worksheets here. They stay with your account from lesson to lesson.</p>;

  return (
    <section data-my-uploads aria-labelledby={headingId} className={`relative flex min-w-0 flex-col gap-2 rounded-xl ${dropTarget === 'here' ? 'ring-2 ring-violet-400 ring-offset-2' : ''}`} {...panelDrop}
      onContextMenu={(event) => { if (event.target === event.currentTarget || event.target === grid.current) openMenu(event, null); }}>
      <h3 id={headingId} className='sr-only'>My uploads</h3>
      {/* The path, like the address bar: each part opens that folder and takes dropped files. */}
      <nav aria-label='Folder path' className='flex min-w-0 items-center gap-0.5 text-sm'>
        {folder && <button type='button' aria-label='Up one folder' title='Up one folder (Alt+↑)' onClick={() => setFolder(byId.get(folder)?.parentId || null)}
          className='mr-1 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-violet-500'><ArrowUp className='h-4 w-4' aria-hidden='true' /></button>}
        <ol className='flex min-w-0 flex-wrap items-center gap-0.5'>
          {[{ id: null, name: 'My uploads' }, ...path].map((part, index, all) => <li key={part.id || 'top'} className='flex min-w-0 items-center gap-0.5'>
            {index > 0 && <ChevronRight className='h-3.5 w-3.5 shrink-0 text-slate-400' aria-hidden='true' />}
            <button type='button' onClick={() => setFolder(part.id)} aria-current={index === all.length - 1 ? 'location' : undefined} {...targetProps(part.id)}
              className={`min-h-9 max-w-[10rem] truncate rounded-lg px-1.5 font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-violet-500 ${dropTarget === (part.id ?? 'top') ? 'bg-violet-100 text-violet-900' : index === all.length - 1 ? 'text-slate-900' : 'text-violet-700 hover:bg-violet-50'}`}>{part.name}</button>
          </li>)}
        </ol>
      </nav>
      <div className='flex min-w-0 flex-wrap items-center gap-1.5'>
        <button type='button' data-uploads-upload onClick={() => fileInput.current?.click()} className={`${button} bg-violet-600 text-white hover:bg-violet-700`}><Upload className='h-4 w-4' aria-hidden='true' />Upload</button>
        <button type='button' data-uploads-new-folder onClick={newFolder} disabled={state.status !== 'ready'} className={`${button} border border-slate-300 bg-white text-slate-700 hover:bg-slate-50`}><FolderPlus className='h-4 w-4' aria-hidden='true' />New folder</button>
        {selectedIds.length > 0 && <span className='ml-auto flex items-center gap-1'>
          <span className='text-xs text-slate-600'>{selectedIds.length} selected</span>
          <button type='button' aria-label={`Move ${selectedIds.length} selected`} title='Move to…' onClick={() => setMoving(selectedIds)} className={`${button} w-10 px-0 text-slate-700 hover:bg-slate-100`}><FolderInput className='h-4 w-4' aria-hidden='true' /></button>
          <button type='button' aria-label={`Delete ${selectedIds.length} selected`} title='Delete (Del)' onClick={() => askDelete(selectedIds)} className={`${button} w-10 px-0 text-rose-700 hover:bg-rose-50`}><Trash2 className='h-4 w-4' aria-hidden='true' /></button>
        </span>}
      </div>
      <input ref={fileInput} type='file' multiple accept='image/*,application/pdf,.pdf' aria-label='Choose pictures or PDFs to upload' className='hidden'
        onChange={(event) => { const files = [...(event.target.files || [])]; event.target.value = ''; if (files.length) void upload(files); }} />
      {state.status === 'loading' && <p role='status' className='text-sm text-slate-600'>Loading your uploads…</p>}
      {state.status === 'error' && <div role='alert' className='rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900'>{state.message} <button type='button' onClick={load} className='ml-1 font-bold underline'>Try again</button></div>}
      {sending.length > 0 && <p role='status' className='text-xs font-semibold text-violet-800'>Uploading {sending.length === 1 ? sending[0] : `${sending.length} files`}…</p>}
      {note && <p role='status' className='flex items-start gap-1 text-xs font-semibold text-slate-700'><span className='min-w-0 flex-1'>{note}</span><button type='button' aria-label='Dismiss' onClick={() => setNote(null)} className='shrink-0 text-slate-400 hover:text-slate-700'><X className='h-3.5 w-3.5' aria-hidden='true' /></button></p>}
      {state.status === 'ready' && <ul ref={grid} role='listbox' aria-multiselectable='true' aria-label={path.length ? path[path.length - 1].name : 'My uploads'} onKeyDown={keyDown}
        onClick={(event) => { if (event.target === event.currentTarget) setSelection(new Set()); }}
        className='grid min-h-24 grid-cols-[repeat(auto-fill,minmax(6.5rem,1fr))] gap-2'>
        {shown.map((item) => {
          const selected = selection.has(item.id);
          return <li key={item.id} role='option' aria-selected={selected} data-upload-item={item.id} data-upload-type={item.type} tabIndex={selected || (!selectedIds.length && item === shown[0]) ? 0 : -1}
            draggable={renaming !== item.id} onDragStart={(event) => dragStart(event, item)}
            onClick={(event) => click(event, item)} onDoubleClick={() => open(item)} onContextMenu={(event) => openMenu(event, item)}
            {...(item.type === 'folder' ? targetProps(item.id) : {})}
            className={`group relative flex min-w-0 cursor-default select-none flex-col gap-1 rounded-xl border-2 bg-white p-1.5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-violet-500 ${dropTarget === item.id ? 'border-violet-500 bg-violet-50' : selected ? 'border-violet-400 bg-violet-50/60' : 'border-slate-200 hover:border-slate-300'}`}>
            <Thumb item={item} />
            {renaming === item.id
              ? <input autoFocus defaultValue={item.name} aria-label={`New name for ${item.name}`} maxLength={120}
                onFocus={(event) => { const dot = item.type === 'file' ? item.name.lastIndexOf('.') : -1; event.target.setSelectionRange(0, dot > 0 ? dot : item.name.length); }}
                onClick={(event) => event.stopPropagation()} onDoubleClick={(event) => event.stopPropagation()}
                onKeyDown={(event) => { event.stopPropagation(); if (event.key === 'Enter') void rename(item.id, event.currentTarget.value); if (event.key === 'Escape') setRenaming(null); }}
                onBlur={(event) => void rename(item.id, event.currentTarget.value)}
                className='min-h-8 w-full rounded-md border border-violet-400 px-1 text-xs' />
              : <span className='line-clamp-2 break-words px-0.5 text-center text-xs font-semibold leading-tight text-slate-800' title={item.name}>{item.name}</span>}
            <span className='text-center text-[10px] text-slate-500'>{item.type === 'folder' ? `${countInside(items, item.id)} item${countInside(items, item.id) === 1 ? '' : 's'}` : formatSize(item.size)}</span>
            {item.type === 'file' && (item.kind === 'pdf' ? onOpenPdf : onAdd) && <button type='button' data-upload-add disabled={busyIds.has(item.id)} onClick={(event) => { event.stopPropagation(); void open(item); }} onDoubleClick={(event) => event.stopPropagation()}
              aria-label={item.kind === 'pdf' ? `Open ${item.name}` : `Add ${item.name} to the board`}
              className='flex min-h-9 items-center justify-center gap-1 rounded-lg bg-violet-600 px-1 text-[11px] font-bold text-white hover:bg-violet-700 disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-violet-300'>
              {item.kind === 'pdf' ? <FileText className='h-3 w-3' aria-hidden='true' /> : <Plus className='h-3 w-3' aria-hidden='true' />}{busyIds.has(item.id) ? 'Adding…' : item.kind === 'pdf' ? 'Open' : 'Add'}</button>}
            <button type='button' data-upload-menu aria-label={`More for ${item.name}`} aria-haspopup='menu' onClick={(event) => openMenu(event, item)} onDoubleClick={(event) => event.stopPropagation()}
              className='absolute right-1 top-1 inline-flex h-8 w-8 items-center justify-center rounded-lg bg-white/90 text-slate-600 shadow-sm ring-1 ring-slate-200 hover:bg-slate-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-violet-500'><MoreHorizontal className='h-4 w-4' aria-hidden='true' /></button>
          </li>;
        })}
      </ul>}
      {state.status === 'ready' && !shown.length && <p className='pointer-events-none -mt-24 flex min-h-24 items-center justify-center rounded-xl border-2 border-dashed border-slate-200 px-3 text-center text-sm text-slate-500'>
        {folder ? 'This folder is empty. Drop pictures or PDFs here, or use Upload.' : 'Drop pictures or PDFs here, or use Upload. Make folders to sort them your way.'}</p>}
      {state.status === 'ready' && <p className='text-[11px] text-slate-500'>Right-click or ⋯ for more · drag onto a folder to move · {formatSize(state.used)} used{items.some((item) => item.name === FROM_LESSONS && !item.parentId) ? '' : ' · pictures you upload in a lesson are kept here too'}</p>}

      {menu && <ul role='menu' aria-label='File actions' onPointerDown={(event) => event.stopPropagation()}
        style={{ position: 'fixed', left: Math.min(menu.x, window.innerWidth - 200), top: Math.min(menu.y, window.innerHeight - menuItems.length * 40 - 16) }}
        className='z-50 w-48 rounded-xl border border-slate-200 bg-white p-1 shadow-lg'>
        {menuItems.map((entry) => <li key={entry.label} role='none'><button type='button' role='menuitem' autoFocus={entry === menuItems[0]} onClick={() => { setMenu(null); void entry.run(); }}
          className={`flex min-h-9 w-full items-center gap-2 rounded-lg px-2 text-left text-sm hover:bg-slate-100 focus-visible:bg-slate-100 focus-visible:outline-none ${entry.danger ? 'text-rose-700' : 'text-slate-800'}`}>
          <entry.icon className='h-4 w-4 shrink-0' aria-hidden='true' /><span className='flex-1'>{entry.label}</span>{entry.hint && <span className='text-[11px] text-slate-400'>{entry.hint}</span>}</button></li>)}
      </ul>}

      {moving && <MoveDialog items={items} ids={moving} onMove={(target) => move(moving, target)} onClose={() => setMoving(null)} />}
      {confirming && <div role='alertdialog' aria-modal='true' aria-label='Delete' className='fixed inset-0 z-50 flex items-center justify-center bg-slate-900/30 p-4' onPointerDown={() => setConfirming(null)}>
        <div className='w-full max-w-sm rounded-2xl bg-white p-4 shadow-xl' onPointerDown={(event) => event.stopPropagation()}>
          {(() => {
            const chosen = confirming.map((id) => byId.get(id)).filter(Boolean);
            const inside = chosen.filter((item) => item.type === 'folder').reduce((sum, item) => sum + countInside(items, item.id), 0);
            return <p className='text-sm text-slate-800'>Delete {chosen.length === 1 ? `“${chosen[0].name}”` : `${chosen.length} items`}{inside ? ` and everything inside (${inside})` : ''}? This can’t be undone.</p>;
          })()}
          <div className='mt-4 flex justify-end gap-2'>
            <button type='button' autoFocus onClick={() => setConfirming(null)} className={`${button} border border-slate-300 bg-white text-slate-700`}>Cancel</button>
            <button type='button' data-confirm-delete onClick={() => remove(confirming)} className={`${button} bg-rose-600 text-white hover:bg-rose-700`}>Delete</button>
          </div>
        </div>
      </div>}
    </section>
  );
}

function MoveDialog({ items, ids, onMove, onClose }) {
  const folders = items.filter((item) => item.type === 'folder');
  const rows = [];
  const walk = (parentId, depth) => { for (const item of childrenOf(folders, parentId)) { rows.push({ item, depth }); walk(item.id, depth + 1); } };
  walk(null, 1);
  return <div role='dialog' aria-modal='true' aria-label='Move to' className='fixed inset-0 z-50 flex items-center justify-center bg-slate-900/30 p-4' onPointerDown={onClose}>
    <div className='flex max-h-[70vh] w-full max-w-sm flex-col rounded-2xl bg-white p-4 shadow-xl' onPointerDown={(event) => event.stopPropagation()} onKeyDown={(event) => { if (event.key === 'Escape') onClose(); }}>
      <h3 className='mb-2 text-sm font-bold text-slate-900'>Move {ids.length === 1 ? `“${items.find((item) => item.id === ids[0])?.name}”` : `${ids.length} items`} to…</h3>
      <ul className='min-h-0 flex-1 overflow-y-auto'>
        {[{ item: { id: null, name: 'My uploads' }, depth: 0 }, ...rows].map(({ item, depth }) => {
          const allowed = canMoveInto(items, ids, item.id);
          return <li key={item.id || 'top'}><button type='button' disabled={!allowed} onClick={() => onMove(item.id)} style={{ paddingLeft: `${0.5 + depth}rem` }}
            className='flex min-h-9 w-full items-center gap-2 rounded-lg pr-2 text-left text-sm text-slate-800 hover:bg-violet-50 disabled:text-slate-400 disabled:hover:bg-transparent focus-visible:outline focus-visible:outline-2 focus-visible:outline-violet-500'>
            <Folder className='h-4 w-4 shrink-0 text-amber-400' fill='currentColor' aria-hidden='true' />{item.name}</button></li>;
        })}
      </ul>
      <div className='mt-3 flex justify-end'><button type='button' autoFocus onClick={onClose} className={`${button} border border-slate-300 bg-white text-slate-700`}>Cancel</button></div>
    </div>
  </div>;
}
