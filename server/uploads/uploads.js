import { createHash, randomUUID } from 'node:crypto';
import { BlobServiceClient } from '@azure/storage-blob';
import { DefaultAzureCredential } from '@azure/identity';
import { mongoClient, withIndex } from '../db.js';
import { DATABASE, CONTAINER } from '../library.js';
import { MAX_PICTURE_BYTES, MAX_PICTURE_SIDE } from '../../shared/pieces.js';
import {
  FROM_LESSONS, MAX_UPLOAD_DEPTH, MAX_UPLOAD_FOLDERS, MAX_UPLOAD_ITEMS, MAX_UPLOAD_PDF_BYTES, MAX_UPLOAD_TOTAL_BYTES,
  cleanUploadName, descendantIds, folderPath, isUploadId, uniqueName,
} from '../../shared/uploads.js';

// My uploads: one small MongoDB record per file or folder (name, folder, size), and each
// file's bytes in private Blob Storage at uploads/<teacher>/<file>. Records and bytes are
// always keyed by the signed-in teacher, so nobody can list or open another teacher's files.
const UPLOADS = 'uploads';
const IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const fail = (status, message) => { throw Object.assign(new Error(message), { status }); };
const ms = (value) => (value instanceof Date ? value.getTime() : value);
export const uploadBlobPath = (owner, id) => {
  if (!isUploadId(owner) || !isUploadId(id)) throw new Error('Invalid upload identity.');
  return `uploads/${owner}/${id}`;
};

const view = (doc) => ({
  id: doc._id, type: doc.type, name: doc.name, parentId: doc.parentId || null,
  ...(doc.type === 'file' ? { kind: doc.kind, mime: doc.mime, size: doc.size, ...(doc.w ? { w: doc.w, h: doc.h } : {}) } : {}),
  createdAt: ms(doc.createdAt), updatedAt: ms(doc.updatedAt),
});

export function createUploads({ collection, container, ownerExists = async () => true, now = () => new Date(), newId = randomUUID }) {
  // One change at a time per teacher, so quotas, names and folder moves stay consistent.
  const queues = new Map();
  const serial = (owner, fn) => {
    if (!isUploadId(owner)) return Promise.reject(Object.assign(new Error('Sign in first.'), { status: 401 }));
    const pending = (queues.get(owner) || Promise.resolve()).catch(() => {}).then(fn);
    queues.set(owner, pending);
    return pending.finally(() => { if (queues.get(owner) === pending) queues.delete(owner); });
  };
  const active = async (owner) => { if (!(await ownerExists(owner))) fail(403, 'This account is unavailable or being deleted.'); };
  const all = async (owner) => (await collection.find({ ownerId: owner }).limit(MAX_UPLOAD_ITEMS + 50).toArray()).map(view);
  const blob = (owner, id) => container.getBlockBlobClient(uploadBlobPath(owner, id));
  const folderOf = (items, parentId) => {
    if (parentId == null) return null;
    const folder = items.find((item) => item.id === parentId && item.type === 'folder');
    if (!folder) fail(404, 'That folder is gone. Refresh and try again.');
    return folder.id;
  };
  const depthOf = (items, folderId) => folderPath(items, folderId).length; // 0 at the top
  const heightOf = (items, id) => { // folders below this one, counting itself
    const kids = items.filter((item) => item.parentId === id && item.type === 'folder');
    return 1 + (kids.length ? Math.max(...kids.map((kid) => heightOf(items, kid.id))) : 0);
  };

  const insertFile = async (owner, items, { bytes, mime, kind, name, parentId, w, h, sha256 }) => {
    if (items.length >= MAX_UPLOAD_ITEMS) fail(409, `My uploads holds up to ${MAX_UPLOAD_ITEMS} files and folders. Delete some first.`);
    const used = items.reduce((sum, item) => sum + (item.size || 0), 0);
    if (used + bytes.length > MAX_UPLOAD_TOTAL_BYTES) fail(409, 'My uploads is full (2 GB). Delete some files first.');
    const parent = folderOf(items, parentId);
    const id = newId();
    const at = now();
    const doc = { _id: id, ownerId: owner, type: 'file', name: uniqueName(items, parent, name), parentId: parent, kind, mime, size: bytes.length, sha256, ...(w ? { w, h } : {}), createdAt: at, updatedAt: at };
    await blob(owner, id).uploadData(bytes, { blobHTTPHeaders: { blobContentType: mime }, metadata: { sha256 } });
    try { await collection.insertOne(doc); }
    catch (error) { await blob(owner, id).deleteIfExists().catch(() => {}); throw error; }
    return view(doc);
  };

  // What may be stored: a prepared picture (the browser shrinks photos first) or a PDF.
  const checked = ({ bytes, mime, w, h }) => {
    if (!Buffer.isBuffer(bytes) || !bytes.length) fail(400, 'That file is empty.');
    if (mime === 'application/pdf') {
      if (bytes.length > MAX_UPLOAD_PDF_BYTES) fail(413, 'PDFs can be up to 20 MB.');
      return { kind: 'pdf', mime };
    }
    if (!IMAGE_TYPES.has(mime)) fail(415, 'Upload a picture (JPEG, PNG or WebP) or a PDF.');
    if (bytes.length > MAX_PICTURE_BYTES) fail(413, 'That picture is too large.');
    const side = (n) => Number.isInteger(n) && n >= 1 && n <= MAX_PICTURE_SIDE;
    if (!side(w) || !side(h)) fail(400, 'That picture’s size is missing.');
    return { kind: 'image', mime, w, h };
  };
  const hash = (bytes) => createHash('sha256').update(bytes).digest('hex');

  return {
    async list(owner) {
      await active(owner);
      const items = await all(owner);
      return { items, used: items.reduce((sum, item) => sum + (item.size || 0), 0) };
    },
    addFile(owner, input) {
      return serial(owner, async () => {
        await active(owner);
        const kind = checked(input);
        const items = await all(owner);
        const name = cleanUploadName(input.name, kind.kind === 'pdf' ? 'Worksheet.pdf' : 'Picture');
        return insertFile(owner, items, { ...kind, bytes: input.bytes, name, parentId: input.parentId ?? null, sha256: hash(input.bytes) });
      });
    },
    // A picture or PDF uploaded during a lesson: kept in the From lessons folder, once. The same
    // bytes again (a retry, a reconnect, the same photo twice) return the file already saved.
    saveFromLesson(owner, input) {
      return serial(owner, async () => {
        await active(owner);
        const kind = checked(input);
        const sha256 = hash(input.bytes);
        const same = await collection.findOne({ ownerId: owner, type: 'file', sha256 });
        if (same) return { ...view(same), existing: true };
        const items = await all(owner);
        let folder = items.find((item) => item.type === 'folder' && !item.parentId && item.name === FROM_LESSONS);
        if (!folder) {
          if (items.filter((item) => item.type === 'folder').length >= MAX_UPLOAD_FOLDERS) fail(409, 'Too many folders.');
          const at = now();
          const doc = { _id: newId(), ownerId: owner, type: 'folder', name: uniqueName(items, null, FROM_LESSONS), parentId: null, createdAt: at, updatedAt: at };
          await collection.insertOne(doc);
          folder = view(doc);
          items.push(folder);
        }
        const name = cleanUploadName(input.name, kind.kind === 'pdf' ? 'Worksheet.pdf' : `Picture ${new Date(ms(now())).toISOString().slice(0, 10)}`);
        return insertFile(owner, items, { ...kind, bytes: input.bytes, name, parentId: folder.id, sha256 });
      });
    },
    addFolder(owner, { name, parentId = null } = {}) {
      return serial(owner, async () => {
        await active(owner);
        const items = await all(owner);
        if (items.length >= MAX_UPLOAD_ITEMS) fail(409, `My uploads holds up to ${MAX_UPLOAD_ITEMS} files and folders.`);
        if (items.filter((item) => item.type === 'folder').length >= MAX_UPLOAD_FOLDERS) fail(409, `You can have up to ${MAX_UPLOAD_FOLDERS} folders.`);
        const parent = folderOf(items, parentId);
        if (depthOf(items, parent) >= MAX_UPLOAD_DEPTH) fail(409, 'Folders can only go so deep. Make this one higher up.');
        const at = now();
        const doc = { _id: newId(), ownerId: owner, type: 'folder', name: uniqueName(items, parent, cleanUploadName(name, 'New folder')), parentId: parent, createdAt: at, updatedAt: at };
        await collection.insertOne(doc);
        return view(doc);
      });
    },
    rename(owner, id, name) {
      return serial(owner, async () => {
        await active(owner);
        const items = await all(owner);
        const item = items.find((entry) => entry.id === id);
        if (!item) fail(404, 'That file is gone. Refresh and try again.');
        const clean = cleanUploadName(name);
        if (!clean) fail(400, 'Type a name.');
        if (uniqueName(items, item.parentId, clean, id) !== clean) fail(409, `There’s already something called “${clean}” here.`);
        await collection.updateOne({ _id: id, ownerId: owner }, { $set: { name: clean, updatedAt: now() } });
        return { ...item, name: clean };
      });
    },
    // Move files and folders into a folder (null is the top). A clashing name gets a number.
    move(owner, ids, parentId = null) {
      return serial(owner, async () => {
        await active(owner);
        if (!Array.isArray(ids) || !ids.length || ids.length > MAX_UPLOAD_ITEMS || !ids.every(isUploadId)) fail(400, 'Choose what to move.');
        const items = await all(owner);
        const target = folderOf(items, parentId);
        const moved = [];
        for (const id of new Set(ids)) {
          const item = items.find((entry) => entry.id === id);
          if (!item) continue;
          if (item.type === 'folder') {
            if (target && descendantIds(items, id).has(target)) fail(409, `“${item.name}” can’t go inside itself.`);
            if (depthOf(items, target) + heightOf(items, id) > MAX_UPLOAD_DEPTH) fail(409, 'That would put folders too deep.');
          }
          if ((item.parentId || null) === target) continue;
          const name = uniqueName(items, target, item.name, id);
          await collection.updateOne({ _id: id, ownerId: owner }, { $set: { parentId: target, name, updatedAt: now() } });
          item.parentId = target;
          item.name = name;
          moved.push(item);
        }
        return moved;
      });
    },
    // Delete files and folders; a folder goes with everything inside it.
    remove(owner, ids) {
      return serial(owner, async () => {
        if (!Array.isArray(ids) || !ids.length || ids.length > MAX_UPLOAD_ITEMS || !ids.every(isUploadId)) fail(400, 'Choose what to delete.');
        const items = await all(owner);
        const gone = new Set();
        for (const id of ids) if (items.some((item) => item.id === id)) for (const inner of descendantIds(items, id)) gone.add(inner);
        for (const item of items) if (gone.has(item.id) && item.type === 'file') await blob(owner, item.id).deleteIfExists({ deleteSnapshots: 'include' });
        if (gone.size) await collection.deleteMany({ ownerId: owner, _id: { $in: [...gone] } });
        return [...gone];
      });
    },
    async read(owner, id) {
      if (!isUploadId(owner) || !isUploadId(id)) return null;
      const doc = await collection.findOne({ _id: id, ownerId: owner, type: 'file' });
      if (!doc) return null;
      const bytes = await blob(owner, id).downloadToBuffer();
      return { ...view(doc), bytes };
    },
    // When the account is deleted: every file and record.
    async deleteOwner(owner) {
      if (!isUploadId(owner)) return;
      for await (const entry of container.listBlobsFlat({ prefix: `uploads/${owner}/` })) await container.getBlobClient(entry.name).deleteIfExists({ deleteSnapshots: 'include' });
      await collection.deleteMany({ ownerId: owner });
    },
  };
}

export function connectUploads({ uri = process.env.MONGODB_URI, account = process.env.AZURE_STORAGE_ACCOUNT, ownerExists } = {}) {
  if (!uri || !account) return null;
  const collection = withIndex(mongoClient(uri).db(DATABASE).collection(UPLOADS), { ownerId: 1 }, UPLOADS);
  const container = new BlobServiceClient(`https://${account}.blob.core.windows.net`, new DefaultAzureCredential()).getContainerClient(CONTAINER);
  return createUploads({ collection, container, ownerExists });
}
