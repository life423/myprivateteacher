import { describe, expect, it } from 'vitest';
import http from 'node:http';
import { attachRealtime } from '../realtime.js';
import { ORIGIN, server, realtime, take, connect, openRoom, joinRoom, handOut, nothing } from './testServer.js';

describe('whiteboard rooms', () => {
  it('only accepts connections from this site', async () => {
    await expect(connect('https://somewhere-else.example')).rejects.toThrow('403');
  });

  it('rejects a malformed upgrade target without interrupting later valid connections', async () => {
    const status = await new Promise((resolve, reject) => {
      const req = http.request({
        hostname: 'localhost', port: server.address().port, path: '//[',
        headers: { Connection: 'Upgrade', Upgrade: 'websocket', Origin: ORIGIN },
      }, (response) => {
        response.resume();
        response.once('end', () => resolve(response.statusCode));
        response.once('error', reject);
      });
      req.once('error', reject);
      req.end();
    });
    expect(status).toBe(403);
    const { tutor } = await openRoom();
    tutor.send({ t: 'end' });
    expect((await tutor.take('closed')).reason).toBe('ended');
  });

  it('lets the tutor teach again on the code they ended, and brings the student back in', async () => {
    const { tutor, code, key } = await openRoom();
    const { student, key: studentKey } = await joinRoom(code);
    tutor.send({ t: 'end' });
    expect((await student.take('closed')).reason).toBe('ended');
    // The student's finished screen refreshes: it hears the lesson is over, not a wrong code.
    const back = await connect();
    back.send({ t: 'join', code, key: studentKey });
    expect((await back.take('closed')).reason).toBe('ended');
    await nothing(back, 'error');
    // Nobody else gets this code while it waits, and a stranger can't take it over.
    const stranger = await connect();
    stranger.send({ t: 'create', code, key: 'f'.repeat(32) });
    expect((await stranger.take('room')).code).not.toBe(code);
    const again = await connect();
    again.send({ t: 'create', code, key });
    const room = await again.take('room');
    expect(room.code).toBe(code);
    expect(room.key).toBe(key);
    expect((await back.take('reopened')).code).toBe(code);
    expect((await student.take('reopened')).code).toBe(code);
    back.send({ t: 'join', code, key: studentKey });
    expect((await back.take('room')).key).toBe(studentKey);
    for (const c of [tutor, student, stranger, again, back]) c.ws.close();
  });

  it('treats an ended lesson as no room for anyone without its student key', async () => {
    const { tutor, code } = await openRoom();
    tutor.send({ t: 'end' });
    await tutor.take('closed');
    const other = await connect();
    other.send({ t: 'join', code });
    expect((await other.take('error')).reason).toBe('no-room');
    for (const c of [tutor, other]) c.ws.close();
  });

  it('relays pointers both ways, clamped, with the tool', async () => {
    const { tutor, code } = await openRoom();
    expect(code).toMatch(/^[0-9]{4}$/);
    const { student } = await joinRoom(code);
    expect(await tutor.take('presence')).toMatchObject({ tutor: true, student: true });

    student.send({ t: 'p', x: 0.48, y: 1.7, m: 'pen' });
    expect(await tutor.take('p')).toEqual({ t: 'p', x: 0.48, y: 1, m: 'pen' });

    // The old personal glove mode (and any unknown mode) shows nothing.
    student.send({ t: 'p', x: 0.1, y: 0.1, l: 'M', m: 'hand' });
    expect(await tutor.take('p')).toEqual({ t: 'p', m: 'none' });

    tutor.send({ t: 'p', x: 0.5, y: 0.5, m: 'pen' });
    expect(await student.take('p')).toEqual({ t: 'p', x: 0.5, y: 0.5, m: 'pen' });
    tutor.send({ t: 'p', m: 'none' });
    expect(await student.take('p')).toEqual({ t: 'p', m: 'none' });
  });

  it('keeps a second student out but lets the first one take their seat back', async () => {
    const { code } = await openRoom();
    const first = await joinRoom(code);

    const intruder = await connect();
    intruder.send({ t: 'join', code });
    expect((await intruder.take('error')).reason).toBe('room-full');

    const back = await joinRoom(code, first.key);
    expect(back.key).toBe(first.key);
  });

  it('says so when a code does not exist', async () => {
    const student = await connect();
    student.send({ t: 'join', code: '0000' });
    expect((await student.take('error')).reason).toBe('no-room');
  });

  it('does not leak an ended room’s held-hand timeout into a new lesson on the same socket', async () => {
    const { tutor, code } = await openRoom();
    const oldRoom = realtime.rooms.get(code);
    await handOut(tutor);
    tutor.send({ t: 'hand', side: 'r', a: 'grab' });
    expect(await tutor.take('hand')).toMatchObject({ side: 'r', by: 'tutor' });
    tutor.send({ t: 'end' });
    await tutor.take('closed');

    tutor.send({ t: 'create' });
    const next = await tutor.take('room');
    expect(realtime.rooms.get(next.code)).not.toBe(oldRoom);
    await handOut(tutor);
    tutor.send({ t: 'hand', side: 'r', a: 'grab' });
    await tutor.take('hand');
    tutor.send({ t: 'hand', side: 'r', a: 'drop', x: 0.8, y: 0.6 });
    expect(await tutor.take('hand')).toMatchObject({ x: 0.8, y: 0.6, by: null });

    // Wait through the old ownership timeout: a callback from the ended lesson
    // must not tell this browser to put the new lesson’s hand back at its old home.
    await expect(tutor.take('hand', 6250)).rejects.toThrow("no 'hand' message");
    expect(oldRoom.hands.r).toMatchObject({ by: null, timer: null });
    expect(realtime.rooms.get(next.code).hands.r).toMatchObject({ x: 0.8, y: 0.6, by: null });
  }, 10_000);

  it('clears shared-hand ownership timers when the realtime server shuts down', async () => {
    const local = http.createServer();
    const rt = attachRealtime(local, { allowedOrigins: new Set([ORIGIN]), tutorGraceMs: 10 });
    await new Promise(resolve => local.listen(0, resolve));
    let stopped = false;
    try {
      const tutor = await connect(ORIGIN, `ws://localhost:${local.address().port}/ws`);
      tutor.send({ t: 'create' });
      const { code } = await tutor.take('room');
      await handOut(tutor);
      tutor.send({ t: 'hand', side: 'r', a: 'grab' });
      await tutor.take('hand');
      const room = rt.rooms.get(code);
      expect(room.hands.r.timer).not.toBeNull();
      const closed = new Promise(resolve => tutor.ws.once('close', resolve));
      rt.close();
      stopped = true;
      expect(room.hands.r).toMatchObject({ by: null, timer: null });
      await closed;
    } finally {
      if (!stopped) rt.close();
      await new Promise(resolve => local.close(resolve));
    }
  });

  it('closes the room when the tutor ends it, or leaves and does not come back', async () => {
    const ended = await openRoom();
    const s1 = await joinRoom(ended.code);
    ended.tutor.send({ t: 'end' });
    expect((await s1.student.take('closed')).reason).toBe('ended');

    const left = await openRoom();
    const s2 = await joinRoom(left.code);
    left.tutor.ws.close();
    expect((await s2.student.take('closed', 2000)).reason).toBe('tutor-left');
  });
});

describe('the join limit', () => {
  it('only counts wrong codes, and clears for someone who waits', async () => {
    const limited = http.createServer((req, res) => res.end());
    const rt = attachRealtime(limited, { allowedOrigins: new Set([ORIGIN]), joinAttemptsPerWindow: 3, joinWindowMs: 400 });
    await new Promise((resolve) => limited.listen(0, resolve));
    const address = `ws://localhost:${limited.address().port}/ws`;
    try {
      const tutor = await connect(ORIGIN, address);
      tutor.send({ t: 'create' });
      const { code } = await tutor.take('room');
      const student = await connect(ORIGIN, address);
      for (let i = 0; i < 5; i++) {
        student.send({ t: 'join', code }); // real joins, from the same network, never use it up
        await student.take('room');
      }
      const guesser = await connect(ORIGIN, address);
      const wrong = code === '0000' ? '0001' : '0000';
      for (let i = 0; i < 3; i++) {
        guesser.send({ t: 'join', code: wrong });
        expect((await guesser.take('error')).reason).toBe('no-room');
      }
      guesser.send({ t: 'join', code: wrong });
      expect((await guesser.take('error')).reason).toBe('slow-down');
      guesser.send({ t: 'join', code: wrong }); // refused tries don't add to the wait
      expect((await guesser.take('error')).reason).toBe('slow-down');
      await new Promise((resolve) => setTimeout(resolve, 450));
      guesser.send({ t: 'join', code: wrong });
      expect((await guesser.take('error')).reason).toBe('no-room');
    } finally {
      rt.close();
      limited.close();
    }
  });
});

describe('starting a lesson', () => {
  it('needs the go-ahead for a new lesson, but never for rejoining your own', async () => {
    let verdict = { ok: false, reason: 'sign-in' };
    const gated = http.createServer((req, res) => res.end());
    const rt = attachRealtime(gated, { allowedOrigins: new Set([ORIGIN]), canStartLesson: async () => verdict });
    await new Promise((resolve) => gated.listen(0, resolve));
    const address = `ws://localhost:${gated.address().port}/ws`;
    try {
      const tutor = await connect(ORIGIN, address);
      tutor.send({ t: 'create' });
      expect((await tutor.take('error')).reason).toBe('sign-in');
      verdict = { ok: true };
      tutor.send({ t: 'create' });
      const { code, key } = await tutor.take('room');
      verdict = { ok: false, reason: 'plan' };
      const reloaded = await connect(ORIGIN, address);
      reloaded.send({ t: 'create', code, key }); // the same lesson, after a reload: never stopped
      expect((await reloaded.take('room')).code).toBe(code);
      const other = await connect(ORIGIN, address);
      other.send({ t: 'create', code: code === '1234' ? '4321' : '1234', key: 'f'.repeat(32) }); // an invented lesson is a new one
      expect((await other.take('error')).reason).toBe('plan');
    } finally {
      rt.close?.();
      gated.close();
    }
  });
});
