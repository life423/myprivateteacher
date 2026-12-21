import { describe, expect, it } from 'vitest';
import { MAX_TILES, TILE_HEIGHT, soundBoxes, tileWidth } from '../../shared/tiles.js';
import { realtime, take, connect, openRoom, joinRoom, handOut, withTools, nothing } from './testServer.js';

describe('drawing', () => {
  it('keeps the student off the board until the tutor turns tools on', async () => {
    const { tutor, code } = await openRoom();
    const { student } = await joinRoom(code);

    student.send({ t: 's', id: 'early', tool: 'pen', x: 100, y: 300 });
    await nothing(tutor, 's');

    tutor.send({ t: 'tools', on: true });
    expect(await student.take('tools')).toEqual({ t: 'tools', on: true });

    student.send({ t: 's', id: 's1', tool: 'pen', x: 100, y: 300 });
    expect(await tutor.take('s')).toMatchObject({ id: 's1', by: 'student', tool: 'pen', x: 100, y: 300 });
    expect((await student.take('ack')).id).toBe('s1');
    student.send({ t: 'm', id: 's1', pts: [150, 320, 5000, -20] });
    expect((await tutor.take('m')).pts).toEqual([150, 320, 1600, 0]);
    student.send({ t: 'e', id: 's1' });
    expect(await tutor.take('e')).toEqual({ t: 'e', id: 's1' });
  });

  it('lets each person undo only their own strokes', async () => {
    const { tutor, student } = await withTools();
    tutor.send({ t: 's', id: 't1', tool: 'pen', x: 200, y: 300 });
    tutor.send({ t: 'e', id: 't1' });
    student.send({ t: 's', id: 's1', tool: 'pen', x: 300, y: 300 });
    student.send({ t: 'e', id: 's1' });
    await tutor.take('e');
    await student.take('e');

    student.send({ t: 'undo' });
    expect((await tutor.take('undo')).id).toBe('s1');
    expect((await student.take('undo')).id).toBe('s1');

    student.send({ t: 'undo' }); // nothing of theirs is left
    await nothing(tutor, 'undo');

    tutor.send({ t: 'undo' });
    expect((await student.take('undo')).id).toBe('t1');
  });

  it('keeps erasing in order, so undoing an erase brings the ink back', async () => {
    const { tutor, code } = await openRoom();
    tutor.send({ t: 's', id: 'ink', tool: 'pen', x: 400, y: 400 });
    tutor.send({ t: 'm', id: 'ink', pts: [500, 400] });
    tutor.send({ t: 'e', id: 'ink' });
    tutor.send({ t: 's', id: 'rub', tool: 'eraser', x: 450, y: 400 });
    tutor.send({ t: 'e', id: 'rub' });
    await tutor.take('ack');
    await tutor.take('ack');

    const first = await joinRoom(code);
    expect(first.board.strokes.map((s) => [s.id, s.tool])).toEqual([
      ['ink', 'pen'],
      ['rub', 'eraser'],
    ]);

    tutor.send({ t: 'undo' });
    expect((await first.student.take('undo')).id).toBe('rub');

    const again = await joinRoom(code, first.key);
    expect(again.board.strokes.map((s) => s.id)).toEqual(['ink']);
    expect(again.board.strokes[0].pts).toEqual([400, 400, 500, 400]);
  });

  it('stops the student mid-stroke when the tutor turns tools off', async () => {
    const { tutor, student } = await withTools();
    student.send({ t: 's', id: 's1', tool: 'pen', x: 100, y: 300 });
    await tutor.take('s');

    tutor.send({ t: 'tools', on: false });
    expect(await tutor.take('e')).toEqual({ t: 'e', id: 's1' });
    expect(await student.take('tools')).toEqual({ t: 'tools', on: false });

    student.send({ t: 'm', id: 's1', pts: [120, 320] });
    student.send({ t: 'undo' });
    await nothing(tutor, 'm');
    await nothing(tutor, 'undo');
  });

  it('clears the board for both, and only the tutor can', async () => {
    const { tutor, student } = await withTools();
    tutor.send({ t: 's', id: 't1', tool: 'pen', x: 200, y: 300 });
    await student.take('s');

    student.send({ t: 'clear' });
    await nothing(student, 'board');

    tutor.send({ t: 'clear' });
    expect(await student.take('board')).toMatchObject({ reason: 'clear', strokes: [] });
    expect(await tutor.take('board')).toMatchObject({ reason: 'clear', strokes: [] });
  });

  it('gets the board back from the tutor after a restart', async () => {
    const { tutor, student, code, key } = await withTools();
    tutor.send({ t: 's', id: 't1', tool: 'pen', x: 200, y: 300 });
    student.send({ t: 's', id: 's1', tool: 'pen', x: 300, y: 300 });
    await tutor.take('s');
    await student.take('s');

    realtime.rooms.delete(code); // the server restarts and forgets everything
    tutor.ws.close();
    student.ws.close();

    const back = await connect();
    back.send({ t: 'create', code, key });
    expect(await back.take('room')).toMatchObject({ code, key, fresh: true });
    back.send({ t: 'rs', id: 't1', by: 'tutor', tool: 'pen', pts: [200, 300] });
    back.send({ t: 'rs', id: 's1', by: 'student', tool: 'pen', pts: [300, 300] });
    back.send({ t: 'restored', tools: true, lines: 'small' });
    const board = await back.take('board');
    expect(board.reason).toBe('restore');
    expect(board.tools).toBe(true);
    expect(board.lines).toBe('small');
    expect(board.strokes.map((s) => [s.id, s.by])).toEqual([
      ['t1', 'tutor'],
      ['s1', 'student'],
    ]);

    const rejoined = await joinRoom(code);
    expect(rejoined.board.reason).toBe('sync');
    expect(rejoined.board.strokes).toHaveLength(2);
    expect(rejoined.board.tools).toBe(true);
  });
});

describe('pointers', () => {
  it('shares two hands, both put away to start, on the board for whoever joins', async () => {
    const { code } = await openRoom();
    const { board } = await joinRoom(code);
    expect(board.reason).toBe('sync');
    expect(board.hands.r).toMatchObject({ on: false, by: null });
    expect(board.hands.l).toMatchObject({ on: false, by: null });
  });

  it('lets whoever holds a hand move it, and the tutor take one back from the student', async () => {
    const { tutor, code } = await openRoom();
    const { student } = await joinRoom(code);
    await handOut(tutor, student);
    student.send({ t: 'hand', side: 'r', a: 'grab' }); // no tools yet: nothing
    await nothing(tutor, 'hand');
    tutor.send({ t: 'tools', on: true });
    await student.take('tools');
    student.send({ t: 'hands', l: true });
    expect((await tutor.take('hands')).hands.l.on).toBe(true);
    student.send({ t: 'hand', side: 'l', a: 'grab' });
    expect(await tutor.take('hand')).toMatchObject({ side: 'l', by: 'student' });
    expect(await student.take('hand')).toMatchObject({ side: 'l', by: 'student' }); // both screens hear who holds it
    student.send({ t: 'hand', side: 'l', a: 'move', x: 0.3, y: 0.05, letter: 'B' });
    expect(await tutor.take('hand')).toMatchObject({ side: 'l', x: 0.3, y: 0.05, letter: 'B', by: 'student' });
    tutor.send({ t: 'hand', side: 'l', a: 'grab' }); // the tutor takes it mid-drag
    expect(await student.take('hand')).toMatchObject({ side: 'l', by: 'tutor' });
    expect(await tutor.take('hand')).toMatchObject({ side: 'l', by: 'tutor' });
    student.send({ t: 'hand', side: 'l', a: 'move', x: 0.9, y: 0.9 }); // no longer theirs
    await nothing(tutor, 'hand');
    student.send({ t: 'hand', side: 'l', a: 'grab' }); // and they can't take it back
    expect(await student.take('hand')).toMatchObject({ side: 'l', by: 'tutor' });
    tutor.send({ t: 'hand', side: 'l', a: 'drop' });
    expect(await student.take('hand')).toMatchObject({ side: 'l', by: null, x: 0.3, letter: 'B' });
  });


  it('commits the final hand position after its movement budget is exhausted and ignores late moves', async () => {
    const { tutor, code } = await openRoom();
    const { student } = await joinRoom(code);
    await handOut(tutor, student);
    tutor.send({ t: 'hand', side: 'r', a: 'grab' });
    await tutor.take('hand');
    await student.take('hand');

    // One receive burst consumes the real 120-move budget. The following ordinary B
    // move is rejected, just as paced traffic can be buffered during a transport stall.
    for (let n = 0; n < 120; n++) tutor.send({ t: 'hand', side: 'r', a: 'move', x: 0.25, y: 0.35, letter: 'A' });
    tutor.send({ t: 'hand', side: 'r', a: 'move', x: 0.65, y: 0.75, letter: 'B' });
    tutor.send({ t: 'p', m: 'none' }); // ordered barrier after the entire motion burst
    await student.take('p');
    for (let n = 0; n < 120; n++) expect(await student.take('hand')).toMatchObject({ x: 0.25, y: 0.35, letter: 'A', by: 'tutor' });
    await nothing(student, 'hand');

    tutor.send({ t: 'hand', side: 'r', a: 'drop', x: 0.65, y: 0.75, letter: 'B' });
    for (const client of [tutor, student]) expect(await client.take('hand')).toMatchObject({ side: 'r', x: 0.65, y: 0.75, letter: 'B', by: null });
    tutor.send({ t: 'hand', side: 'r', a: 'move', x: 0.25, y: 0.35, letter: 'A' });
    tutor.send({ t: 'p', m: 'none' });
    await student.take('p');
    await nothing(student, 'hand');
    expect(realtime.rooms.get(code).hands.r).toMatchObject({ x: 0.65, y: 0.75, letter: 'B', by: null, timer: null });
  });

  it('accepts final coordinates only from the current hand holder', async () => {
    const { tutor, student, code } = await withTools();
    await handOut(tutor, student);
    student.send({ t: 'hand', side: 'r', a: 'grab' });
    await tutor.take('hand');
    await student.take('hand');

    // Being the tutor permits an explicit grab/takeover, not a drop of somebody else's hand.
    tutor.send({ t: 'hand', side: 'r', a: 'drop', x: 0.8, y: 0.9, letter: 'B' });
    tutor.send({ t: 'p', m: 'none' });
    await student.take('p');
    await nothing(student, 'hand');
    expect(realtime.rooms.get(code).hands.r).toMatchObject({ x: 0.6, y: 0.17, by: 'student' });

    student.send({ t: 'hand', side: 'r', a: 'drop', x: 0.3, y: 0.4, letter: 'C' });
    for (const client of [tutor, student]) expect(await client.take('hand')).toMatchObject({ x: 0.3, y: 0.4, letter: 'C', by: null });
    student.send({ t: 'hand', side: 'r', a: 'drop', x: 0.8, y: 0.9, letter: 'B' });
    student.send({ t: 'p', m: 'none' });
    await tutor.take('p');
    await nothing(tutor, 'hand');
    expect(realtime.rooms.get(code).hands.r).toMatchObject({ x: 0.3, y: 0.4, letter: 'C', by: null });
  });

  it('clamps final coordinates and clears an omitted final letter', async () => {
    const { tutor, code } = await openRoom();
    const { student } = await joinRoom(code);
    await handOut(tutor, student);
    tutor.send({ t: 'hand', side: 'r', a: 'grab' });
    await tutor.take('hand'); await student.take('hand');
    tutor.send({ t: 'hand', side: 'r', a: 'drop', x: -2, y: 3, letter: 'Z' });
    for (const client of [tutor, student]) expect(await client.take('hand')).toMatchObject({ x: 0, y: 1, letter: 'Z', by: null });
    // This socket has an unused movement budget, so ownership alone must reject a late move.
    tutor.send({ t: 'hand', side: 'r', a: 'move', x: 0.8, y: 0.9, letter: 'A' });
    tutor.send({ t: 'p', m: 'none' });
    await student.take('p');
    await nothing(student, 'hand');
    expect(realtime.rooms.get(code).hands.r).toMatchObject({ x: 0, y: 1, letter: 'Z', by: null });
    tutor.send({ t: 'hand', side: 'r', a: 'grab' });
    await tutor.take('hand'); await student.take('hand');
    tutor.send({ t: 'hand', side: 'r', a: 'drop', x: 0.2, y: 0.3 });
    for (const client of [tutor, student]) expect(await client.take('hand')).toMatchObject({ x: 0.2, y: 0.3, letter: null, by: null });
  });

  it.each([
    ['partial coordinates', { x: 0.8 }],
    ['non-numeric coordinate', { x: '0.8', y: 0.9 }],
    ['null coordinate', { x: null, y: 0.9 }],
    ['invalid letter', { x: 0.8, y: 0.9, letter: 'BB' }],
    ['letter without coordinates', { letter: 'B' }],
  ])('discards a drop with %s but releases ownership at the last valid point', async (_, point) => {
    const { tutor, code } = await openRoom();
    const { student } = await joinRoom(code);
    await handOut(tutor, student);
    tutor.send({ t: 'hand', side: 'r', a: 'grab' });
    await tutor.take('hand'); await student.take('hand');
    tutor.send({ t: 'hand', side: 'r', a: 'move', x: 0.25, y: 0.35, letter: 'A' });
    await student.take('hand');
    tutor.send({ t: 'hand', side: 'r', a: 'drop', ...point });
    for (const client of [tutor, student]) expect(await client.take('hand')).toMatchObject({ x: 0.25, y: 0.35, letter: 'A', by: null });
    expect(realtime.rooms.get(code).hands.r.timer).toBeNull();
  });

  it('retains the last accepted point for legacy coordinate-free hand drops', async () => {
    const { tutor, code } = await openRoom();
    const { student } = await joinRoom(code);
    await handOut(tutor, student);
    tutor.send({ t: 'hand', side: 'r', a: 'grab' });
    await tutor.take('hand'); await student.take('hand');
    tutor.send({ t: 'hand', side: 'r', a: 'move', x: 0.2, y: 0.3, letter: 'A' });
    await student.take('hand');
    tutor.send({ t: 'hand', side: 'r', a: 'drop' });
    for (const client of [tutor, student]) expect(await client.take('hand')).toMatchObject({ x: 0.2, y: 0.3, letter: 'A', by: null });
  });

  it('lets go of the student’s hand when their tools go off or they leave', async () => {
    const { tutor, code } = await openRoom();
    const { student } = await joinRoom(code);
    tutor.send({ t: 'tools', on: true });
    await student.take('tools');
    await handOut(tutor, student);
    student.send({ t: 'hand', side: 'r', a: 'grab' });
    expect(await tutor.take('hand')).toMatchObject({ side: 'r', by: 'student' });
    tutor.send({ t: 'tools', on: false });
    expect(await tutor.take('hand')).toMatchObject({ side: 'r', by: null });
    student.send({ t: 'hands', r: false }); // tools off: they can't switch hands either
    await nothing(tutor, 'hands');
  });

  it('shows a returning tutor where the student is pointing', async () => {
    const { tutor, code, key } = await openRoom();
    const { student } = await joinRoom(code);
    student.send({ t: 'p', x: 0.3, y: 0.08, m: 'pen' });
    await tutor.take('p');

    const back = await connect(); // the tutor refreshes: same code and key, new connection
    back.send({ t: 'create', code, key });
    await back.take('room');
    expect((await back.take('board')).reason).toBe('sync');
    expect(await back.take('p')).toMatchObject({ x: 0.3, y: 0.08, m: 'pen' });
  });
});

describe('letter tiles', () => {
  let n = 0;
  const addTiles = async (tutor, texts) => {
    tutor.send({ t: 'tile:add', tiles: texts.map((text) => ({ id: `tile${(n += 1)}`, text })) });
    return (await tutor.take('tile:add')).tiles;
  };

  it('only the tutor adds tiles, and they line up on the tray for both', async () => {
    const { tutor, code } = await openRoom();
    const { student } = await joinRoom(code);
    student.send({ t: 'tile:add', tiles: [{ id: 'sneaky', text: 'z' }] });
    await nothing(tutor, 'tile:add');

    const tiles = await addTiles(tutor, ['sh', 'i', 'p', 'bad!']);
    expect(tiles.map((t) => [t.text, t.kind])).toEqual([
      ['sh', 'team'],
      ['i', 'vowel'],
      ['p', 'consonant'],
    ]);
    expect(tiles.every((t) => t.y === 848 && t.x === t.hx)).toBe(true);
    expect((await student.take('tile:add')).tiles).toHaveLength(3);
  });

  it('allows only tutors to copy tiles, rejects duplicate ids and caps additions and copies', async () => {
    const { tutor, code } = await openRoom();
    const { student } = await joinRoom(code);
    const [original] = await addTiles(tutor, ['c']);
    student.send({ t: 'tile:duplicate', id: original.id, copyId: 'forged-copy' });
    await nothing(tutor, 'tile:add');
    tutor.send({ t: 'tile:duplicate', id: original.id, copyId: 'real-copy' });
    const copy = (await tutor.take('tile:add')).tiles[0];
    expect(copy).toMatchObject({ id: 'real-copy', text: 'c', kind: 'consonant', heldBy: null });
    expect(copy.x === original.x && copy.y === original.y).toBe(false);
    tutor.send({ t: 'tile:duplicate', id: original.id, copyId: copy.id });
    await nothing(tutor, 'tile:add');
    await addTiles(tutor, Array.from({ length: MAX_TILES - 2 }, () => 'x'));
    tutor.send({ t: 'tile:duplicate', id: original.id, copyId: 'over-limit' });
    tutor.send({ t: 'tile:add', tiles: [{ id: 'over-limit-add', text: 'd' }] });
    await nothing(tutor, 'tile:add');
  });

  it('streams a drag live, and holds the tile for whoever is dragging it', async () => {
    const { tutor, code } = await openRoom();
    const { student } = await joinRoom(code);
    const [tile] = await addTiles(tutor, ['c']);
    await student.take('tile:add');

    student.send({ t: 'tile:grab', id: tile.id });
    expect(await tutor.take('tile:grab')).toMatchObject({ id: tile.id, by: 'student' });
    student.send({ t: 'tile:move', id: tile.id, x: 600, y: 600 });
    expect(await tutor.take('tile:move')).toEqual({ t: 'tile:move', id: tile.id, x: 600, y: 600 });

    tutor.send({ t: 'tile:grab', id: tile.id }); // the student has it
    expect((await tutor.take('tile:denied')).tile.heldBy).toBe('student');
    tutor.send({ t: 'tile:move', id: tile.id, x: 100, y: 100 });
    await nothing(student, 'tile:move');

    student.send({ t: 'tile:drop', id: tile.id, x: 5000, y: 610 });
    expect((await tutor.take('tile:drop')).tile).toMatchObject({ x: 1576 - 84, y: 610, heldBy: null });
  });

  it('sets the handwriting lines on both screens: tutor only, known sizes only', async () => {
    const { tutor, code } = await openRoom();
    const { student } = await joinRoom(code);
    student.send({ t: 'lines:set', size: 'small' });
    await nothing(tutor, 'lines:set');
    tutor.send({ t: 'lines:set', size: 'huge' });
    await nothing(student, 'lines:set');
    tutor.send({ t: 'lines:set', size: 'small' });
    expect((await student.take('lines:set')).size).toBe('small');
    student.ws.close(); // the student leaves and comes back: the lines are still small
    await new Promise((resolve) => setTimeout(resolve, 100));
    const back = await joinRoom(code);
    expect(back.board.lines).toBe('small');
  });

  it('snaps a tile into a free sound box when it is dropped there', async () => {
    const { tutor } = await openRoom();
    tutor.send({ t: 'boxes:set', count: 3 });
    expect((await tutor.take('boxes:set')).count).toBe(3);
    const [sh, i] = await addTiles(tutor, ['sh', 'i']);

    const [first] = soundBoxes(3);
    tutor.send({ t: 'tile:grab', id: sh.id });
    tutor.send({ t: 'tile:drop', id: sh.id, x: first.x + 10, y: first.y + 15 });
    const dropped = (await tutor.take('tile:drop')).tile; // centred in the box
    expect(dropped.x + tileWidth('sh') / 2).toBe(first.x + first.width / 2);
    expect(dropped.y + TILE_HEIGHT / 2).toBe(first.y + first.height / 2);

    tutor.send({ t: 'tile:grab', id: i.id });
    tutor.send({ t: 'tile:drop', id: i.id, x: first.x + 30, y: first.y + 5 }); // same box, already taken
    expect((await tutor.take('tile:drop')).tile).toMatchObject({ x: first.x + 30, y: first.y + 5 });
  });

  it('keeps tile management and board settings with the tutor', async () => {
    const { tutor, code } = await openRoom();
    const { student } = await joinRoom(code);
    const [m, a] = await addTiles(tutor, ['m', 'a', 'p']);

    for (const msg of [
      { t: 'tile:delete', id: m.id },
      { t: 'tiles:clear' },
      { t: 'tiles:reset' },
      { t: 'strip:set', on: false },
      { t: 'boxes:set', count: 4 },
      { t: 'tile:edit', id: m.id, text: 'x' },
    ]) {
      student.send(msg);
    }
    await nothing(tutor, 'tile:delete');
    await nothing(tutor, 'tiles');
    await nothing(tutor, 'strip:set');

    tutor.send({ t: 'tile:edit', id: a.id, text: 'o' }); // map becomes mop
    expect((await student.take('tile:edit')).tile).toMatchObject({ id: a.id, text: 'o', kind: 'vowel' });
    tutor.send({ t: 'tile:delete', id: m.id });
    expect((await student.take('tile:delete')).id).toBe(m.id);
    tutor.send({ t: 'tiles:reset' });
    expect((await student.take('tiles')).tiles.map((t) => [t.text, t.x])).toEqual([
      ['o', 48],
      ['p', 148],
    ]);
    tutor.send({ t: 'strip:set', on: false });
    expect(await student.take('strip:set')).toEqual({ t: 'strip:set', on: false, size: 'off' });
    tutor.send({ t: 'tiles:clear' });
    expect((await student.take('tiles')).tiles).toEqual([]);
  });

  it('gives late joiners the tiles and settings, and gets them back after a restart', async () => {
    const { tutor, code, key } = await openRoom();
    tutor.send({ t: 'strip:set', on: false });
    tutor.send({ t: 'boxes:set', count: 3 });
    const [tile] = await addTiles(tutor, ['ck']);
    const late = await joinRoom(code);
    expect(late.board).toMatchObject({ strip: false, boxes: 3 });
    expect(late.board.tiles.map((t) => t.text)).toEqual(['ck']);

    realtime.rooms.delete(code); // the server restarts and forgets everything
    late.student.ws.close();
    const back = await connect();
    back.send({ t: 'create', code, key });
    expect(await back.take('room')).toMatchObject({ fresh: true });
    back.send({ t: 'rs-tile', tile });
    back.send({ t: 'restored', tools: false, strip: false, boxes: 3 });
    const board = await back.take('board');
    expect(board).toMatchObject({ strip: false, boxes: 3 });
    expect(board.tiles.map((t) => [t.text, t.x, t.y])).toEqual([['ck', tile.x, tile.y]]);
  });
});

describe('each screen’s view of the board', () => {
  it('shows the tutor what the student can see, and brings the student to the tutor’s view', async () => {
    const { tutor, code } = await openRoom();
    const { student } = await joinRoom(code);
    student.send({ t: 'view', x: 10.4, y: -5, w: 540, h: 1000 });
    expect(await tutor.take('view')).toMatchObject({ x: 10, y: 0, w: 540, h: 1000 });
    tutor.send({ t: 'focus', x: 24, y: 24, w: 400, h: 250 });
    expect(await student.take('focus')).toMatchObject({ x: 24, y: 24, w: 400, h: 250 });
  });

  it('only lets the tutor move the student’s view, and ignores nonsense', async () => {
    const { tutor, code } = await openRoom();
    const { student } = await joinRoom(code);
    tutor.send({ t: 'view', x: 0, y: 0, w: 400, h: 250 });
    await nothing(student, 'view');
    student.send({ t: 'focus', x: 0, y: 0, w: 400, h: 250 });
    await nothing(tutor, 'focus');
    tutor.send({ t: 'focus', x: 'a', y: 0, w: 400, h: 250 });
    tutor.send({ t: 'focus', x: 0, y: 0, w: 5, h: 5 });
    await nothing(student, 'focus');
  });
});

describe('shared sound-box counters', () => {
  const expectBoth = async (tutor, student, expected) => {
    for (const client of [tutor, student].filter(Boolean)) expect(await client.take('boxes:set')).toMatchObject(expected);
  };
  const choose = async (tutor, student, count) => {
    tutor.send({ t: 'boxes:set', count });
    const state = await tutor.take('boxes:set');
    if (student) expect(await student.take('boxes:set')).toEqual(state);
    return state;
  };

  it('lets only the tutor move and resize the sound boxes, and keeps it with the board', async () => {
    const { tutor, code } = await openRoom();
    const { student, board } = await joinRoom(code);
    expect(board.boxFrame).toBeNull();
    await choose(tutor, student, 3);
    student.send({ t: 'boxes:frame', frame: { cx: 300, cy: 300, scale: 1.5 } });
    await nothing(tutor, 'boxes:frame');
    tutor.send({ t: 'boxes:frame', frame: { cx: 9999, cy: 300, scale: 1.5 } });
    const moved = await tutor.take('boxes:frame');
    expect(moved).toEqual({ t: 'boxes:frame', frame: { cx: 1576, cy: 300, scale: 1.5 } });
    expect(await student.take('boxes:frame')).toEqual(moved);
    expect(realtime.rooms.get(code).boxFrame).toEqual(moved.frame);
    tutor.send({ t: 'boxes:frame', frame: null });
    expect(await student.take('boxes:frame')).toEqual({ t: 'boxes:frame', frame: null });
  });

  it('shares tutor taps and permits student taps only while tools are enabled', async () => {
    const { tutor, code } = await openRoom();
    const { student, board } = await joinRoom(code);
    expect(board).toMatchObject({ boxes: 0, boxTaps: [], boxEpoch: 0 });
    const state = await choose(tutor, student, 3);
    expect(state).toEqual({ t: 'boxes:set', count: 3, taps: [], epoch: 1 });

    tutor.send({ t: 'boxes:tap', index: 0, pressed: true, epoch: state.epoch });
    await expectBoth(tutor, student, { count: 3, taps: [0], epoch: 1 });
    student.send({ t: 'boxes:tap', index: 1, pressed: true, epoch: state.epoch });
    student.send({ t: 'boxes:set', count: 5 });
    student.send({ t: 'boxes:reset' });
    await nothing(tutor, 'boxes:set');
    expect(realtime.rooms.get(code)).toMatchObject({ boxes: 3, boxTaps: [0], boxEpoch: 1 });

    tutor.send({ t: 'tools', on: true });
    await student.take('tools');
    student.send({ t: 'boxes:tap', index: 1, pressed: true, epoch: 1 });
    await expectBoth(tutor, student, { count: 3, taps: [0, 1], epoch: 1 });
    student.send({ t: 'boxes:tap', index: 0, pressed: false, epoch: 1 });
    await expectBoth(tutor, student, { count: 3, taps: [1], epoch: 1 });
    // Tools permit marks, never changes to the teacher's exercise or reset.
    student.send({ t: 'boxes:set', count: 2 });
    student.send({ t: 'boxes:reset' });
    await nothing(tutor, 'boxes:set');
    tutor.send({ t: 'tools', on: false });
    await student.take('tools');
    student.send({ t: 'boxes:tap', index: 2, pressed: true, epoch: 1 });
    await nothing(tutor, 'boxes:set');
    expect(realtime.rooms.get(code).boxTaps).toEqual([1]);
  });

  it('merges concurrent different-box marks and makes repeated explicit marks idempotent', async () => {
    const { tutor, student, code } = await withTools();
    await choose(tutor, student, 3);
    tutor.send({ t: 'boxes:tap', index: 0, pressed: true, epoch: 1 });
    student.send({ t: 'boxes:tap', index: 2, pressed: true, epoch: 1 });
    for (const client of [tutor, student]) {
      await client.take('boxes:set');
      expect(await client.take('boxes:set')).toMatchObject({ taps: [0, 2], epoch: 1 });
    }
    tutor.send({ t: 'boxes:tap', index: 0, pressed: true, epoch: 1 });
    student.send({ t: 'boxes:tap', index: 0, pressed: true, epoch: 1 });
    await expectBoth(tutor, student, { taps: [0, 2], epoch: 1 });
    await expectBoth(tutor, student, { taps: [0, 2], epoch: 1 });
    expect(realtime.rooms.get(code).boxTaps).toEqual([0, 2]);
  });

  it('preserves tiles on count changes and tap reset, then clears placed work with Clear board', async () => {
    const { tutor, code } = await openRoom();
    await choose(tutor, null, 3);
    tutor.send({ t: 'tile:add', tiles: [{ id: 'sound-tile', text: 'sh' }] });
    const tile = (await tutor.take('tile:add')).tiles[0];
    const [first] = soundBoxes(3);
    tutor.send({ t: 'tile:grab', id: tile.id });
    await tutor.take('tile:grab');
    tutor.send({ t: 'tile:drop', id: tile.id, x: first.x, y: first.y });
    const before = (await tutor.take('tile:drop')).tile;
    tutor.send({ t: 's', id: 'sound-ink', tool: 'pen', x: 200, y: 300 });
    await tutor.take('ack');
    tutor.send({ t: 'e', id: 'sound-ink' });
    await choose(tutor, null, 3); // an ordered reply after the stroke finishes
    const ink = structuredClone(realtime.rooms.get(code).strokes);
    tutor.send({ t: 'boxes:tap', index: 0, pressed: true, epoch: 1 });
    await tutor.take('boxes:set');

    expect(await choose(tutor, null, 5)).toMatchObject({ count: 5, taps: [], epoch: 2 });
    expect([...realtime.rooms.get(code).tiles.values()]).toEqual([before]);
    expect(realtime.rooms.get(code).strokes).toEqual(ink);
    tutor.send({ t: 'boxes:tap', index: 4, pressed: true, epoch: 2 });
    await tutor.take('boxes:set');
    tutor.send({ t: 'boxes:reset' });
    expect(await tutor.take('boxes:set')).toMatchObject({ count: 5, taps: [], epoch: 3 });
    expect([...realtime.rooms.get(code).tiles.values()]).toEqual([before]);
    expect(realtime.rooms.get(code).strokes).toEqual(ink);

    tutor.send({ t: 'boxes:tap', index: 0, pressed: true, epoch: 3 });
    await tutor.take('boxes:set');
    expect(await choose(tutor, null, 5)).toMatchObject({ taps: [0], epoch: 3 });
    tutor.send({ t: 'clear' });
    const cleared = await tutor.take('board');
    expect(cleared).toMatchObject({ boxes: 5, boxTaps: [], boxEpoch: 4, strokes: [], tiles: [], pieces: [], pageEpoch: 1 });
    const scoped = message => tutor.send({ ...message, pageId: cleared.pageId, pageEpoch: cleared.pageEpoch });
    scoped({ t: 'boxes:tap', index: 0, pressed: true, epoch: 3 });
    await nothing(tutor, 'boxes:set');
    scoped({ t: 'boxes:set', count: 0 });
    expect(await tutor.take('boxes:set')).toMatchObject({ count: 0, taps: [], epoch: 5 });
    scoped({ t: 'boxes:tap', index: 0, pressed: true, epoch: 5 });
    await nothing(tutor, 'boxes:set');
    expect([...realtime.rooms.get(code).tiles.values()]).toEqual([]);
  });

  it('rejects malformed, legacy and stale tap requests without changing the exercise', async () => {
    const { tutor, code } = await openRoom();
    await choose(tutor, null, 2);
    for (const invalid of [
      { index: 0, pressed: true }, { index: 0, pressed: true, epoch: 0 },
      { index: 0, pressed: true, epoch: '1' }, { index: 0, pressed: true, epoch: -1 },
      { index: 0, pressed: true, epoch: Number.MAX_SAFE_INTEGER + 1 },
      { index: 0, pressed: 1, epoch: 1 }, { index: 0, epoch: 1 },
      { index: '0', pressed: true, epoch: 1 }, { index: -1, pressed: true, epoch: 1 },
      { index: 2, pressed: true, epoch: 1 }, { index: 0.5, pressed: true, epoch: 1 },
    ]) tutor.send({ t: 'boxes:tap', ...invalid });
    await nothing(tutor, 'boxes:set');
    expect(realtime.rooms.get(code)).toMatchObject({ boxes: 2, boxTaps: [], boxEpoch: 1 });
    tutor.send({ t: 'boxes:tap', index: 1, pressed: true, epoch: 1 });
    expect(await tutor.take('boxes:set')).toMatchObject({ taps: [1], epoch: 1 });
    tutor.send({ t: 'boxes:reset' });
    expect(await tutor.take('boxes:set')).toMatchObject({ taps: [], epoch: 2 });
    tutor.send({ t: 'boxes:tap', index: 1, pressed: true, epoch: 1 });
    await nothing(tutor, 'boxes:set');
  });

  it('preserves taps on reconnect and restores only a sanitized tutor snapshot after restart', async () => {
    const { tutor, code, key } = await openRoom();
    await choose(tutor, null, 4);
    tutor.send({ t: 'boxes:tap', index: 3, pressed: true, epoch: 1 });
    await tutor.take('boxes:set');
    const first = await joinRoom(code);
    expect(first.board).toMatchObject({ boxes: 4, boxTaps: [3], boxEpoch: 1 });
    const returning = await joinRoom(code, first.key);
    expect(returning.board).toMatchObject({ boxes: 4, boxTaps: [3], boxEpoch: 1 });

    realtime.rooms.delete(code);
    const back = await connect();
    back.send({ t: 'create', code, key });
    expect(await back.take('room')).toMatchObject({ fresh: true });
    const student = (await joinRoom(code)).student;
    student.send({ t: 'restored', tools: true, boxes: 5, boxTaps: [0, 1, 2, 3, 4], boxEpoch: 999 });
    await nothing(student, 'board');
    expect(realtime.rooms.get(code)).toMatchObject({ restoring: true, boxes: 0, boxTaps: [], boxEpoch: 0 });
    back.send({ t: 'restored', tools: true, boxes: 4, boxTaps: [3, 1, 3, -1, 4, '0'], boxEpoch: 7 });
    for (const client of [back, student]) expect(await client.take('board')).toMatchObject({ boxes: 4, boxTaps: [1, 3], boxEpoch: 7 });
    student.send({ t: 'boxes:tap', index: 0, pressed: true, epoch: 1 });
    await nothing(back, 'boxes:set');
    student.send({ t: 'boxes:tap', index: 0, pressed: true, epoch: 7 });
    await expectBoth(back, student, { count: 4, taps: [0, 1, 3], epoch: 7 });
    // A restore message after the restore window cannot overwrite live counters.
    back.send({ t: 'restored', boxes: 2, boxTaps: [0], boxEpoch: 0 });
    await nothing(student, 'board');
    expect(realtime.rooms.get(code)).toMatchObject({ boxes: 4, boxTaps: [0, 1, 3], boxEpoch: 7 });
  });

  it('bounds rapid tap messages independently of the count/reset controls', async () => {
    const { tutor, code } = await openRoom();
    await choose(tutor, null, 2);
    for (let index = 0; index < 21; index++) tutor.send({ t: 'boxes:tap', index: 0, pressed: index % 2 === 0, epoch: 1 });
    for (let index = 0; index < 20; index++) await tutor.take('boxes:set');
    await nothing(tutor, 'boxes:set');
    expect(realtime.rooms.get(code).boxTaps).toEqual([]);
    tutor.send({ t: 'boxes:reset' });
    expect(await tutor.take('boxes:set')).toMatchObject({ taps: [], epoch: 2 });
  });
});
