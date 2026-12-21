// The realtime test files share one server: importing this module starts it before the file's
// tests and closes it after them, and gives each file the same helpers for opening rooms.
import { afterAll, beforeAll, expect } from 'vitest';
import http from 'node:http';
import WebSocket from 'ws';
import { attachRealtime } from '../realtime.js';

export const ORIGIN = 'http://localhost:8080';
export let server;
export let realtime;
export let url;

beforeAll(async () => {
  server = http.createServer((req, res) => res.end());
  realtime = attachRealtime(server, { allowedOrigins: new Set([ORIGIN]), tutorGraceMs: 150, joinAttemptsPerWindow: 1000, maxRoomsPerIp: 1000, turn: { host: 'turn.example', secret: 'test-secret', tls: true } });
  await new Promise((resolve) => server.listen(0, resolve));
  url = `ws://localhost:${server.address().port}/ws`;
});

afterAll(() => {
  realtime.close();
  server.close();
});

// Waits for (and removes) the first message of a given type.
export function take(inbox, type, timeout = 1000) {
  return new Promise((resolve, reject) => {
    const started = Date.now();
    const check = () => {
      const i = inbox.findIndex((m) => m.t === type);
      if (i >= 0) return resolve(inbox.splice(i, 1)[0]);
      if (Date.now() - started > timeout) return reject(new Error(`no '${type}' message`));
      setTimeout(check, 5);
    };
    check();
  });
}

export function connect(origin = ORIGIN, target = url) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(target, { origin });
    const inbox = [];
    ws.on('message', (data) => inbox.push(JSON.parse(data.toString())));
    ws.once('error', reject);
    ws.once('open', () =>
      resolve({
        ws,
        send: (msg) => ws.send(JSON.stringify(msg)),
        take: (type, timeout) => take(inbox, type, timeout),
      }),
    );
  });
}

export async function openRoom() {
  const tutor = await connect();
  tutor.send({ t: 'create' });
  const room = await tutor.take('room');
  await tutor.take('presence');
  return { tutor, ...room };
}

export async function joinRoom(code, key) {
  const student = await connect();
  student.send({ t: 'join', code, key });
  const room = await student.take('room');
  const board = await student.take('board');
  return { student, key: room.key, board };
}

// Each lesson starts with both hands put away. Bring the right one out the way
// the Hands tool does, and let every screen hear it.
export async function handOut(tutor, ...others) {
  tutor.send({ t: 'hands', r: true });
  for (const client of [tutor, ...others]) await client.take('hands');
}

export async function withTools() {
  const { tutor, code, key } = await openRoom();
  const { student } = await joinRoom(code);
  tutor.send({ t: 'tools', on: true });
  await student.take('tools');
  return { tutor, student, code, key };
}

// For things the server must ignore: no message of this type turns up.
export const nothing = (client, type) => expect(client.take(type, 150)).rejects.toThrow();
