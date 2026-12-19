import { useState } from 'react';
import { FileText } from 'lucide-react';
import { LibraryPhoto } from './LibraryCatalog.jsx';
import { pageOf } from './worksheetPages.js';

// The worksheets that come with My Private Teacher, grouped page by page into documents.
export function starterDocuments(library, query = '') {
  const terms = String(query).trim().toLowerCase().split(/\s+/).filter(Boolean);
  const docs = new Map();
  for (const card of library) {
    if (card.kind !== 'worksheet') continue;
    const { doc } = pageOf(card.title);
    if (!docs.has(doc)) docs.set(doc, { name: doc, skill: card.category || '', pages: [] });
    docs.get(doc).pages.push(card);
  }
  return [...docs.values()]
    .map((doc) => ({ ...doc, pages: doc.pages.sort((a, b) => pageOf(a.title).n - pageOf(b.title).n) }))
    .filter((doc) => terms.every((term) => `${doc.name} ${doc.skill}`.toLowerCase().includes(term)));
}

// Opening one copies its pages into the lesson (they don't count as uploads) and opens page 1,
// ready to read together, pick parts from or put on the board.
export default function StarterWorksheets({ library, loadLibraryImage, ready, query, onOpen, compact = false }) {
  const [opening, setOpening] = useState(null);
  const [error, setError] = useState(null);
  const docs = starterDocuments(library, query);
  if (!docs.length) return null;
  const open = async (doc) => {
    if (opening) return;
    setOpening(doc.name);
    setError(null);
    try { await onOpen(doc.pages); }
    catch (problem) { setError(problem?.message || 'That worksheet could not be opened. Please try again.'); }
    finally { setOpening(null); }
  };
  return (
    <section data-starter-worksheets aria-labelledby='starter-worksheets-heading' className='flex flex-col gap-2'>
      <h3 id='starter-worksheets-heading' className='mt-1 text-xs font-bold uppercase tracking-wide text-slate-500'>Starter worksheets · {docs.length}</h3>
      {error && <p role='status' className='text-xs font-semibold text-amber-700'>{error}</p>}
      <ul className={compact ? 'grid grid-cols-2 gap-2' : 'grid grid-cols-[repeat(auto-fill,minmax(10.5rem,1fr))] gap-3'}>
        {docs.map((doc) => (
          <li key={doc.name} className='flex min-w-0 flex-col overflow-hidden rounded-xl border-2 border-slate-200 bg-white hover:border-violet-400'>
            <LibraryPhoto card={doc.pages[0]} loadImage={loadLibraryImage} disabled={!ready || Boolean(opening)} onOpen={() => open(doc)} />
            <div className='flex flex-1 flex-col gap-0.5 border-t border-slate-100 px-2 py-1.5'>
              <span className='text-sm font-bold leading-snug text-slate-800'>{doc.name}</span>
              <span className='text-xs text-slate-500'>{doc.skill}{doc.skill ? ' · ' : ''}{doc.pages.length} {doc.pages.length === 1 ? 'page' : 'pages'}</span>
            </div>
            <button type='button' data-open-starter={doc.name} disabled={!ready || Boolean(opening)} onClick={() => open(doc)}
              aria-label={`Open ${doc.name}`}
              className='flex min-h-11 items-center justify-center gap-1.5 border-t border-violet-100 bg-violet-50 text-xs font-bold text-violet-800 hover:bg-violet-100 disabled:opacity-60 focus-visible:outline-violet-600 focus-visible:-outline-offset-2'>
              <FileText size={14} aria-hidden='true' />{opening === doc.name ? 'Opening…' : 'Open'}
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
