import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import http from 'node:http';
import WebSocket from 'ws';
import { createApp } from '../index.js';
import { attachRealtime } from '../realtime.js';
import { memoryUploads } from './uploadFixtures.js';
import { uploadBlobPath } from './uploads.js';
import { FROM_LESSONS, childrenOf, folderPath, uniqueName } from '../../shared/uploads.js';

const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jwsYAAAAASUVORK5CYII=', 'base64');
const PNG2 = Buffer.concat([PNG, Buffer.from([0])]);
const PDF = Buffer.from('%PDF-1.4\n%fake\n');
const image = (bytes = PNG, extra = {}) => ({ bytes, mime: 'image/png', w: 1, h: 1, ...extra });

describe('My uploads store', () => {
  it('keeps each teacher’s files apart, in Blob Storage under their own prefix', async () => {
    const { uploads, container } = memoryUploads();
    const a = await uploads.addFile('owner-a', image(PNG, { name: 'cat.png' }));
    await uploads.addFile('owner-b', image(PNG, { name: 'dog.png' }));
    expect(container.blobs.has(uploadBlobPath('owner-a', a.id))).toBe(true);
    expect((await uploads.list('owner-a')).items.map((item) => item.name)).toEqual(['cat.png']);
    expect(await uploads.read('owner-b', a.id)).toBeNull();
    expect((await uploads.read('owner-a', a.id)).bytes.equals(PNG)).toBe(true);
    expect(JSON.stringify(await uploads.list('owner-a'))).not.toMatch(/ownerId|sha256/);
  });

  it('makes folders, renames, moves and deletes like a file manager', async () => {
    const { uploads, container } = memoryUploads();
    const vowels = await uploads.addFolder('t', { name: 'Short vowels' });
    const a = await uploads.addFolder('t', { name: 'Short a', parentId: vowels.id });
    const cat = await uploads.addFile('t', image(PNG, { name: 'cat.png', parentId: a.id }));
    const again = await uploads.addFile('t', image(PNG2, { name: 'cat.png', parentId: a.id }));
    expect(again.name).toBe('cat 2.png'); // like Finder, a second copy gets a number
    await expect(uploads.rename('t', again.id, 'cat.png')).rejects.toMatchObject({ status: 409 });
    expect((await uploads.rename('t', again.id, 'hat.png')).name).toBe('hat.png');
    // Moving a folder inside itself is refused; moving a file up works.
    await expect(uploads.move('t', [vowels.id], a.id)).rejects.toMatchObject({ status: 409 });
    await uploads.move('t', [cat.id], null);
    let { items } = await uploads.list('t');
    expect(childrenOf(items, null).map((item) => item.name)).toEqual(['Short vowels', 'cat.png']);
    expect(folderPath(items, a.id).map((item) => item.name)).toEqual(['Short vowels', 'Short a']);
    // Deleting a folder takes everything inside it, bytes included.
    const removed = await uploads.remove('t', [vowels.id]);
    expect(removed).toHaveLength(3);
    ({ items } = await uploads.list('t'));
    expect(items.map((item) => item.name)).toEqual(['cat.png']);
    expect([...container.blobs.keys()]).toEqual([uploadBlobPath('t', cat.id)]);
  });

  it('refuses unsafe or oversized input', async () => {
    const { uploads } = memoryUploads();
    await expect(uploads.addFile('t', image(PNG, { mime: 'text/html' }))).rejects.toMatchObject({ status: 415 });
    await expect(uploads.addFile('t', image(PNG, { w: 0 }))).rejects.toMatchObject({ status: 400 });
    await expect(uploads.addFile('t', image(PNG, { parentId: 'missing' }))).rejects.toMatchObject({ status: 404 });
    await expect(uploads.addFile('../../x', image())).rejects.toMatchObject({ status: 401 });
    const pdf = await uploads.addFile('t', { bytes: PDF, mime: 'application/pdf', name: 'Packet/../x.pdf' });
    expect(pdf).toMatchObject({ kind: 'pdf', name: 'Packet..x.pdf' });
  });

  it('saves lesson uploads into From lessons once, however often they arrive', async () => {
    const { uploads } = memoryUploads();
    const first = await uploads.saveFromLesson('t', image(PNG, { name: 'photo.png' }));
    const second = await uploads.saveFromLesson('t', image(PNG, { name: 'photo again.png' }));
    expect(second).toMatchObject({ id: first.id, existing: true });
    const { items } = await uploads.list('t');
    expect(items.filter((item) => item.type === 'folder').map((item) => item.name)).toEqual([FROM_LESSONS]);
    expect(items.filter((item) => item.type === 'file')).toHaveLength(1);
  });

  it('removes everything when the account is deleted', async () => {
    const { uploads, container, collection } = memoryUploads();
    await uploads.addFile('t', image());
    await uploads.addFile('other', image());
    await uploads.deleteOwner('t');
    expect([...container.blobs.keys()].every((name) => name.startsWith('uploads/other/'))).toBe(true);
    expect([...collection.records.values()].every((doc) => doc.ownerId === 'other')).toBe(true);
  });

  it('numbers clashing names', () => {
    const items = [{ id: '1', name: 'a.png', parentId: null }, { id: '2', name: 'a 2.png', parentId: null }];
    expect(uniqueName(items, null, 'a.png')).toBe('a 3.png');
    expect(uniqueName(items, 'folder', 'a.png')).toBe('a.png');
  });
});

describe('My uploads over HTTP, and into a live lesson', () => {
  let server, origin, realtime, uploads, container;
  const accounts = { tutorFor: async (token) => (token === 'a' ? { id: 'owner-a' } : token === 'b' ? { id: 'owner-b' } : null) };
  beforeEach(async () => {
    ({ uploads, container } = memoryUploads());
    const pictures = {
      beginWrite: (code, key, scope) => realtime.pictures.beginWrite(code, key, scope),
      add: (upload) => realtime.pictures.add(upload),
      get: (code, id) => realtime.pictures.get(code, id),
      isTutor: (code, key) => realtime.pictures.isTutor(code, key),
    };
    server = http.createServer(createApp({ pictures, accounts, uploads }));
    realtime = attachRealtime(server, { allowedOrigins: new Set(['http://localhost']), joinAttemptsPerWindow: 1000, maxRoomsPerIp: 1000 });
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    origin = `http://127.0.0.1:${server.address().port}`;
  });
  afterEach(async () => { realtime.close(); server.closeAllConnections?.(); await new Promise((resolve) => server.close(resolve)); });
  const call = (path, { method = 'GET', body, raw, as = 'a', headers = {} } = {}) => fetch(`${origin}${path}`, {
    method, body: raw ?? (body === undefined ? undefined : JSON.stringify(body)),
    headers: { ...(as ? { cookie: `mpt_session=${as}` } : {}), ...(body === undefined ? {} : { 'content-type': 'application/json' }), ...headers },
  });
  const openRoom = () => new Promise((resolve, reject) => {
    const ws = new WebSocket(`${origin.replace('http', 'ws')}/ws`, { origin: 'http://localhost' });
    ws.on('open', () => ws.send(JSON.stringify({ t: 'create' })));
    ws.on('message', (data) => { const msg = JSON.parse(data); if (msg.t === 'room') resolve({ ws, code: msg.code, key: msg.key }); });
    ws.on('error', reject);
  });

  it('needs a signed-in teacher and this site for changes', async () => {
    expect((await call('/api/uploads', { as: null })).status).toBe(401);
    expect((await call('/api/uploads/folders', { method: 'POST', body: { name: 'x' }, headers: { origin: 'https://elsewhere.example' } })).status).toBe(403);
  });

  it('uploads, lists, opens, renames, moves and deletes', async () => {
    const folder = (await (await call('/api/uploads/folders', { method: 'POST', body: { name: 'Phonics' } })).json()).item;
    const res = await call('/api/uploads/files', { method: 'POST', raw: PNG, headers: { 'content-type': 'application/octet-stream', 'x-file-name': encodeURIComponent('cät.png'), 'x-folder-id': folder.id, 'x-image-width': '1', 'x-image-height': '1' } });
    expect(res.status).toBe(201);
    const { item } = await res.json();
    expect(item).toMatchObject({ name: 'cät.png', parentId: folder.id, kind: 'image', w: 1, h: 1 });
    expect((await call('/api/uploads/files', { method: 'POST', raw: Buffer.from('<html>'), headers: { 'content-type': 'text/html' } })).status).toBe(415);
    const opened = await call(`/api/uploads/files/${item.id}`);
    expect(opened.headers.get('content-type')).toBe('image/png');
    expect(Buffer.from(await opened.arrayBuffer()).equals(PNG)).toBe(true);
    expect((await call(`/api/uploads/files/${item.id}`, { as: 'b' })).status).toBe(404);
    expect((await (await call(`/api/uploads/items/${item.id}`, { method: 'PATCH', body: { name: 'cat.png' } })).json()).item.name).toBe('cat.png');
    expect((await call('/api/uploads/move', { method: 'POST', body: { ids: [item.id], parentId: null } })).status).toBe(200);
    expect((await (await call('/api/uploads/delete', { method: 'POST', body: { ids: [folder.id] } })).json()).removed).toEqual([folder.id]);
    const list = await (await call('/api/uploads')).json();
    expect(list.items.map((entry) => entry.name)).toEqual(['cat.png']);
    expect(list.used).toBe(PNG.length);
  });

  it('puts an upload into the lesson without holding its bytes in memory', async () => {
    const { item } = await (await call('/api/uploads/files', { method: 'POST', raw: PNG, headers: { 'x-file-name': 'cat.png', 'x-image-width': '1', 'x-image-height': '1' } })).json();
    const room = await openRoom();
    const id = 'a'.repeat(32);
    expect((await call(`/api/rooms/${room.code}/pictures/${id}/from-upload/${item.id}`, { method: 'POST', headers: { 'x-room-key': 'wrong' } })).status).toBe(403);
    expect((await call(`/api/rooms/${room.code}/pictures/${id}/from-upload/${item.id}`, { method: 'POST', as: 'b', headers: { 'x-room-key': room.key } })).status).toBe(404);
    expect((await call(`/api/rooms/${room.code}/pictures/${id}/from-upload/${item.id}`, { method: 'POST', headers: { 'x-room-key': room.key } })).status).toBe(201);
    const picture = realtime.rooms.get(room.code).pictures.get(id);
    expect(picture.bytes).toBeUndefined();
    expect(picture.title).toBe('cat.png');
    const served = await call(`/api/rooms/${room.code}/pictures/${id}`, { as: null });
    expect(Buffer.from(await served.arrayBuffer()).equals(PNG)).toBe(true);
    room.ws.close();
  });

  it('keeps a picture uploaded during a lesson in My uploads, but not worksheet pages', async () => {
    const room = await openRoom();
    const upload = (id, query = '') => call(`/api/rooms/${room.code}/pictures/${id}?w=1&h=1${query}`, { method: 'POST', raw: PNG, headers: { 'x-room-key': room.key, 'content-type': 'image/png' } });
    expect((await upload('b'.repeat(32), '&title=Lesson%20photo')).status).toBe(201);
    expect((await upload('c'.repeat(32), '&material=worksheet&title=Packet%20(Page%201)')).status).toBe(201);
    await new Promise((resolve) => setTimeout(resolve, 50));
    const { items } = await uploads.list('owner-a');
    expect(items.filter((item) => item.type === 'file').map((item) => item.name)).toEqual(['Lesson photo']);
    expect(container.blobs.size).toBe(1);
    room.ws.close();
  });
});
