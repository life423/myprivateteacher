import { describe, expect, it } from 'vitest';
import { createHmac } from 'node:crypto';
import { pieceSize, startingWidth } from '../../shared/pieces.js';
import { realtime, openRoom, joinRoom, nothing } from './testServer.js';

describe('video call setup', () => {
  it('only forwards a teacher’s boolean video view to their own student', async () => {
    const { tutor, code } = await openRoom();
    const { student } = await joinRoom(code);
    const other = await openRoom();
    const outsider = await joinRoom(other.code);
    student.send({ t: 'rtc:view', expanded: true });
    tutor.send({ t: 'rtc:view', expanded: 'yes' });
    for (const expanded of [true, false]) {
      tutor.send({ t: 'rtc:view', expanded, extra: 'ignored' });
      expect(await student.take('rtc:view')).toEqual({ t: 'rtc:view', expanded });
    }
    await Promise.all([nothing(tutor, 'rtc:view'), nothing(outsider.student, 'rtc:view'), nothing(student, 'rtc:view')]);
  });

  it('passes call setup between the two people in a room, and nobody else', async () => {
    const { tutor, code } = await openRoom();
    const { student } = await joinRoom(code);
    const outsider = await openRoom();

    tutor.send({ t: 'rtc:ready' });
    expect(await student.take('rtc:ready')).toEqual({ t: 'rtc:ready' });

    const offer = { type: 'offer', sdp: 'v=0 fake offer' };
    student.send({ t: 'rtc:description', description: offer });
    expect((await tutor.take('rtc:description')).description).toEqual(offer);

    const candidate = { candidate: 'candidate:1 1 udp 2122260223 192.0.2.1 54400 typ host', sdpMid: '0', sdpMLineIndex: 0 };
    tutor.send({ t: 'rtc:candidate', candidate });
    expect((await student.take('rtc:candidate')).candidate).toMatchObject(candidate);
    await nothing(outsider.tutor, 'rtc:candidate');
  });

  it('relays a bounded readiness generation without echoing or leaking extra fields', async () => {
    const { tutor, code } = await openRoom();
    const { student } = await joinRoom(code);
    const outsider = await openRoom();
    tutor.send({ t: 'rtc:ready', id: 'restart_1-abc', extra: 'not call setup' });
    expect(await student.take('rtc:ready')).toEqual({ t: 'rtc:ready', id: 'restart_1-abc' });
    student.send({ t: 'rtc:ready', id: 'x'.repeat(64) });
    expect(await tutor.take('rtc:ready')).toEqual({ t: 'rtc:ready', id: 'x'.repeat(64) });
    for (const id of ['x'.repeat(65), 'bad id', '<script>', 42, { value: 'wrong' }]) {
      tutor.send({ t: 'rtc:ready', id });
    }
    await nothing(student, 'rtc:ready');
    await nothing(tutor, 'rtc:ready');
    await nothing(outsider.tutor, 'rtc:ready');
  });

  it('relays validated signalling generations and drops malformed sender or target IDs', async () => {
    const { tutor, code } = await openRoom();
    const { student } = await joinRoom(code);
    const description = { type: 'offer', sdp: 'v=0 current generation' };
    const candidate = { candidate: 'candidate:1 typ host', sdpMid: '0', sdpMLineIndex: 0 };
    tutor.send({ t: 'rtc:description', id: 'sender-1', to: 'target_2', description, extra: 'omit' });
    expect(await student.take('rtc:description')).toEqual({ t: 'rtc:description', id: 'sender-1', to: 'target_2', description });
    student.send({ t: 'rtc:candidate', id: 'x'.repeat(64), to: 'sender-1', candidate });
    expect(await tutor.take('rtc:candidate')).toMatchObject({ t: 'rtc:candidate', id: 'x'.repeat(64), to: 'sender-1', candidate });
    for (const identity of [{ id: '' }, { id: 'x'.repeat(65) }, { to: 'not safe' }, { id: 5 }, { to: null }]) {
      tutor.send({ t: 'rtc:description', ...identity, description });
      tutor.send({ t: 'rtc:candidate', ...identity, candidate });
    }
    await nothing(student, 'rtc:description');
    await nothing(student, 'rtc:candidate');
  });

  it('can exchange readiness after replacing a stale student socket without absent presence', async () => {
    const { tutor, code } = await openRoom();
    const first = await joinRoom(code);
    await tutor.take('presence');
    const closed = new Promise((resolve) => first.student.ws.once('close', (code) => resolve(code)));
    const returning = await joinRoom(code, first.key); // Old TCP connection is still open.
    expect(await closed).toBe(4000);
    expect(await tutor.take('presence')).toEqual({ t: 'presence', tutor: true, student: true });
    returning.student.send({ t: 'rtc:ready', id: 'returning-student' });
    expect(await tutor.take('rtc:ready')).toEqual({ t: 'rtc:ready', id: 'returning-student' });
    tutor.send({ t: 'rtc:ready', id: 'existing-tutor' });
    expect(await returning.student.take('rtc:ready')).toEqual({ t: 'rtc:ready', id: 'existing-tutor' });
    await nothing(tutor, 'presence');
  });

  it('drops malformed or oversized call messages', async () => {
    const { tutor, code } = await openRoom();
    const { student } = await joinRoom(code);
    tutor.send({ t: 'rtc:description', description: { type: 'offer', sdp: 'x'.repeat(20001) } });
    tutor.send({ t: 'rtc:description', description: { type: 'pranswer', sdp: 'v=0' } });
    tutor.send({ t: 'rtc:candidate', candidate: { candidate: 42 } });
    await nothing(student, 'rtc:description');
    await nothing(student, 'rtc:candidate');
  });

  it('hands out TURN logins that expire and that the relay can verify', async () => {
    const { tutor, code } = await openRoom();
    tutor.send({ t: 'rtc:config' });
    const { iceServers } = await tutor.take('rtc:config');
    expect(iceServers[0]).toEqual({ urls: 'stun:turn.example:3478' });
    const relay = iceServers[1];
    expect(relay.urls).toContain('turns:turn.example:443?transport=tcp');
    const [expires, user] = relay.username.split(':');
    expect(user).toBe(`${code}-tutor`);
    expect(Number(expires)).toBeGreaterThan(Date.now() / 1000);
    expect(relay.credential).toBe(createHmac('sha1', 'test-secret').update(relay.username).digest('base64'));
  });
});

describe('student face sizes', () => {
  const faceId = 'c'.repeat(32);
  const mouth = { id: 'mouth', label: 'Mouth', x: 48, y: 300, w: 744, h: 852, r: 36 };
  const full = { x: 0, y: 0, w: 1200, h: 1200, r: 0 };
  const addFace = (code, key) => realtime.pictures.add({ code, key, id: faceId, w: 1200, h: 1200, type: 'image/jpeg', bytes: Buffer.alloc(2000), regions: [mouth], library: 'face-card', title: 'Face card' });

  it('lets students move faces but ignores forged move and drop widths even with tools on; tutors retain resize', async () => {
    const { tutor, code, key } = await openRoom();
    const { student } = await joinRoom(code);
    expect(addFace(code, key).status).toBe(201);
    tutor.send({ t: 'piece:add', piece: { id: 'face', pic: faceId, crop: mouth, x: 100, y: 200, w: 260 } });
    const original = (await tutor.take('piece:add')).piece;
    await student.take('piece:add');

    for (const tools of [true, false]) {
      tutor.send({ t: 'tools', on: tools });
      await student.take('tools');
      student.send({ t: 'piece:grab', id: 'face' });
      await tutor.take('piece:grab');
      student.send({ t: 'piece:move', id: 'face', x: 300, y: 320, w: 600, h: 600, crop: full, face: false });
      expect(await tutor.take('piece:move')).toMatchObject({ id: 'face', x: 300, y: 320, w: original.w, h: original.h });
      student.send({ t: 'piece:drop', id: 'face', x: 340, y: 360, w: 80 });
      const dropped = (await tutor.take('piece:drop')).piece;
      expect(dropped).toMatchObject({ x: 340, y: 360, w: original.w, h: original.h, crop: original.crop, heldBy: null });
      await student.take('piece:drop');
    }

    tutor.send({ t: 'piece:grab', id: 'face' });
    await student.take('piece:grab');
    tutor.send({ t: 'piece:move', id: 'face', x: 240, y: 300, w: 210 });
    expect(await student.take('piece:move')).toMatchObject({ id: 'face', x: 240, y: 300, ...pieceSize(mouth, 210) });
    tutor.send({ t: 'piece:drop', id: 'face', x: 250, y: 310, w: 200 });
    expect((await student.take('piece:drop')).piece).toMatchObject({ x: 250, y: 310, ...pieceSize(mouth, 200) });
  });

  it('fixes initial student face size and applies the restriction to granted face subcrops', async () => {
    const { tutor, code, key } = await openRoom();
    const { student } = await joinRoom(code);
    addFace(code, key);
    student.send({ t: 'piece:add', piece: { id: 'face-tools-off', pic: faceId, region: 'mouth', crop: full, x: 100, y: 200, w: 9999 } });
    await nothing(tutor, 'piece:add');
    tutor.send({ t: 'tools', on: true });
    await student.take('tools');
    student.send({ t: 'piece:add', piece: { id: 'face-copy', pic: faceId, region: 'mouth', crop: full, x: 100, y: 200, w: 9999 } });
    expect((await tutor.take('piece:add')).piece).toMatchObject({ crop: { x: mouth.x, y: mouth.y, w: mouth.w, h: mouth.h, r: mouth.r }, ...pieceSize(mouth, startingWidth(mouth)) });

    const crop = { x: 100, y: 400, w: 200, h: 120, r: 0 };
    tutor.send({ t: 'offer:add', offer: { id: 'face-offer', pic: faceId, crop } });
    await student.take('offer');
    student.send({ t: 'piece:add', piece: { id: 'face-part', pic: faceId, offer: 'face-offer', crop: full, x: 400, y: 200, w: 700 } });
    const part = (await tutor.take('piece:add')).piece;
    expect(part).toMatchObject({ crop, ...pieceSize(crop, startingWidth(crop)) });
    student.send({ t: 'piece:grab', id: part.id });
    await tutor.take('piece:grab');
    student.send({ t: 'piece:drop', id: part.id, x: 500, y: 300, w: 800 });
    expect((await tutor.take('piece:drop')).piece).toMatchObject({ x: 500, y: 300, w: part.w, h: part.h });
  });

  it('preserves student resizing for uploads, full cards, titles and diagrams while tools are on', async () => {
    const { tutor, code, key } = await openRoom();
    const { student } = await joinRoom(code);
    addFace(code, key);
    const upload = 'd'.repeat(32);
    realtime.pictures.add({ code, key, id: upload, w: 1200, h: 1200, type: 'image/jpeg', bytes: Buffer.alloc(2000), regions: [mouth] });
    tutor.send({ t: 'tools', on: true });
    await student.take('tools');
    const cases = [
      { id: 'uploaded-photo', pic: upload, crop: mouth },
      { id: 'complete-card', pic: faceId, crop: full },
      { id: 'title-part', pic: faceId, crop: { x: 30, y: 30, w: 1140, h: 230, r: 54 } },
      { id: 'diagram-part', pic: faceId, crop: { x: 845, y: 548, w: 320, h: 320, r: 36 } },
    ];
    for (const item of cases) {
      tutor.send({ t: 'piece:add', piece: { ...item, x: 100, y: 200, w: 300 } });
      await tutor.take('piece:add');
      student.send({ t: 'piece:grab', id: item.id });
      await tutor.take('piece:grab');
      student.send({ t: 'piece:move', id: item.id, x: 400, y: 300, w: 180 });
      const size = pieceSize(item.crop, 180);
      expect(await tutor.take('piece:move')).toMatchObject({ id: item.id, ...size });
      student.send({ t: 'piece:drop', id: item.id, x: 420, y: 320, w: 190 });
      expect((await tutor.take('piece:drop')).piece).toMatchObject({ ...pieceSize(item.crop, 190), x: 420, y: 320 });
    }
  });
});
