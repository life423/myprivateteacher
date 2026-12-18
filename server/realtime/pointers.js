import { LETTERS } from '../../shared/whiteboard.js';
import { isHandSize } from '../../shared/handSizes.js';
import { POINTER_PER_SECOND } from './limits.js';

const MODES = new Set(['pen', 'highlighter', 'eraser', 'none']); // what a shared pointer shows

const clamp01 = (n) => Math.min(1, Math.max(0, n));

// The two shared hands, right (r) and left (l): one pair in the lesson, which either person can
// move by holding it. They wait just under the letters (above the board, so a phone shows them
// in its alphabet bar, not off its screen), right on the right, left on the left;
// the right one is out to start. A held hand lets go if its holder goes quiet (while holding,
// the screen says so every 2 seconds), disconnects, or (the student) loses their tools.
export const HAND_SIDES = ['r', 'l'];
const HAND_HOLD_MS = 6000;
const HAND_HOME = { r: { x: 0.6, y: 0.17 }, l: { x: 0.4, y: 0.17 } };
export const freshHands = () => ({
  r: { on: false, ...HAND_HOME.r, letter: null, by: null, timer: null },
  l: { on: false, ...HAND_HOME.l, letter: null, by: null, timer: null },
});
export const publicHand = (h) => ({ on: h.on, x: h.x, y: h.y, letter: h.letter, by: h.by });
export const letGo = (h) => {
  h.by = null;
  clearTimeout(h.timer);
  h.timer = null;
};
const cleanLetter = (l) => (typeof l === 'string' && l.length === 1 && LETTERS.includes(l) ? l : null);

export function createPointerHandlers({ allow, broadcast, otherSide, publicHands, roleOf, send, sendHand }) {
  const keepHolding = (room, side) => {
    const hand = room.hands[side];
    clearTimeout(hand.timer);
    hand.timer = setTimeout(() => {
      if (!hand.by) return;
      letGo(hand);
      sendHand(room, side);
    }, HAND_HOLD_MS);
    hand.timer.unref?.();
  };

  return {
    // Pointers go to the other person: 0-1 stage coordinates, the tool in hand,
    // and for the pointing hand, the letter under the fingertip.
    p(ws, msg) {
      const role = roleOf(ws);
      if (!role || !allow(ws, 'pointer', POINTER_PER_SECOND)) return;
      const room = ws.room;
      const to = otherSide(room, role);
      const mode = MODES.has(msg.m) ? msg.m : 'none';
      if (mode === 'none') {
        delete room.pointers[role];
        return send(to, { t: 'p', m: 'none' });
      }
      if (!Number.isFinite(msg.x) || !Number.isFinite(msg.y)) return;
      const pointer = { x: clamp01(msg.x), y: clamp01(msg.y), m: mode };
      room.pointers[role] = pointer;
      send(to, { t: 'p', ...pointer });
    },

    // Tutor only: guide the student's hand. There is no way to move the tutor's.
    // The two shared hands. Either person switches them on and off (the student only while
    // their tools are on); after a server restart the tutor also hands back where they were.
    hands(ws, msg) {
      const role = roleOf(ws);
      const room = ws.room;
      if (!role || (role === 'student' && !room.tools) || !allow(ws, 'hands', 10)) return;
      if (isHandSize(msg.handSize)) room.handSize = msg.handSize;
      for (const side of HAND_SIDES) {
        const hand = room.hands[side];
        if (typeof msg[side] === 'boolean') {
          hand.on = msg[side];
          if (!hand.on) letGo(hand);
        }
        const at = role === 'tutor' ? msg.at?.[side] : null;
        if (at && !hand.by && Number.isFinite(at.x) && Number.isFinite(at.y)) {
          hand.x = clamp01(at.x);
          hand.y = clamp01(at.y);
          hand.letter = cleanLetter(at.letter);
        }
      }
      broadcast(room, { t: 'hands', hands: publicHands(room), handSize: room.handSize });
    },

    // Holding one: grab, move, drop. Whoever holds a hand is the only one moving it, except
    // that the tutor can always take it, even from the student mid-drag. The student can't
    // take one the tutor holds (they're told who has it).
    hand(ws, msg) {
      const role = roleOf(ws);
      const room = ws.room;
      if (!role || !HAND_SIDES.includes(msg.side) || (role === 'student' && !room.tools)) return;
      const hand = room.hands[msg.side];
      if (!hand.on) return;
      if (msg.a === 'grab') {
        if (!allow(ws, 'grab', 30)) return;
        if (hand.by && hand.by !== role && role !== 'tutor') return send(ws, { t: 'hand', side: msg.side, ...publicHand(hand) });
        const taken = hand.by !== role;
        hand.by = role;
        keepHolding(room, msg.side);
        if (taken) sendHand(room, msg.side);
        return;
      }
      if (hand.by !== role) return;
      if (msg.a === 'drop') {
        // A release commits its final point atomically, even if the preceding motion
        // exhausted the stream budget. Legacy drops omit the point and keep the last one.
        // A malformed final point is discarded as a whole, but still releases the holder
        // at its last valid point so invalid input cannot leave a glove stuck in use.
        const hasPoint = ['x', 'y', 'letter'].some((key) => Object.hasOwn(msg, key));
        const validLetter = msg.letter === undefined || msg.letter === null || cleanLetter(msg.letter) === msg.letter;
        if (hasPoint && Number.isFinite(msg.x) && Number.isFinite(msg.y) && validLetter) {
          hand.x = clamp01(msg.x);
          hand.y = clamp01(msg.y);
          hand.letter = cleanLetter(msg.letter);
        }
        letGo(hand);
        return sendHand(room, msg.side);
      }
      if (!allow(ws, 'hand', POINTER_PER_SECOND * 2) || !Number.isFinite(msg.x) || !Number.isFinite(msg.y)) return;
      hand.x = clamp01(msg.x);
      hand.y = clamp01(msg.y);
      hand.letter = cleanLetter(msg.letter);
      keepHolding(room, msg.side);
      send(otherSide(room, role), { t: 'hand', side: msg.side, ...publicHand(hand) });
    },
  };
}
