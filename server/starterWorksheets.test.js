import { describe, expect, it } from 'vitest';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { STARTER_WORKSHEETS } from './starterWorksheets/catalog.js';
import { starterCards, starterImage, withStarterWorksheets } from './starterWorksheets/index.js';
import { soundPictureCards } from './starterPictures/index.js';

const pngSize = (bytes) => ({ w: bytes.readUInt32BE(16), h: bytes.readUInt32BE(20) });

describe('starter worksheets', () => {
  it('lists every page as a worksheet card, titled so its pages stay together', () => {
    const cards = starterCards();
    expect(cards).toHaveLength(STARTER_WORKSHEETS.reduce((n, sheet) => n + sheet.pages.length, 0));
    for (const card of cards) {
      expect(card).toMatchObject({ kind: 'worksheet', collection: 'Starter worksheets', w: 1275, h: 1650 });
      expect(card.id).toMatch(/^[A-Za-z0-9_-]{1,64}$/); // a valid library id in a room
      expect(card.title).toMatch(/ \(Page \d+\)$/);
      expect(card).not.toHaveProperty('file');
    }
    expect(new Set(cards.map((card) => card.id)).size).toBe(cards.length);
  });

  it('ships a print-size page picture for every card', () => {
    const pages = fileURLToPath(new URL('./starterWorksheets/pages/', import.meta.url));
    for (const sheet of STARTER_WORKSHEETS) sheet.pages.forEach((_, i) => expect(existsSync(`${pages}${sheet.id}-${i + 1}.png`)).toBe(true));
    for (const card of starterCards()) {
      const image = starterImage(card.id);
      expect(image.material).toBe('worksheet');
      expect(pngSize(image.bytes)).toEqual({ w: 1275, h: 1650 });
      expect(image.bytes.length).toBeLessThan(1_500_000);
    }
    expect(starterImage('nope')).toBeNull();
  });

  it('puts the starter worksheets in front of the picture library, and works without one', async () => {
    const alone = withStarterWorksheets(null);
    expect((await alone.list()).length).toBe(starterCards().length + soundPictureCards().length);
    expect(await alone.image('64b000000000000000000000')).toBeNull();
    const cloud = { list: async () => [{ id: 'c1', title: 'Lip Biter' }], image: async (id) => (id === 'c1' ? { bytes: Buffer.from('x') } : null), close: () => {} };
    const both = withStarterWorksheets(cloud);
    const list = await both.list();
    expect(list[starterCards().length].id).toBe('c1'); // cloud cards before the sound pictures
    expect(list.at(-1).kind).toBe('sound-picture');
    expect(list[0].kind).toBe('worksheet');
    expect((await both.image('c1')).bytes.toString()).toBe('x');
    expect((await both.image(starterCards()[0].id)).material).toBe('worksheet');
    // A cloud library that is down still leaves the starter worksheets.
    const down = withStarterWorksheets({ list: async () => { throw new Error('offline'); }, image: async () => null });
    expect((await down.list()).length).toBe(starterCards().length + soundPictureCards().length);
  });
});
