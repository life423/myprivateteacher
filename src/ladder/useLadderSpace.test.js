import { describe, expect, it } from 'vitest';
import { playArea } from './useLadderSpace.js';

const portrait = { left: 8, top: 68, right: 385, bottom: 800 };
const landscape = { left: 8, top: 68, right: 732, bottom: 338 };

describe('Word Ladder play area', () => {
  it('keeps the full board when the camera is in the sidebar', () => {
    expect(playArea(landscape, null)).toEqual(landscape);
    expect(playArea(landscape, { ...landscape, left: 750, right: 1000 })).toEqual(landscape);
  });

  it('puts portrait play below the call and follows the camera to the bottom', () => {
    expect(playArea(portrait, { top: 80, bottom: 332, left: 181, right: 373 }))
      .toEqual({ ...portrait, top: 332 });
    expect(playArea(portrait, { top: 620, bottom: 780, left: 20, right: 212 }))
      .toEqual({ ...portrait, bottom: 620 });
  });

  it('prefers scrolling below the camera when a four-box row cannot fit beside it', () => {
    const phone = { left: 8, top: 68, right: 312, bottom: 316 };
    const camera = { left: 172, top: 80, right: 300, bottom: 176 };
    expect(playArea(phone, camera, null, 200)).toEqual({ ...phone, top: 176 });
  });

  it('keeps landscape controls beside the camera and clear of the open panel', () => {
    expect(playArea(landscape, { left: 512, right: 720, top: 80, bottom: 192 }))
      .toEqual({ ...landscape, right: 512 });
    const sheet = { left: 420, top: 60, right: 740, bottom: 390 };
    const camera = { left: 20, right: 160, top: 80, bottom: 218 };
    expect(playArea(landscape, camera, sheet)).toEqual({ ...landscape, left: 160, right: 420 });
  });
});
