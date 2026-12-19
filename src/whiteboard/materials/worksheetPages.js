// A PDF arrives as one worksheet picture per page, titled "name (Page N)". These group the
// pages of one PDF back together, in page order, for page turns.
export function pageOf(title) {
  const match = /^(.*) \(Page (\d+)\)$/.exec(title || '');
  return match ? { doc: match[1], n: Number(match[2]) } : { doc: title || '', n: 0 };
}

// The lesson's pictures as the tutor thinks of them: each worksheet once, with its pages in
// order, and every other picture on its own. Order follows each document's first page.
export function worksheetDocuments(pictures) {
  const docs = new Map();
  for (const p of pictures) {
    if (p.material !== 'worksheet') { docs.set(`p:${p.id}`, { key: p.id, name: p.title || '', pages: [p] }); continue; }
    const { doc } = pageOf(p.title);
    const key = `${p.library ? 's' : 'u'}:${doc}`;
    if (!docs.has(key)) docs.set(key, { key, name: doc || 'Worksheet', pages: [] });
    docs.get(key).pages.push(p);
  }
  return [...docs.values()].map(d => ({ ...d, pages: [...d.pages].sort((a, b) => pageOf(a.title).n - pageOf(b.title).n) }));
}

export function documentPages(pictures, id) {
  const here = pictures.find(p => p.id === id);
  if (!here || here.material !== 'worksheet') return [];
  const { doc } = pageOf(here.title);
  // A starter worksheet's pages (library cards) and an upload's pages never mix, even with one name.
  return pictures.filter(p => p.material === 'worksheet' && Boolean(p.library) === Boolean(here.library) && pageOf(p.title).doc === doc)
    .sort((a, b) => pageOf(a.title).n - pageOf(b.title).n);
}
