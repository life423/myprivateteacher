import { createHmac } from 'node:crypto';

const RTC_PER_SECOND = 100; // ICE candidates arrive in bursts
const MAX_SDP = 20000;
const TURN_LOGIN_SECONDS = 6 * 60 * 60; // a TURN login outlasts a long lesson, then expires

function cleanRtcIdentity(msg) {
  const identity = {};
  for (const field of ['id', 'to']) {
    if (msg[field] === undefined) continue;
    if (typeof msg[field] !== 'string' || !/^[a-zA-Z0-9_-]{1,64}$/.test(msg[field])) return null;
    identity[field] = msg[field];
  }
  return identity;
}

export function createSignalingHandlers({ allow, isTutor, otherSide, roleOf, send, turn }) {
  // ICE servers for a call: STUN, plus TURN with a login that expires. This is the TURN REST
  // API scheme: the relay checks an HMAC of the username against the secret it shares with us.
  const iceServersFor = (room, role) => {
    if (!turn.host) return [];
    const servers = [{ urls: `stun:${turn.host}:3478` }];
    if (turn.secret) {
      const username = `${Math.floor(Date.now() / 1000) + TURN_LOGIN_SECONDS}:${room.code}-${role}`;
      const credential = createHmac('sha1', turn.secret).update(username).digest('base64');
      const urls = [`turn:${turn.host}:3478?transport=udp`, `turn:${turn.host}:3478?transport=tcp`];
      if (turn.tls) urls.push(`turns:${turn.host}:443?transport=tcp`);
      servers.push({ urls, username, credential });
    }
    return servers;
  };

  const cleanDescription = (d) =>
    d && (d.type === 'offer' || d.type === 'answer') && typeof d.sdp === 'string' && d.sdp.length <= MAX_SDP
      ? { type: d.type, sdp: d.sdp }
      : null;

  // An ICE candidate, or null for end-of-candidates. Anything else comes back undefined and is dropped.
  const cleanCandidate = (c) => {
    if (c === null) return null;
    if (!c || typeof c.candidate !== 'string' || c.candidate.length > 1000) return undefined;
    return {
      candidate: c.candidate,
      sdpMid: typeof c.sdpMid === 'string' ? c.sdpMid.slice(0, 64) : null,
      sdpMLineIndex: Number.isInteger(c.sdpMLineIndex) ? c.sdpMLineIndex : null,
      usernameFragment: typeof c.usernameFragment === 'string' ? c.usernameFragment.slice(0, 256) : null,
    };
  };

  const relayRtc = (ws, msg) => {
    const role = roleOf(ws);
    if (!role || !allow(ws, 'rtc', RTC_PER_SECOND)) return;
    send(otherSide(ws.room, role), msg);
  };

  return {
    // Video calls. The server only introduces the two browsers; the audio and video go
    // directly between them (or through the TURN relay), never through this server.
    'rtc:config'(ws) {
      const role = roleOf(ws);
      if (role) send(ws, { t: 'rtc:config', iceServers: iceServersFor(ws.room, role) });
    },

    // A one-line note about how a call went (device, browser, route type; no addresses), so a
    // failed call on someone's device leaves a trace in the server log.
    'rtc:report'(ws, msg) {
      const role = roleOf(ws);
      if (!role || typeof msg.text !== 'string') return;
      ws.callReports = (ws.callReports || 0) + 1;
      if (ws.callReports > 20) return;
      console.log(`Video ${ws.room.code} ${role}: ${msg.text.replace(/[^ -~’]/g, ' ').slice(0, 200)}`);
    },

    'rtc:ready'(ws, msg) {
      // Optional recovery generation. Older clients still receive/send plain ready;
      // only a small opaque ID is relayed, never arbitrary user-supplied fields.
      const id = typeof msg.id === 'string' && /^[a-zA-Z0-9_-]{1,64}$/.test(msg.id) ? msg.id : undefined;
      if (msg.id !== undefined && !id) return;
      relayRtc(ws, { t: 'rtc:ready', ...(id ? { id } : {}) });
    },

    // The teacher leads the in-app video view. Never forward student requests,
    // media settings, or browser fullscreen commands.
    'rtc:view'(ws, msg) {
      if (!isTutor(ws) || typeof msg.expanded !== 'boolean') return;
      send(ws.room.student, { t: 'rtc:view', expanded: msg.expanded });
    },

    'rtc:leave'(ws) {
      relayRtc(ws, { t: 'rtc:leave' });
    },

    'rtc:description'(ws, msg) {
      const description = cleanDescription(msg.description);
      const identity = cleanRtcIdentity(msg);
      if (description && identity) relayRtc(ws, { t: 'rtc:description', ...identity, description });
    },

    'rtc:candidate'(ws, msg) {
      const candidate = cleanCandidate(msg.candidate);
      const identity = cleanRtcIdentity(msg);
      if (candidate !== undefined && identity) relayRtc(ws, { t: 'rtc:candidate', ...identity, candidate });
    },
  };
}
