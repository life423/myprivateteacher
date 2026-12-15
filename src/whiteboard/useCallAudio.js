import { useEffect, useRef, useState } from 'react';

// A silent person is not a broken microphone. Only report a missing, ended
// or interrupted track automatically. Brief mutes happen during negotiation.
function watchTracks(stream, notify) {
  if (!stream) return;
  let timer;
  const tracks = new Set();
  const check = () => {
    clearTimeout(timer);
    const current = stream.getAudioTracks();
    for (const track of current) {
      if (tracks.has(track)) continue;
      tracks.add(track);
      for (const event of ['ended', 'mute', 'unmute']) track.addEventListener?.(event, check);
    }
    if (current.some(track => track.readyState !== 'ended' && !track.muted)) notify(false);
    else timer = setTimeout(() => notify(true), 3000);
  };
  stream.addEventListener?.('addtrack', check);
  stream.addEventListener?.('removetrack', check);
  check();
  return () => {
    clearTimeout(timer);
    stream.removeEventListener?.('addtrack', check);
    stream.removeEventListener?.('removetrack', check);
    for (const track of tracks) {
      for (const event of ['ended', 'mute', 'unmute']) track.removeEventListener?.(event, check);
    }
  };
}

export function useCallAudio(local, remote, micOn, status, peer) {
  const player = useRef(null);
  const [blocked, setBlocked] = useState(false);
  const [micLost, setMicLost] = useState(false);
  const [incomingLost, setIncomingLost] = useState(false);
  const [checking, setChecking] = useState(false);

  const play = async (fromButton) => {
    const node = player.current;
    if (!node || !remote || node.srcObject !== remote) return;
    try {
      await node.play();
    } catch {
      if (node.srcObject === remote && node.paused) {
        setBlocked(true);
        if (fromButton) setChecking(true);
      }
    }
  };

  useEffect(() => {
    const node = player.current;
    setBlocked(false);
    if (!remote || !node) return;
    const paused = () => { if (node.paused) setBlocked(true); };
    const playing = () => setBlocked(false);
    node.addEventListener('pause', paused);
    node.addEventListener('playing', playing);
    node.srcObject = remote;
    play(false);
    return () => {
      node.removeEventListener('pause', paused);
      node.removeEventListener('playing', playing);
      node.srcObject = null;
    };
  }, [remote]);

  useEffect(() => {
    setMicLost(false);
    if (micOn) return watchTracks(local, setMicLost);
  }, [local, micOn]);
  useEffect(() => {
    setIncomingLost(false);
    if (!remote) setChecking(false);
    if (status === 'connected') return watchTracks(remote, setIncomingLost);
  }, [remote, status]);

  // Read browser counters only while the user has Sound check open.
  // No samples, device identifiers or levels are stored or sent to the server.
  const levels = async () => {
    const pc = peer.current;
    if (!pc) return {};
    const report = await pc.getStats();
    const result = {};
    if (peer.current !== pc) return result;
    report.forEach(stat => {
      if ((stat.kind ?? stat.mediaType) !== 'audio') return;
      if (stat.type === 'media-source') result.mic = stat.totalAudioEnergy;
      if (stat.type === 'inbound-rtp') result.incoming = stat.totalAudioEnergy;
    });
    return result;
  };

  return { player, blocked, micLost, incomingLost, checking, setChecking, resume: () => play(true), levels };
}
