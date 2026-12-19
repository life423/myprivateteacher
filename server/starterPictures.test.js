import { describe, expect, it } from 'vitest';
import { SOUND_PICTURE_SETS, partTone, wordParts } from './starterPictures/catalog.js';
import { iconMarkup } from './starterPictures/icons.js';
import { PICTURE_SIZE, soundPictureCards, soundPictureImage } from './starterPictures/index.js';
import { withStarterWorksheets } from './starterWorksheets/index.js';

const pngSize = (bytes) => ({ w: bytes.readUInt32BE(16), h: bytes.readUInt32BE(20) });

describe('sound pictures', () => {
  it('lists one picture card per word, in teaching order, with a valid library id', () => {
    const cards = soundPictureCards();
    expect(cards).toHaveLength(SOUND_PICTURE_SETS.reduce((n, set) => n + set.cards.length, 0));
    expect(new Set(cards.map((card) => card.id)).size).toBe(cards.length);
    for (const card of cards) {
      expect(card.id).toMatch(/^[A-Za-z0-9_-]{1,64}$/);
      expect(card).toMatchObject({ kind: 'sound-picture', w: PICTURE_SIZE, h: PICTURE_SIZE });
      expect(card.collection).toMatch(/^Sound pictures: /);
      expect(card.parts.map((part) => part.text).join('')).toBe(card.title); // the tiles spell the word
    }
    const orders = cards.map((card) => card.order);
    expect([...orders].sort((a, b) => a - b)).toEqual(orders);
  });

  it('draws every word and ships its picture', () => {
    for (const set of SOUND_PICTURE_SETS) for (const item of set.cards) expect(iconMarkup(item.icon)).toBeTruthy();
    for (const card of soundPictureCards()) {
      const image = soundPictureImage(card.id);
      expect(pngSize(image.bytes)).toEqual({ w: PICTURE_SIZE, h: PICTURE_SIZE });
      expect(image.bytes.length).toBeLessThan(100_000);
    }
    expect(soundPictureImage('nope')).toBeNull();
  });

  it('colours each sound like the letter tiles', () => {
    expect(wordParts('sh|i|p').map((part) => part.tone)).toEqual(['consonant', 'vowel', 'consonant']);
    expect(partTone('ee')).toBe('team');
    expect(partTone('qu')).toBe('consonant');
    expect(wordParts('c|a:t|k|e:t').map((part) => part.tone)).toEqual(['consonant', 'team', 'consonant', 'team']);
  });

  it('serves the pictures from the library, cloud or not', async () => {
    const library = withStarterWorksheets(null);
    const ship = (await library.list()).find((card) => card.title === 'ship');
    expect(ship.sounds).toEqual(['sh']);
    expect(pngSize((await library.image(ship.id)).bytes)).toEqual({ w: PICTURE_SIZE, h: PICTURE_SIZE });
  });
});
