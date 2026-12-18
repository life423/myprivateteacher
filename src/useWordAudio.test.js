import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const effects = vi.hoisted(() => []);
const status = vi.hoisted(() => ({ value: 'idle' }));
vi.mock('react', () => ({
  useCallback: fn => fn,
  useLayoutEffect: setup => effects.push(setup),
  useRef: value => ({ current: value }),
  useState: initial => [initial, next => { status.value = next; }],
}));

const cue = '0123456789abcdef';
let sources;

class FakeContext {
  state = 'running';
  currentTime = 0;
  destination = {};
  createGain() { return { connect: node => node, disconnect() {}, gain: { setValueAtTime() {}, linearRampToValueAtTime() {} } }; }
  createBufferSource() {
    const source = { context: this, connect: node => node, disconnect() {}, start: vi.fn(), stop: vi.fn(), onended: null };
    sources.push(source);
    return source;
  }
  decodeAudioData() { return Promise.resolve({ duration: 1 }); }
  close() {}
}

async function mount() {
  const { useWordAudio } = await import('./useWordAudio.js');
  const audio = useWordAudio(cue, null, 1);
  for (const setup of effects) setup();
  return audio;
}

beforeEach(() => {
  vi.resetModules();
  vi.useFakeTimers();
  effects.length = 0;
  sources = [];
  status.value = 'idle';
  vi.stubGlobal('AudioContext', FakeContext);
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('word audio that hangs', () => {
  it('moves on when a clip never reports its end, so the speaker still replays', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, arrayBuffer: async () => new ArrayBuffer(8) })));
    const audio = await mount();
    audio.play();
    await vi.advanceTimersByTimeAsync(0);
    expect(status.value).toBe('playing');
    expect(sources).toHaveLength(1);

    // The 1 s clip plus its lead-in and grace period, with no ended event.
    await vi.advanceTimersByTimeAsync(1600);
    expect(status.value).toBe('idle');
    expect(sources[0].stop).toHaveBeenCalled();

    audio.play();
    await vi.advanceTimersByTimeAsync(0);
    expect(sources).toHaveLength(2);
    expect(status.value).toBe('playing');
  });

  it('gives up on a clip that never loads and lets a tap try again', async () => {
    const fetch = vi.fn(() => new Promise(() => {}));
    vi.stubGlobal('fetch', fetch);
    const audio = await mount();
    audio.play();
    await vi.advanceTimersByTimeAsync(7900);
    expect(status.value).not.toBe('failed');
    await vi.advanceTimersByTimeAsync(200);
    expect(status.value).toBe('failed');

    audio.play();
    await vi.advanceTimersByTimeAsync(0);
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it('still plays a normal clip through to its end', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, arrayBuffer: async () => new ArrayBuffer(8) })));
    const audio = await mount();
    audio.play();
    await vi.advanceTimersByTimeAsync(0);
    sources[0].onended();
    await vi.advanceTimersByTimeAsync(0);
    expect(status.value).toBe('idle');
  });
});
