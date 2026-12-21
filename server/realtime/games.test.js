import { describe, expect, it } from 'vitest';
import { newLadder, studentLadder } from '../../shared/ladder.js';
import { BINGO_VERSION, LADDER_VERSION } from '../../shared/games.js';
import { applyBingo, bingoView, defaultBingo, newBingo } from '../../shared/bingo.js';
import { connect, openRoom, joinRoom } from './testServer.js';

describe('Sound Bingo in a room', () => {
  it('restores the teacher and learner views separately and only accepts taps on the current call', async () => {
    const tutor = await connect();
    tutor.send({ t:'create', bingoVersion:BINGO_VERSION });
    const { code, pageId, pageEpoch } = await tutor.take('room');
    await tutor.take('presence');
    const legacy = await joinRoom(code);
    expect((await tutor.take('presence')).bingoReady).toBe(false);
    const game = newBingo({ ...defaultBingo, two:true });
    tutor.send({ t:'game', game, pageId, pageEpoch, announce:true });
    expect((await legacy.student.take('game')).game).toBeNull();
    const student = await connect();
    student.send({ t:'join', code, key:legacy.key, bingoVersion:BINGO_VERSION });
    await student.take('room');
    expect((await student.take('board')).game).toEqual(bingoView(game));
    expect((await tutor.take('presence')).bingoReady).toBe(true);
    const act = { a:'mark', cell:game.card.indexOf(game.order[0]), round:game.round, turn:0 };
    student.send({ t:'game:act', act:{...act,a:'show'} });
    student.send({ t:'game:act', act:{...act,turn:1} });
    student.send({ t:'game:act', act });
    expect((await tutor.take('game:act')).act).toEqual(act);
    const marked = applyBingo(game,act);
    tutor.send({ t:'game', game:marked, pageId, pageEpoch });
    expect((await student.take('game')).game).toEqual(bingoView(marked));
    tutor.send({ t:'page:duplicate', pageId, pageEpoch });
    expect((await student.take('board')).game).toEqual(bingoView(marked));
    expect((await tutor.take('board')).game).toEqual(marked);
    tutor.ws.close();
    student.ws.close();
  });
});

describe('Word Ladder in a room', () => {
  it('keeps the plan on the tutor side through updates, page changes and reconnects', async () => {
    const tutor = await connect();
    tutor.send({ t: 'create', ladderVersion: LADDER_VERSION });
    const { code, key, pageId, pageEpoch } = await tutor.take('room');
    await tutor.take('presence');
    const student = await connect();
    student.send({ t: 'join', code, ladderVersion: LADDER_VERSION });
    const seat = await student.take('room');
    await student.take('board');
    expect((await tutor.take('presence')).ladderReady).toBe(true);
    const game = newLadder('cat');
    tutor.send({ t: 'game', game, pageId, pageEpoch, announce: true });
    const view = studentLadder(game);
    expect(await student.take('game')).toMatchObject({ game: view, announce: true });
    tutor.send({ t: 'game', game, pageId, pageEpoch });
    expect(await student.take('game')).not.toHaveProperty('announce');

    tutor.send({ t: 'page:duplicate', pageId, pageEpoch });
    const duplicate = await student.take('board');
    expect(duplicate.game).toEqual(view);
    expect(duplicate).not.toHaveProperty('announce');
    const restored = await connect();
    restored.send({ t: 'create', code, key, pageProtocol: 1, ladderVersion: LADDER_VERSION });
    expect((await restored.take('board')).game).toEqual(game);
    expect((await restored.take('page:cache')).board.game).toEqual(game);
    const rejoined = await connect();
    rejoined.send({ t: 'join', code, key: seat.key, ladderVersion: LADDER_VERSION });
    expect((await rejoined.take('board')).game).toEqual(view);
    rejoined.ws.close();
    restored.ws.close();
  });

  it('keeps older student tabs on the board until they refresh', async () => {
    const tutor = await connect();
    tutor.send({ t: 'create', ladderVersion: LADDER_VERSION });
    const { code } = await tutor.take('room');
    await tutor.take('presence');
    tutor.send({ t: 'game', game: newLadder('ship') });
    const { student, key, board } = await joinRoom(code);
    expect(board.game).toBeNull();
    expect((await tutor.take('presence')).ladderReady).toBe(false);
    tutor.send({ t: 'game', game: newLadder('cat') });
    expect((await student.take('game')).game).toBeNull();
    const refreshed = await connect();
    refreshed.send({ t: 'join', code, key, ladderVersion: LADDER_VERSION });
    expect((await refreshed.take('board')).game).toEqual(studentLadder(newLadder('cat')));
    expect((await tutor.take('presence')).ladderReady).toBe(true);
    tutor.ws.close();
    refreshed.ws.close();
  });
});

describe('the alphabet bridge game in a room', () => {
  const round = { letters: 'JKLMN', slots: [1, 3], placed: {}, tray: ['K', 'M'], miss: null, settings: { length: 5, gaps: 2, distractors: 0 } };

  it("the tutor's game reaches the student, and comes back with the board after a rejoin", async () => {
    const { tutor, code, key } = await openRoom();
    const student = await joinRoom(code, key);
    expect(student.board.game).toBeNull();

    tutor.send({ t: 'game', game: round });
    expect((await student.student.take('game')).game).toEqual(round);

    student.student.ws.close();
    await new Promise((resolve) => setTimeout(resolve, 50));
    const again = await joinRoom(code, key);
    expect(again.board.game).toEqual(round);
    tutor.ws.close();
    again.student.ws.close();
  });

  it("a student's move goes to the tutor; a student can't set the game, and a bad move is dropped", async () => {
    const { tutor, code, key } = await openRoom();
    const student = await joinRoom(code, key);
    tutor.send({ t: 'game', game: round });
    await student.student.take('game');

    student.student.send({ t: 'game', game: { letters: 'XYZ' } }); // students can't set the game
    student.student.send({ t: 'game:act', act: { a: 'show', slot: 1 } }); // only the tutor demonstrates
    student.student.send({ t: 'game:act', act: { a: 'place', slot: 1, letter: 'K' } });
    expect((await tutor.take('game:act')).act).toEqual({ a: 'place', slot: 1, letter: 'K' });

    tutor.ws.close();
    student.student.ws.close();
  });

  it('a game that is too big is refused', async () => {
    const { tutor, code, key } = await openRoom();
    const student = await joinRoom(code, key);
    tutor.send({ t: 'game', game: { letters: 'A'.repeat(9000) } });
    await new Promise((resolve) => setTimeout(resolve, 100));
    await expect(student.student.take('game', 150)).rejects.toThrow();
    tutor.ws.close();
    student.student.ws.close();
  });
});

describe('turning the alphabet bridge on and off', () => {
  it("the tutor's null turns the game off for the student; a bad game is ignored, not turned off", async () => {
    const { tutor, code, key } = await openRoom();
    const student = await joinRoom(code, key);
    const round = { letters: 'JKLMN', slots: [1], placed: {}, tray: ['K'], miss: null, settings: { length: 5, gaps: 1, distractors: 0 } };
    tutor.send({ t: 'game', game: round });
    await student.student.take('game');
    tutor.send({ t: 'game', game: 'not a game' });
    tutor.send({ t: 'game', game: null });
    expect((await student.student.take('game')).game).toBeNull();
    tutor.ws.close();
    student.student.ws.close();
  });
});

describe('Phoneme Pop in a room', () => {
  const word = { word: 'sun', phonemes: ['s', 'u', 'n'] };
  const game = { kind: 'phoneme', level: 1, solved: [], word, phase: 'tiles', tiles: [{ id: 'sun-0', sound: 's', index: 0 }], selected: [], feedback: null, score: 0, streak: 0, total: 3 };

  it("a student's taps reach the tutor, and only the taps the game knows", async () => {
    const { tutor, code, key } = await openRoom();
    const student = await joinRoom(code, key);
    tutor.send({ t: 'game', game });
    expect((await student.student.take('game')).game.kind).toBe('phoneme');

    student.student.send({ t: 'game:act', act: { type: 'toggleTile', id: 'sun-0' } });
    expect((await tutor.take('game:act')).act).toEqual({ type: 'toggleTile', id: 'sun-0' });

    student.student.send({ t: 'game:act', act: { type: 'nuke' } }); // refused
    student.student.send({ t: 'game:act', act: { a: 'place', slot: 1, letter: 'K' } }); // a bridge move: refused in this game
    await new Promise((resolve) => setTimeout(resolve, 80));
    await expect(tutor.take('game:act', 150)).rejects.toThrow();

    tutor.ws.close();
    student.student.ws.close();
  });
});
