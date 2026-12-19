// My uploads in the browser: talking to /api/uploads, and the small rules the file view uses.
import { MAX_UPLOAD_PDF_BYTES, childrenOf, folderPath, descendantIds } from '../../../shared/uploads.js';
import { shrinkPicture } from './pictures.js';

export { childrenOf, folderPath, descendantIds };
export const UPLOAD_DRAG = 'application/x-mpt-upload'; // files being dragged inside My uploads
const FOLDER_KEY = 'mpt.teacher.uploadsFolder';

async function request(path, { method = 'GET', body, headers = {}, fetcher = globalThis.fetch } = {}) {
  let response;
  try {
    response = await fetcher(`/api/uploads${path}`, {
      method, credentials: 'same-origin', cache: 'no-store',
      body: body === undefined || body instanceof Blob ? body : JSON.stringify(body),
      headers: { ...(body !== undefined && !(body instanceof Blob) ? { 'Content-Type': 'application/json' } : {}), ...headers },
    });
  } catch {
    throw Object.assign(new Error('Can’t reach My uploads. Check your connection.'), { status: 0 });
  }
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw Object.assign(new Error(data.error || 'My uploads couldn’t be reached. Please try again.'), { status: response.status });
  return data;
}

export const isPdfFile = (file) => file?.type === 'application/pdf' || /\.pdf$/i.test(file?.name || '');
export const isImageFile = (file) => /^image\//.test(file?.type || '') || /\.(jpe?g|png|webp|gif|heic|bmp)$/i.test(file?.name || '');

export const uploadsApi = (fetcher) => ({
  list: () => request('', { fetcher }),
  addFolder: (name, parentId) => request('/folders', { method: 'POST', body: { name, parentId }, fetcher }),
  rename: (id, name) => request(`/items/${id}`, { method: 'PATCH', body: { name }, fetcher }),
  move: (ids, parentId) => request('/move', { method: 'POST', body: { ids, parentId }, fetcher }),
  remove: (ids) => request('/delete', { method: 'POST', body: { ids }, fetcher }),
  // A picture is shrunk first (the same as a lesson upload); a PDF goes as it is.
  async addFile(file, parentId) {
    const headers = { 'X-File-Name': encodeURIComponent(file.name || ''), ...(parentId ? { 'X-Folder-Id': parentId } : {}) };
    if (isPdfFile(file)) {
      if (file.size > MAX_UPLOAD_PDF_BYTES) throw Object.assign(new Error(`${file.name} is over 20 MB.`), { status: 413 });
      return request('/files', { method: 'POST', body: file, headers: { ...headers, 'Content-Type': 'application/pdf' }, fetcher });
    }
    if (!isImageFile(file)) throw Object.assign(new Error(`${file.name || 'That file'} isn’t a picture or a PDF.`), { status: 415 });
    let image;
    try { image = await shrinkPicture(file); } catch { throw Object.assign(new Error(`${file.name || 'That picture'} couldn’t be read.`), { status: 415 }); }
    return request('/files', { method: 'POST', body: image.blob, headers: { ...headers, 'Content-Type': image.blob.type, 'X-Image-Width': String(image.w), 'X-Image-Height': String(image.h) }, fetcher });
  },
  // A PDF opened in a lesson is kept in From lessons (once).
  saveLessonPdf: (file) => request('/from-lesson', { method: 'POST', body: file, headers: { 'Content-Type': 'application/pdf', 'X-File-Name': encodeURIComponent(file.name || '') }, fetcher }),
});
export const myUploads = uploadsApi();

// Thumbnails and opened files, by id. File ids never change, so a copy stays good.
const objectUrls = new Map();
export function fileUrl(id, fetcher = globalThis.fetch) {
  if (!objectUrls.has(id)) {
    const promise = fetcher(`/api/uploads/files/${id}`, { credentials: 'same-origin' }).then(async (response) => {
      if (!response.ok) throw new Error('missing');
      return URL.createObjectURL(await response.blob());
    });
    promise.catch(() => objectUrls.delete(id));
    objectUrls.set(id, promise);
  }
  return objectUrls.get(id);
}
export async function fileAsFile(item, fetcher = globalThis.fetch) {
  const response = await fetcher(`/api/uploads/files/${item.id}`, { credentials: 'same-origin' });
  if (!response.ok) throw new Error('That file couldn’t be opened.');
  const file = new File([await response.blob()], item.name, { type: item.mime });
  Object.defineProperty(file, 'myUploadId', { value: item.id });
  return file;
}

export function loadUploadsFolder(storage = globalThis.localStorage) {
  try { return storage?.getItem(FOLDER_KEY) || null; } catch { return null; }
}
export function saveUploadsFolder(id, storage = globalThis.localStorage) {
  try { if (id) storage?.setItem(FOLDER_KEY, id); else storage?.removeItem(FOLDER_KEY); } catch { /* private mode */ }
}

// Click selection the way File Explorer and Finder do it: a plain click picks one, Ctrl/⌘
// adds or removes one, Shift picks the run from the last one clicked.
export function nextSelection(selection, ids, id, { toggle = false, range = false, anchor = null } = {}) {
  if (range && anchor && ids.includes(anchor)) {
    const [a, b] = [ids.indexOf(anchor), ids.indexOf(id)].sort((x, y) => x - y);
    const run = ids.slice(a, b + 1);
    return toggle ? new Set([...selection, ...run]) : new Set(run);
  }
  if (toggle) {
    const next = new Set(selection);
    if (next.has(id)) next.delete(id); else next.add(id);
    return next;
  }
  return new Set([id]);
}

// Where a moved selection may go: never into one of the moved folders or inside them.
export function canMoveInto(items, ids, folderId) {
  if (!ids.length) return false;
  if (folderId && ids.some((id) => descendantIds(items, id).has(folderId))) return false;
  return ids.some((id) => (items.find((item) => item.id === id)?.parentId || null) !== (folderId || null));
}

export const formatSize = (bytes) => (bytes >= 1_000_000 ? `${(bytes / 1_000_000).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1000))} KB`);
export const countInside = (items, folderId) => items.filter((item) => item.parentId === folderId).length;
