import { describe, expect, it } from 'vitest';
import { WORK } from '../../../shared/tiles.js';
import { defaultPictureCrop, findPicturePlacement, picturePlacement, picturePlacementObstacles, PICTURE_RESERVATION_MS, worksheetPageWidth } from './picturePlacement.js';
import { rectangleIntersection } from './pictureGeometry.js';

describe('direct picture placement', () => {
  const bounds = { x: 100, y: 200, w: 900, h: 600 };
  const centre = { x: 550, y: 500 };

  it('places a small native spelling mark at its own aspect ratio instead of enlarging its source crop', () => {
    const placed = picturePlacement({ id: 'sheet', w: 1600, h: 1700 }, centre, { bounds, crop: { x: 800, y: 400, w: 60, h: 60 }, content: { kind: 'breve' }, preferredWidth: 40 });
    expect(placed.w).toBe(40);
    expect(placed.x).toBe(530);
    expect(placed.y).toBeCloseTo(491.3, 1);
    expect(placed.placement).toEqual({ overlaps: 0, crowded: false, visible: true });
  });

  it('adds the complete teaching card, even when it has one mouth region', () => {
    const picture = { id: 'card', w: 1200, h: 1200, regions: [{ x: 48, y: 300, w: 744, h: 852, r: 36 }] };
    expect(defaultPictureCrop(picture)).toEqual({ x: 0, y: 0, w: 1200, h: 1200, r: 0 });
    expect(picturePlacement(picture, centre).crop).toEqual(defaultPictureCrop(picture));
    expect(picturePlacement(picture, centre, { crop: picture.regions[0] }).crop).toEqual(picture.regions[0]);
  });

  it('centres the first picture and preserves proportions across wide and tall crops', () => {
    for (const [w, h] of [[600, 300], [300, 600], [100, 800], [800, 100]]) {
      const placed = picturePlacement({ id: 'photo', w, h }, centre, { bounds });
      expect(placed.x + placed.w / 2).toBeCloseTo(centre.x, 0);
      expect(placed.y + placed.w * h / w / 2).toBeCloseTo(centre.y, 0);
      expect(placed.placement.crowded).toBe(false);
    }
  });

  it('uses every different picture and pending rapid addition as an obstacle', () => {
    const pieces = [];
    for (let i = 0; i < 8; i++) {
      const picture = { id: `photo-${i}`, w: i % 2 ? 300 : 600, h: i % 2 ? 600 : 300 };
      const placed = picturePlacement(picture, centre, { pieces, bounds });
      const piece = { ...placed, h: placed.w * picture.h / picture.w };
      expect(pieces.every((existing) => !rectangleIntersection(piece, existing))).toBe(true);
      expect(piece.x).toBeGreaterThanOrEqual(bounds.x);
      expect(piece.y).toBeGreaterThanOrEqual(bounds.y);
      expect(piece.x + piece.w).toBeLessThanOrEqual(bounds.x + bounds.w + 0.1);
      expect(piece.y + piece.h).toBeLessThanOrEqual(bounds.y + bounds.h + 0.1);
      pieces.push(piece);
    }
  });

  it('keeps a readable preferred strip size inside the visible board without changing its shape', () => {
    const strip = { id: 'sentence', w: 800, h: 160 };
    const placed = picturePlacement(strip, centre, { bounds, preferredWidth: 480 });
    expect(placed.w).toBe(480);
    expect(placed.x + placed.w / 2).toBeCloseTo(centre.x, 0);
    expect(placed.w * strip.h / strip.w).toBe(96);
    expect(placed.placement.visible).toBe(true);
  });

  it('bounds oversized preferred material to the current view instead of requiring a camera change', () => {
    const picture = { id: 'portrait', w: 1600, h: 1700 };
    const placed = picturePlacement(picture, centre, { bounds, preferredWidth: 4000 });
    expect(placed.w).toBeLessThanOrEqual(bounds.w);
    expect(placed.w * picture.h / picture.w).toBeLessThanOrEqual(bounds.h + 0.1);
    expect(placed.placement.visible).toBe(true);
  });

  it('finds the nearest free obstacle edge and does not miss a narrow exact gap', () => {
    const placed = findPicturePlacement({ w: 100, h: 100 }, { x: 300, y: 400 }, { bounds: { x: 100, y: 200, w: 400, h: 400 }, pieces: [{ x: 250, y: 350, w: 100, h: 100 }] });
    expect(Math.hypot(placed.x - 250, placed.y - 350)).toBe(112);
    const exact = findPicturePlacement({ w: 100, h: 100 }, centre, { bounds: { x: 100, y: 200, w: 300, h: 100 }, pieces: [{ x: 100, y: 200, w: 100, h: 100 }, { x: 300, y: 200, w: 100, h: 100 }] });
    expect(exact).toEqual({ x: 200, y: 200, overlaps: 0, crowded: false, visible: true });
  });

  it('keeps pictures in the visible working area near board edges', () => {
    const placed = picturePlacement({ id: 'photo', w: 600, h: 300 }, { x: 9999, y: 9999 }, { bounds: { x: 1400, y: 850, w: 500, h: 500 } });
    expect(placed.x + placed.w).toBeLessThanOrEqual(WORK.right + 0.1);
    expect(placed.y + placed.w / 2).toBeLessThanOrEqual(WORK.bottom + 0.1);
    expect(placed.x).toBeGreaterThanOrEqual(1400);
    expect(placed.y).toBeGreaterThanOrEqual(850);
  });

  it('reports unavoidable overlap honestly on a saturated board instead of placing offscreen', () => {
    const full = { x: 100, y: 200, w: 200, h: 200 };
    const placed = findPicturePlacement({ w: 100, h: 100 }, centre, { bounds: full, pieces: [full] });
    expect(placed.crowded).toBe(true);
    expect(placed.overlaps).toBe(1);
    expect(placed.visible).toBe(true);
    expect(placed.x).toBeGreaterThanOrEqual(full.x);
    expect(placed.y).toBeGreaterThanOrEqual(full.y);
    expect(placed.x + 100).toBeLessThanOrEqual(full.x + full.w);
    expect(placed.y + 100).toBeLessThanOrEqual(full.y + full.h);
  });

  it('reports when the unchanged size of a duplicate cannot fit a zoomed viewport', () => {
    const placed = findPicturePlacement({ w: 220, h: 220 }, { x: 500, y: 500 }, { bounds: { x: 450, y: 450, w: 100, h: 100 } });
    expect(placed.visible).toBe(false);
    expect(placed.x + 110).toBe(500);
    expect(placed.y + 110).toBe(500);
  });
});


describe('pending picture placement reservations', () => {
  const piece = { id: 'sent', x: 100, y: 200, w: 220, h: 220 };

  it('avoids sent-but-unacknowledged pieces and replaces them with server geometry on acknowledgement', () => {
    const pending = new Map([['sent', { piece, expiresAt: 1000 + PICTURE_RESERVATION_MS }]]);
    const obstacles = picturePlacementObstacles([], pending, 1000);
    const next = findPicturePlacement({ w: 220, h: 220 }, { x: 210, y: 310 }, { pieces: obstacles });
    expect(rectangleIntersection(piece, { ...next, w: 220, h: 220 })).toBeNull();
    const confirmed = { ...piece, x: 150 };
    expect(picturePlacementObstacles([confirmed], pending, 1001)).toEqual([confirmed]);
    expect(pending.size).toBe(0);
  });

  it('releases denied or disconnected additions rather than leaving invisible obstacles forever', () => {
    const pending = new Map([['sent', { piece, expiresAt: 1000 + PICTURE_RESERVATION_MS }]]);
    expect(picturePlacementObstacles([], pending, 1000 + PICTURE_RESERVATION_MS)).toEqual([]);
    expect(pending.size).toBe(0);
    const next = findPicturePlacement({ w: 220, h: 220 }, { x: 210, y: 310 });
    expect(next.x).toBe(100);
    expect(next.y).toBe(200);
  });
});

describe('worksheet page placement', () => {
  const page = { id: 'p1', w: 1700, h: 2200 };
  const bounds = { x: WORK.left, y: WORK.top, w: WORK.right - WORK.left, h: WORK.bottom - WORK.top };

  it('starts a portrait page nearly as tall as the visible board, not card-sized', () => {
    const crop = defaultPictureCrop(page);
    const width = worksheetPageWidth(crop, bounds);
    const placed = picturePlacement(page, undefined, { bounds, preferredWidth: width });
    const height = placed.w * page.h / page.w;
    expect(height).toBeGreaterThan(bounds.h * 0.9);
    expect(height).toBeLessThanOrEqual(bounds.h);
    expect(placed.w).toBeGreaterThan(220);
  });

  it('fits a landscape page to the board width', () => {
    const wide = { id: 'p2', w: 4000, h: 1000 };
    const width = worksheetPageWidth(defaultPictureCrop(wide), bounds);
    expect(width).toBeCloseTo(bounds.w * 0.92, 1);
  });

  it('follows a zoomed-in view instead of the whole board', () => {
    const view = { x: WORK.left, y: WORK.top, w: 600, h: 400 };
    const placed = picturePlacement(page, undefined, { bounds: view, preferredWidth: worksheetPageWidth(defaultPictureCrop(page), view) });
    expect(placed.w * page.h / page.w).toBeLessThanOrEqual(400);
    expect(placed.placement.visible).toBe(true);
  });

  it('lays out three pages side by side without covering earlier ones', () => {
    const placedPages = [];
    for (let i = 0; i < 3; i += 1) {
      const pic = { id: `p${i}`, w: 1700, h: 2200 };
      const crop = defaultPictureCrop(pic);
      const placed = picturePlacement(pic, undefined, { bounds, pieces: placedPages, preferredWidth: worksheetPageWidth(crop, bounds), shrink: true });
      placedPages.push({ x: placed.x, y: placed.y, w: placed.w, h: placed.w * pic.h / pic.w });
    }
    for (let a = 0; a < placedPages.length; a += 1) for (let b = a + 1; b < placedPages.length; b += 1) {
      expect(rectangleIntersection(placedPages[a], placedPages[b])).toBeFalsy();
    }
    expect(placedPages[0].h).toBeGreaterThan(bounds.h * 0.9);
  });

  it('only shrinks when asked', () => {
    const pic = { id: 'q', w: 1700, h: 2200 };
    const width = worksheetPageWidth(defaultPictureCrop(pic), bounds);
    const first = picturePlacement(pic, undefined, { bounds, preferredWidth: width });
    const blocker = [{ x: first.x, y: first.y, w: first.w, h: first.w * 22 / 17 }];
    const crowded = picturePlacement({ ...pic, id: 'r' }, undefined, { bounds, pieces: [...blocker, { x: bounds.x, y: bounds.y, w: bounds.w, h: 10 }], preferredWidth: width });
    expect(crowded.w).toBeCloseTo(first.w, 0);
  });

  it('ignores a missing crop', () => {
    expect(worksheetPageWidth(null, bounds)).toBeUndefined();
  });
});
