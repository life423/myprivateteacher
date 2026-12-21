import { describe, expect, it } from 'vitest';
import { MAX_PICTURES, MAX_WORKSHEET_PAGES } from '../../shared/pieces.js';
import { realtime, take, connect, openRoom, joinRoom, nothing } from './testServer.js';

describe('pictures and pieces', () => {
  const PIC = 'a'.repeat(32);
  const photo = { x: 32, y: 246, w: 646, h: 698, r: 41 };
  const addPicture = (code, key, id = PIC) =>
    realtime.pictures.add({ code, key, id, w: 976, h: 974, type: 'image/jpeg', bytes: Buffer.alloc(2000) });
  const newPiece = (id, extra = {}) => ({ id, pic: PIC, crop: photo, x: 100, y: 200, w: 300, ...extra });

  it('only takes pictures from the room tutor, and tells both screens', async () => {
    const { tutor, code, key } = await openRoom();
    const { student } = await joinRoom(code);
    expect(addPicture(code, 'b'.repeat(32)).status).toBe(403);
    expect(addPicture(code, key, '../../etc/passwd').status).toBe(400);
    expect(addPicture(code, key).status).toBe(201);
    expect((await student.take('pic:add')).pic).toEqual({ id: PIC, w: 976, h: 974 });
    expect((await tutor.take('pic:add')).pic.id).toBe(PIC);
    expect(realtime.pictures.get(code, PIC).bytes.length).toBe(2000);
  });

  it('places a copy of part of a picture, then moves and resizes it in its own shape', async () => {
    const { tutor, code, key } = await openRoom();
    const { student } = await joinRoom(code);
    addPicture(code, key);
    tutor.send({ t: 'piece:add', piece: newPiece('p1') });
    const { piece } = await student.take('piece:add');
    expect(piece).toMatchObject({ id: 'p1', pic: PIC, crop: photo, x: 100, y: 200, w: 300 });
    expect(piece.h).toBeCloseTo((300 * 698) / 646, 1);
    tutor.send({ t: 'piece:grab', id: 'p1' });
    await student.take('piece:grab');
    tutor.send({ t: 'piece:move', id: 'p1', x: 150, y: 250, w: 200 });
    expect(await student.take('piece:move')).toMatchObject({ x: 150, y: 250, w: 200 });
    tutor.send({ t: 'piece:drop', id: 'p1', x: 160, y: 260, w: 200 });
    expect((await student.take('piece:drop')).piece).toMatchObject({ x: 160, y: 260, w: 200, heldBy: null });
  });

  it('starts an unsized picture small and keeps its layer when it is picked up', async () => {
    const { tutor, code, key } = await openRoom();
    const { student } = await joinRoom(code);
    addPicture(code, key);
    tutor.send({ t: 'piece:add', piece: newPiece('small', { w: undefined }) });
    const first = (await tutor.take('piece:add')).piece;
    expect(Math.max(first.w, first.h)).toBeCloseTo(220, 1);
    tutor.send({ t: 'piece:add', piece: newPiece('above') });
    await tutor.take('piece:add');
    tutor.send({ t: 'piece:grab', id: 'small' });
    expect(await tutor.take('piece:grab')).toMatchObject({ id: 'small', z: first.z });
    tutor.send({ t: 'piece:drop', id: 'small', x: first.x, y: first.y });
    expect((await student.take('piece:drop')).piece.z).toBe(first.z);
  });

  it('shares explicit front/back order and keeps it for rejoining and restored boards', async () => {
    const { tutor, code, key } = await openRoom();
    const { student } = await joinRoom(code);
    addPicture(code, key);
    for (const id of ['p1', 'p2', 'p3']) {
      tutor.send({ t: 'piece:add', piece: newPiece(id) });
      await tutor.take('piece:add');
    }
    tutor.send({ t: 'piece:layer', id: 'p1', direction: 'front' });
    const front = await tutor.take('piece:layer');
    expect(front.layers.map((p) => p.id)).toEqual(['p2', 'p3', 'p1']);
    expect(await student.take('piece:layer')).toEqual(front);
    tutor.send({ t: 'piece:layer', id: 'p3', direction: 'back' });
    const back = await student.take('piece:layer');
    expect(back.layers).toEqual([{ id: 'p3', z: 1 }, { id: 'p2', z: 2 }, { id: 'p1', z: 3 }]);

    const rejoined = await joinRoom(code, realtime.rooms.get(code).studentKey);
    const ordered = [...rejoined.board.pieces].sort((a, b) => a.z - b.z);
    expect(ordered.map((p) => p.id)).toEqual(['p3', 'p2', 'p1']);
    realtime.rooms.delete(code); // after a restart, the client restores pieces in stacking order
    tutor.ws.close();
    rejoined.student.ws.close();
    const restored = await connect();
    restored.send({ t: 'create', code, key });
    await restored.take('room');
    expect(addPicture(code, key).status).toBe(201);
    for (const piece of ordered) restored.send({ t: 'rs-piece', piece });
    restored.send({ t: 'restored', tools: false });
    const board = await restored.take('board');
    expect([...board.pieces].sort((a, b) => a.z - b.z).map((p) => p.id)).toEqual(['p3', 'p2', 'p1']);
  });

  it('only lets the tutor reorder valid pictures that the student is not holding', async () => {
    const { tutor, code, key } = await openRoom();
    const { student } = await joinRoom(code);
    addPicture(code, key);
    tutor.send({ t: 'piece:add', piece: newPiece('p1') });
    const original = (await tutor.take('piece:add')).piece;
    student.send({ t: 'piece:layer', id: 'p1', direction: 'front' });
    tutor.send({ t: 'piece:layer', id: 'p1', direction: 'sideways' });
    tutor.send({ t: 'piece:layer', id: 'missing', direction: 'front' });
    await nothing(tutor, 'piece:layer');
    student.send({ t: 'piece:grab', id: 'p1' });
    await tutor.take('piece:grab');
    tutor.send({ t: 'piece:layer', id: 'p1', direction: 'back' });
    expect((await tutor.take('piece:denied')).piece).toMatchObject({ id: 'p1', heldBy: 'student', z: original.z });
    tutor.send({ t: 'piece:delete', id: 'p1' });
    expect((await tutor.take('piece:denied')).piece.id).toBe('p1');
    await nothing(student, 'piece:layer');
    student.send({ t: 'piece:drop', id: 'p1', x: original.x, y: original.y });
    await tutor.take('piece:drop');
    tutor.send({ t: 'piece:layer', id: 'p1', direction: 'back' });
    expect((await student.take('piece:layer')).layers).toEqual([{ id: 'p1', z: 1 }]);
  });

  it('lets the student copy and resize only while their tools are on, and never delete', async () => {
    const { tutor, code, key } = await openRoom();
    const { student } = await joinRoom(code);
    addPicture(code, key);
    student.send({ t: 'piece:add', piece: newPiece('s1') });
    await nothing(tutor, 'piece:add');
    tutor.send({ t: 'piece:add', piece: newPiece('t1') });
    await student.take('piece:add');
    await tutor.take('piece:add');
    student.send({ t: 'piece:grab', id: 't1' }); // moving is fine, resizing isn't
    await tutor.take('piece:grab');
    student.send({ t: 'piece:move', id: 't1', x: 400, y: 300, w: 120 });
    expect(await tutor.take('piece:move')).toMatchObject({ x: 400, y: 300, w: 300 });
    student.send({ t: 'piece:drop', id: 't1', x: 400, y: 300 });
    await tutor.take('piece:drop');
    tutor.send({ t: 'tools', on: true });
    await student.take('tools');
    student.send({ t: 'piece:add', piece: newPiece('s2') }); // no part given to them
    await nothing(tutor, 'piece:add');
    student.send({ t: 'piece:delete', id: 't1' });
    await nothing(tutor, 'piece:delete');
  });

  it('lets the student take only the part the tutor gave them, once, with their tools on', async () => {
    const { tutor, code, key } = await openRoom();
    const { student } = await joinRoom(code);
    addPicture(code, key);
    tutor.send({ t: 'offer:add', offer: { id: 'o1', pic: PIC, crop: photo } });
    expect((await student.take('offer')).offer).toMatchObject({ id: 'o1', crop: photo, taken: false });
    await tutor.take('offer');
    student.send({ t: 'piece:add', piece: newPiece('s1', { offer: 'o1' }) }); // tools still off
    await nothing(tutor, 'piece:add');
    tutor.send({ t: 'tools', on: true });
    await student.take('tools');
    const wholeCard = { x: 0, y: 0, w: 976, h: 974 };
    student.send({ t: 'piece:add', piece: newPiece('s2', { offer: 'o1', crop: wholeCard }) });
    expect((await tutor.take('piece:add')).piece.crop).toEqual(photo); // the given part, not what was asked
    expect((await tutor.take('offer')).offer.taken).toBe(true);
    await student.take('offer');
    student.send({ t: 'piece:add', piece: newPiece('s3', { offer: 'o1' }) }); // only once
    await nothing(tutor, 'piece:add');
    tutor.send({ t: 'offer:reset', id: 'o1' });
    expect((await student.take('offer')).offer.taken).toBe(false);
    student.send({ t: 'piece:add', piece: newPiece('s4', { offer: 'o1' }) });
    expect((await tutor.take('piece:add')).piece.id).toBe('s4');
  });

  it('takes a given part back, and the piece the student made from it off the board', async () => {
    const { tutor, code, key } = await openRoom();
    const { student } = await joinRoom(code);
    addPicture(code, key);
    tutor.send({ t: 'tools', on: true });
    await student.take('tools');
    tutor.send({ t: 'offer:add', offer: { id: 'o1', pic: PIC, crop: photo } });
    await student.take('offer');
    await tutor.take('offer');
    student.send({ t: 'piece:add', piece: newPiece('s1', { offer: 'o1' }) });
    expect((await tutor.take('piece:add')).piece).toMatchObject({ id: 's1', by: 'student' });
    expect((await tutor.take('offer')).offer).toMatchObject({ taken: true, piece: 's1' });
    student.send({ t: 'offer:remove', id: 'o1' }); // only the tutor takes back
    await nothing(tutor, 'offer:remove');
    tutor.send({ t: 'offer:remove', id: 'o1' });
    expect((await student.take('offer:remove')).id).toBe('o1');
    expect((await student.take('piece:delete')).id).toBe('s1');
    // A piece the tutor placed is theirs, and stays.
    tutor.send({ t: 'piece:add', piece: newPiece('t1') });
    expect((await tutor.take('piece:add')).piece.by).toBeUndefined();
  });

  it('takes a whole picture back from the student, and gives it back', async () => {
    const { tutor, code, key } = await openRoom();
    const { student, key: studentKey } = await joinRoom(code);
    addPicture(code, key);
    tutor.send({ t: 'tools', on: true });
    await student.take('tools');
    tutor.send({ t: 'piece:add', piece: newPiece('t1') });
    await student.take('piece:add');
    tutor.send({ t: 'offer:add', offer: { id: 'o1', pic: PIC, crop: photo } });
    await student.take('offer');
    student.send({ t: 'piece:add', piece: newPiece('s1', { offer: 'o1' }) });
    await tutor.take('piece:add');
    student.send({ t: 'pic:withhold', ids: [PIC] });
    await nothing(tutor, 'withheld');
    tutor.send({ t: 'pic:withhold', ids: [PIC, 'missing'] });
    expect((await student.take('offer:remove')).id).toBe('o1');
    expect((await student.take('piece:delete')).id).toBe('s1');
    expect((await student.take('withheld')).ids).toEqual([PIC]);
    await nothing(student, 'piece:delete'); // the tutor's own piece stays on the board
    tutor.send({ t: 'offer:add', offer: { id: 'o2', pic: PIC, crop: photo } });
    expect((await student.take('withheld')).ids).toEqual([]); // giving a part gives the picture back
    await student.take('offer');
    tutor.send({ t: 'pic:withhold', ids: [PIC] });
    await student.take('withheld');
    student.ws.close();
    const back = await joinRoom(code, studentKey);
    expect(back.board.withheld).toEqual([PIC]); // a reconnecting student still doesn't have it
    tutor.send({ t: 'pic:withhold', ids: [PIC], on: false });
    expect((await back.student.take('withheld')).ids).toEqual([]);
  });

  it('only lets the tutor give parts to the student', async () => {
    const { tutor, code, key } = await openRoom();
    const { student } = await joinRoom(code);
    addPicture(code, key);
    student.send({ t: 'offer:add', offer: { id: 'o1', pic: PIC, crop: photo } });
    await nothing(tutor, 'offer');
  });

  it('forgets the pictures when the tutor clears them or the room closes', async () => {
    const { tutor, code, key } = await openRoom();
    addPicture(code, key);
    tutor.send({ t: 'pieces:clear' });
    expect(await tutor.take('pieces')).toMatchObject({ pieces: [], pictures: [] });
    expect(realtime.pictures.get(code, PIC)).toBeNull();
    addPicture(code, key);
    tutor.send({ t: 'end' });
    await tutor.take('closed');
    expect(realtime.pictures.get(code, PIC)).toBeNull();
  });

  it('gives someone joining later the pictures and pieces', async () => {
    const { tutor, code, key } = await openRoom();
    addPicture(code, key);
    tutor.send({ t: 'piece:add', piece: newPiece('p1') });
    await tutor.take('piece:add');
    const { board } = await joinRoom(code);
    expect(board.pictures).toEqual([{ id: PIC, w: 976, h: 974 }]);
    expect(board.pieces.map((p) => p.id)).toEqual(['p1']);
  });

  it('refuses pieces of pictures that are not in the room, or crops outside the picture', async () => {
    const { tutor, code, key } = await openRoom();
    addPicture(code, key);
    tutor.send({ t: 'piece:add', piece: newPiece('x1', { pic: 'c'.repeat(32) }) });
    tutor.send({ t: 'piece:add', piece: newPiece('x2', { crop: { x: 900, y: 900, w: 300, h: 300 } }) });
    await nothing(tutor, 'piece:add');
  });
});

describe('library cards with predefined regions', () => {
  it('lets the student take the card mouth region themselves, with tools on, and nothing else', async () => {
    const { tutor, code, key } = await openRoom();
    const { student } = await joinRoom(code);
    const id = 'b'.repeat(32);
    const mouth = { id: 'mouth', label: 'Mouth', x: 48, y: 300, w: 744, h: 852, r: 36 };
    realtime.pictures.add({ code, key, id, w: 1200, h: 1200, type: 'image/jpeg', bytes: Buffer.alloc(2000), regions: [mouth, { id: 'Bad!', x: 0, y: 0, w: 5, h: 5 }] });
    expect((await student.take('pic:add')).pic.regions).toEqual([mouth]);
    const piece = (pid, extra) => ({ id: pid, pic: id, crop: { x: 0, y: 0, w: 1200, h: 1200 }, x: 100, y: 100, w: 300, ...extra });
    student.send({ t: 'piece:add', piece: piece('m1', { region: 'mouth' }) }); // tools still off
    await nothing(tutor, 'piece:add');
    tutor.send({ t: 'tools', on: true });
    await student.take('tools');
    student.send({ t: 'piece:add', piece: piece('m2', { region: 'mouth' }) });
    expect((await tutor.take('piece:add')).piece.crop).toMatchObject({ x: 48, y: 300, w: 744, h: 852 });
    student.send({ t: 'piece:add', piece: piece('m3', { region: 'title' }) }); // not a region of this card
    await nothing(tutor, 'piece:add');
    student.send({ t: 'piece:add', piece: piece('m4') }); // a crop of their own
    await nothing(tutor, 'piece:add');
  });
});

describe('library cards in a session', () => {
  it('keeps them apart from uploads: their own limit, with their card id and title', async () => {
    const { code, key } = await openRoom();
    const { student } = await joinRoom(code);
    for (let i = 0; i < 9; i++) {
      const id = i.toString(16).padStart(32, 'c');
      expect(realtime.pictures.add({ code, key, id, w: 100, h: 100, type: 'image/jpeg', bytes: Buffer.alloc(10), library: `card${i}`, title: `Card ${i}` }).status).toBe(201);
    }
    expect((await student.take('pic:add')).pic).toMatchObject({ library: 'card0', title: 'Card 0' });
    const upload = { code, key, id: 'd'.repeat(32), w: 100, h: 100, type: 'image/jpeg', bytes: Buffer.alloc(10) };
    expect(realtime.pictures.add(upload).status).toBe(201); // nine library cards, and an upload still fits
  });

  it('keeps a starter worksheet page a worksheet, outside the worksheet upload allowance', async () => {
    const { code, key } = await openRoom();
    const { student } = await joinRoom(code);
    const page = { code, key, id: 'f'.repeat(32), w: 1275, h: 1650, type: 'image/png', bytes: Buffer.alloc(10), library: 'starter-short-a-1', title: 'Short a words (Page 1)', material: 'worksheet' };
    expect(realtime.pictures.add(page).status).toBe(201);
    // A worksheet starts out not given: the student gets it only when the tutor gives it.
    expect((await student.take('withheld')).ids).toContain(page.id);
    expect((await student.take('pic:add')).pic).toMatchObject({ library: 'starter-short-a-1', material: 'worksheet', title: 'Short a words (Page 1)' });
    // Other materials still never ride on a library card.
    const odd = { ...page, id: 'f'.repeat(31) + 'e', library: 'card-x', material: 'lesson-source' };
    expect(realtime.pictures.add(odd).status).toBe(201);
    expect((await student.take('pic:add')).pic.material).toBeUndefined();
  });
});

describe('the shared picture library', () => {
  it('tells the tutor where the student is browsing, and shows the student the tutor pick', async () => {
    const { tutor, code, key } = await openRoom();
    const { student } = await joinRoom(code);
    const pic = 'e'.repeat(32);
    realtime.pictures.add({ code, key, id: pic, w: 100, h: 100, type: 'image/jpeg', bytes: Buffer.alloc(10) });
    await student.take('pic:add');
    student.send({ t: 'browse', open: true, pic });
    expect(await tutor.take('browse')).toMatchObject({ open: true, pic });
    student.send({ t: 'browse', open: true, pic: 'f'.repeat(32) }); // not a picture in this session
    expect((await tutor.take('browse')).pic).toBeNull();
    tutor.send({ t: 'guide', pic });
    expect(await student.take('guide')).toMatchObject({ pic });
    student.send({ t: 'guide', pic }); // only the tutor points
    await nothing(tutor, 'guide');
    tutor.send({ t: 'browse', open: true, pic }); // only the student reports
    await nothing(student, 'browse');
  });
});

describe('upload allowances', () => {
  it('gives worksheet pages their own, larger allowance, so a packet leaves room for pictures', async () => {
    const { code, key } = await openRoom();
    const add = (n, material) => realtime.pictures.add({ code, key, id: n.toString(16).padStart(32, '0'), w: 850, h: 1100, type: 'image/jpeg', bytes: Buffer.alloc(10), ...(material ? { material, title: `P (Page ${n})` } : {}) }).status;
    for (let n = 1; n <= MAX_WORKSHEET_PAGES; n++) expect(add(n, 'worksheet')).toBe(201);
    expect(add(1000, 'worksheet')).toBe(409);
    for (let n = 1; n <= MAX_PICTURES; n++) expect(add(2000 + n)).toBe(201);
    expect(add(3000)).toBe(409);
  });
});

describe('deleting an upload', () => {
  it('removes the picture, its pieces and the shared view, for the tutor only', async () => {
    const { tutor, code, key } = await openRoom();
    const { student } = await joinRoom(code);
    const pic = 'c'.repeat(32);
    realtime.pictures.add({ code, key, id: pic, w: 850, h: 1100, type: 'image/jpeg', bytes: Buffer.alloc(10), material: 'worksheet', title: 'P (Page 1)' });
    await student.take('pic:add');
    tutor.send({ t: 'sheet', sheet: { pic, mode: 'full' } });
    await student.take('sheet');
    student.send({ t: 'pic:remove', id: pic });
    await nothing(student, 'pic:remove');
    expect(realtime.rooms.get(code).pictures.has(pic)).toBe(true);
    tutor.send({ t: 'pic:remove', id: pic });
    expect((await student.take('pic:remove')).id).toBe(pic);
    expect((await student.take('sheet')).sheet).toBeNull();
    expect(realtime.rooms.get(code).pictures.has(pic)).toBe(false);
  });

  it('removes every page of a worksheet in one go, and starts each page not given', async () => {
    const { tutor, code, key } = await openRoom();
    const { student } = await joinRoom(code);
    const ids = ['1', '2', '3'].map((n) => n.repeat(32));
    ids.forEach((id, i) => realtime.pictures.add({ code, key, id, w: 850, h: 1100, type: 'image/jpeg', bytes: Buffer.alloc(10), material: 'worksheet', title: `P (Page ${i + 1})` }));
    expect([...realtime.rooms.get(code).withheld]).toEqual(ids);
    const upload = '4'.repeat(32);
    realtime.pictures.add({ code, key, id: upload, w: 100, h: 100, type: 'image/jpeg', bytes: Buffer.alloc(10) });
    expect(realtime.rooms.get(code).withheld.has(upload)).toBe(false); // pictures are given as before
    tutor.send({ t: 'pic:withhold', ids, on: false });
    await student.take('withheld');
    await student.take('withheld');
    await student.take('withheld');
    expect((await student.take('withheld')).ids).toEqual([]);
    tutor.send({ t: 'pic:remove', ids });
    for (const id of ids) expect((await student.take('pic:remove')).id).toBe(id);
    expect(ids.some((id) => realtime.rooms.get(code).pictures.has(id))).toBe(false);
  });
});

describe('writing on a worksheet page', () => {
  it('accepts the yellow highlighter on worksheet pages and on the board', async () => {
    const { tutor, code } = await openRoom();
    const { student } = await joinRoom(code);
    tutor.send({ t: 's', id: 'hl1', tool: 'highlighter', x: 100, y: 200 });
    expect(await student.take('s')).toMatchObject({ id: 'hl1', by: 'tutor', tool: 'highlighter' });
    tutor.send({ t: 'p', x: 0.5, y: 0.5, m: 'highlighter' });
    expect(await student.take('p')).toMatchObject({ m: 'highlighter' });
  });

  it('shares ink both ways, lets the student write only with tools on, and keeps it for late joiners', async () => {
    const { tutor, code, key } = await openRoom();
    const pic = 'd'.repeat(32);
    realtime.pictures.add({ code, key, id: pic, w: 850, h: 1100, type: 'image/jpeg', bytes: Buffer.alloc(10), material: 'worksheet', title: 'P (Page 1)' });
    const { student, key: studentKey } = await joinRoom(code);
    tutor.send({ t: 'ink', pic, stroke: { id: 't1', c: 'blue', pts: [0.1, 0.2, 2, -1] } });
    expect((await student.take('ink')).stroke).toEqual({ id: 't1', c: 'blue', by: 'tutor', pts: [0.1, 0.2, 1, 0] });
    student.send({ t: 'ink', pic, stroke: { id: 's1', c: 'black', pts: [0.5, 0.5] } });
    await nothing(tutor, 'ink');
    tutor.send({ t: 'tools', on: true });
    await student.take('tools');
    student.send({ t: 'ink', pic, stroke: { id: 's1', c: 'black', pts: [0.5, 0.5, 0.6, 0.6] } });
    expect((await tutor.take('ink')).stroke.by).toBe('student');
    student.send({ t: 'ink:del', pic, id: 't1' }); // not theirs
    await nothing(tutor, 'ink:del');
    const late = await joinRoom(code, studentKey); // the student reloads
    const all = (await late.student.take('ink:all')).ink[pic];
    expect(all.map(s => s.id).sort()).toEqual(['s1', 't1']);
    tutor.send({ t: 'ink:clear', pic });
    expect((await late.student.take('ink:clear')).pic).toBe(pic);
  });
});

describe('a shared worksheet', () => {
  it('lets only the tutor share a page, cleans what it says, and gives it to a student who joins late', async () => {
    const { tutor, code, key } = await openRoom();
    const pic = 'a'.repeat(32);
    realtime.pictures.add({ code, key, id: pic, w: 850, h: 1100, type: 'image/jpeg', bytes: Buffer.alloc(10), material: 'worksheet', title: 'Short a (Page 1)' });
    tutor.send({ t: 'sheet', sheet: { pic, mode: 'full', share: 2, y: -1, free: 'yes', n: 3 } });
    await nothing(tutor, 'sheet');
    const { student } = await joinRoom(code);
    expect((await student.take('sheet')).sheet).toEqual({ pic, mode: 'full', share: 0.75, y: 0, free: false, n: 3 });
    tutor.send({ t: 'sheet', sheet: { pic, mode: 'side', share: 0.4, y: 0.5, free: true, n: 4 } });
    expect((await student.take('sheet')).sheet).toMatchObject({ mode: 'side', share: 0.4, y: 0.5, free: true });
    student.send({ t: 'sheet', sheet: { pic, mode: 'full' } }); // only the tutor shares
    await nothing(tutor, 'sheet');
    tutor.send({ t: 'sheet', sheet: { pic: 'b'.repeat(32), mode: 'full' } }); // not in this session
    expect((await student.take('sheet')).sheet).toBeNull();
  });
});

it('relays worksheet upload metadata in live updates and reconnect snapshots without exposing bytes', async () => {
  const { code, key } = await openRoom();
  const { student, key: studentKey } = await joinRoom(code);
  const id = '9'.repeat(32);
  expect(realtime.pictures.add({ code, key: 'wrong', id, w: 400, h: 300, type: 'image/jpeg', bytes: Buffer.alloc(10), material: 'worksheet', title: 'Lesson.png' }).status).toBe(403);
  expect(realtime.pictures.add({ code, key, id, w: 400, h: 300, type: 'image/jpeg', bytes: Buffer.alloc(10), material: 'worksheet', title: '<Lesson>\n1.png' }).status).toBe(201);
  const pic = (await student.take('pic:add')).pic;
  expect(pic).toEqual({ id, w: 400, h: 300, material: 'worksheet', title: 'Lesson1.png' });
  const back = await joinRoom(code, studentKey);
  expect(back.board.pictures).toEqual([pic]);
});
