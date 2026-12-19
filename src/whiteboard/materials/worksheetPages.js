// A PDF arrives as one worksheet picture per page, titled "name (Page N)". These group the
// pages of one PDF back together, in page order, for page turns.
export function pageOf(title) {
  const match = /^(.*) \(Page (\d+)\)$/.exec(title || '');
  return match ? { doc: match[1], n: Number(match[2]) } : { doc: title || '', n: 0 };
}

export function documentPages(pictures, id) {
  const here = pictures.find(p => p.id === id);
  if (!here || here.material !== 'worksheet') return [];
  const { doc } = pageOf(here.title);
  // A starter worksheet's pages (library cards) and an upload's pages never mix, even with one name.
  return pictures.filter(p => p.material === 'worksheet' && Boolean(p.library) === Boolean(here.library) && pageOf(p.title).doc === doc)
    .sort((a, b) => pageOf(a.title).n - pageOf(b.title).n);
}
