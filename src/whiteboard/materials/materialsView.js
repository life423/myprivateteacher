// Library appears only in the tutor's teaching dock; Pictures and Worksheets only outside it.
// Helper is the tutor's private lesson helper, shown only when it is set up.
const MATERIAL_TABS = ['letters', 'library', 'pictures', 'worksheets', 'helper'];
export const emptyMaterialsView = () => cleanMaterialsView({});
export function cleanMaterialsView(input) {
  const value = input && typeof input === 'object' ? input : {};
  const result = { active: MATERIAL_TABS.includes(value.active) ? value.active : 'letters' };
  for (const tab of MATERIAL_TABS) result[tab] = {
    query: typeof value[tab]?.query === 'string' ? value[tab].query.slice(0, 200) : '',
    scrollTop: Number.isFinite(value[tab]?.scrollTop) ? Math.max(0, Math.min(1_000_000, value[tab].scrollTop)) : 0,
  };
  return result;
}
export function loadMaterialsView(scope) {
  try { return cleanMaterialsView(JSON.parse(sessionStorage.getItem(`mpt.materials.${scope}`) || 'null')); }
  catch { return emptyMaterialsView(); }
}
export function saveMaterialsView(scope, view) {
  try { sessionStorage.setItem(`mpt.materials.${scope}`, JSON.stringify(cleanMaterialsView(view))); }
  catch { /* The lesson still works when browser storage is unavailable. */ }
}
export const materialKind = (picture) => picture?.material === 'lesson-source' ? 'lesson-source' : picture?.material === 'worksheet' ? 'worksheet' : 'picture';
export function matchingMaterials(pictures, kind, query = '') {
  const terms = String(query).trim().toLowerCase().split(/\s+/).filter(Boolean);
  return pictures.filter((picture) => materialKind(picture) === kind && terms.every((term) => `${picture.title || ''} ${(picture.sounds || []).join(' ')}`.toLowerCase().includes(term)));
}
const QUICK_LETTERS = [...'abcdefghijklmnopqrstuvwxyz', 'sh', 'ch', 'th', 'wh', 'ck', 'ng', 'qu', 'ee', 'oa', 'ai', 'igh'];
export function matchingLetters(query = '') {
  const wanted = String(query).trim().toLowerCase();
  return QUICK_LETTERS.filter((letter) => !wanted || letter.includes(wanted));
}
