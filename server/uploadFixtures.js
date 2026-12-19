// In-memory My uploads for tests and local browser checks. Production uses connectUploads.
import { createUploads } from './uploads.js';

const clone = (value) => (value === undefined ? undefined : structuredClone(value));
const matches = (doc, query) => Object.entries(query).every(([key, expected]) => (expected && typeof expected === 'object' && Array.isArray(expected.$in) ? expected.$in.includes(doc[key]) : doc[key] === expected));

export function memoryUploadCollection() {
  const records = new Map();
  return {
    records,
    async createIndex() {},
    async findOne(query) { return clone([...records.values()].find((doc) => matches(doc, query)) || null); },
    find(query) {
      let limit = Infinity;
      const cursor = { limit(value) { limit = value; return cursor; }, async toArray() { return [...records.values()].filter((doc) => matches(doc, query)).slice(0, limit).map(clone); } };
      return cursor;
    },
    async insertOne(doc) { if (records.has(doc._id)) throw Object.assign(new Error('Duplicate id'), { code: 11000 }); records.set(doc._id, clone(doc)); return { insertedId: doc._id }; },
    async updateOne(query, update) { const doc = [...records.values()].find((item) => matches(item, query)); if (doc) Object.assign(doc, clone(update.$set || {})); return { matchedCount: doc ? 1 : 0 }; },
    async deleteMany(query) { const docs = [...records.values()].filter((doc) => matches(doc, query)); docs.forEach((doc) => records.delete(doc._id)); return { deletedCount: docs.length }; },
  };
}

export function memoryBlobContainer() {
  const blobs = new Map();
  const client = (name) => ({
    async uploadData(bytes, options = {}) { blobs.set(name, { bytes: Buffer.from(bytes), type: options.blobHTTPHeaders?.blobContentType }); },
    async downloadToBuffer() { const blob = blobs.get(name); if (!blob) throw Object.assign(new Error('BlobNotFound'), { statusCode: 404 }); return Buffer.from(blob.bytes); },
    async deleteIfExists() { return { succeeded: blobs.delete(name) }; },
  });
  return {
    blobs,
    getBlockBlobClient: client,
    getBlobClient: client,
    listBlobsFlat({ prefix = '' } = {}) { return (async function* () { for (const name of [...blobs.keys()]) if (name.startsWith(prefix)) yield { name }; })(); },
  };
}

export function memoryUploads(options = {}) {
  const collection = memoryUploadCollection();
  const container = memoryBlobContainer();
  let n = 0;
  const uploads = createUploads({ collection, container, newId: () => `u${(++n).toString(36).padStart(6, '0')}`, ...options });
  return { uploads, collection, container };
}
