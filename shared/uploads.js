// My uploads: each teacher's own pictures and PDF worksheets, kept in their account and sorted
// into folders they make. Shared by the browser and the server.
export const MAX_UPLOAD_ITEMS = 2000; // files and folders together, per teacher
export const MAX_UPLOAD_FOLDERS = 300;
export const MAX_UPLOAD_DEPTH = 6; // folders inside folders
export const MAX_UPLOAD_TOTAL_BYTES = 2 * 1024 * 1024 * 1024; // 2 GB per teacher
export const MAX_UPLOAD_PDF_BYTES = 20_000_000;
export const MAX_UPLOAD_NAME = 120;
export const FROM_LESSONS = 'From lessons'; // the folder pictures uploaded during a lesson land in

export const isUploadId = (value) => typeof value === 'string' && /^[A-Za-z0-9_-]{1,64}$/.test(value);

// A name a person typed: no control characters, no slashes, trimmed, not empty.
export function cleanUploadName(value, fallback = '') {
  const name = typeof value === 'string' ? value.normalize('NFC').replace(/[\u0000-\u001f\u007f<>/\\]/g, '').replace(/\s+/g, ' ').trim().slice(0, MAX_UPLOAD_NAME) : '';
  return name || fallback;
}

// Folders first, then files, each in the order a person expects ("Page 2" before "Page 10").
const collator = typeof Intl !== 'undefined' ? new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' }) : null;
export function sortUploads(items) {
  return [...items].sort((a, b) => (a.type === b.type ? 0 : a.type === 'folder' ? -1 : 1) || (collator ? collator.compare(a.name, b.name) : a.name.localeCompare(b.name)));
}

export const childrenOf = (items, parentId) => sortUploads(items.filter((item) => (item.parentId || null) === (parentId || null)));

// The folders from the top down to this one (for the path bar). Empty at the top.
export function folderPath(items, folderId) {
  const byId = new Map(items.map((item) => [item.id, item]));
  const path = [];
  let current = folderId ? byId.get(folderId) : null;
  while (current && current.type === 'folder' && path.length <= MAX_UPLOAD_DEPTH + 1) {
    path.unshift(current);
    current = current.parentId ? byId.get(current.parentId) : null;
  }
  return path;
}

// This item and everything inside it (a folder's whole contents).
export function descendantIds(items, id) {
  const out = new Set([id]);
  let grew = true;
  while (grew) {
    grew = false;
    for (const item of items) if (item.parentId && out.has(item.parentId) && !out.has(item.id)) { out.add(item.id); grew = true; }
  }
  return out;
}

// A name not already used in this folder: "cat.jpg", then "cat 2.jpg".
export function uniqueName(items, parentId, name, exceptId = null) {
  const taken = new Set(items.filter((item) => (item.parentId || null) === (parentId || null) && item.id !== exceptId).map((item) => item.name.toLowerCase()));
  if (!taken.has(name.toLowerCase())) return name;
  const dot = name.lastIndexOf('.');
  const [stem, ext] = dot > 0 ? [name.slice(0, dot), name.slice(dot)] : [name, ''];
  for (let n = 2; n < 10000; n++) {
    const next = `${stem.slice(0, MAX_UPLOAD_NAME - ext.length - String(n).length - 1)} ${n}${ext}`;
    if (!taken.has(next.toLowerCase())) return next;
  }
  return name;
}

export const isPdfBytes = (buf) => Boolean(buf && buf.length > 4 && buf[0] === 0x25 && buf[1] === 0x50 && buf[2] === 0x44 && buf[3] === 0x46); // %PDF
