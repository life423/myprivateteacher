import { describe, expect, it } from 'vitest';
import { lessonGameStart, starterWorksheetPages } from './lessonTools.js';
import { mouthCardFor } from './soundShelf.js';

describe('lesson step tools', () => {
  it('finds a starter worksheet by id, pages in order, and nothing else', () => {
    const library = [
      { id: 'starter-short-a-2', kind: 'worksheet', title: 'Short a words (Page 2)' },
      { id: 'starter-short-a-1', kind: 'worksheet', title: 'Short a words (Page 1)' },
      { id: 'starter-short-a-x-1', kind: 'worksheet', title: 'Other (Page 1)' },
      { id: 'starter-short-a-3', kind: 'photo', title: 'Not a page' },
    ];
    expect(starterWorksheetPages(library, 'short-a').map((card) => card.id)).toEqual(['starter-short-a-1', 'starter-short-a-2']);
    expect(starterWorksheetPages(library, '')).toEqual([]);
    expect(starterWorksheetPages(library, 'missing')).toEqual([]);
  });

  it('starts a game with its chain or deck, or opens its setup', () => {
    expect(lessonGameStart('phoneme')).toEqual({ id: 'phoneme' });
    expect(lessonGameStart('bridge')).toEqual({ id: 'bridge' });
    expect(lessonGameStart('ladder:ship')).toEqual({ id: 'ladder', option: 'ship' });
    expect(lessonGameStart('ladder:gone')).toEqual({ id: 'ladder', setup: true });
    expect(lessonGameStart('ladder')).toEqual({ id: 'ladder', setup: true });
    expect(lessonGameStart('bingo:teams')).toMatchObject({ id: 'bingo', option: { deck: 'teams', size: 3 } });
    expect(lessonGameStart('bingo')).toEqual({ id: 'bingo', setup: true });
    expect(lessonGameStart('')).toBeNull();
    expect(lessonGameStart('chess')).toBeNull();
  });

  it('finds the mouth card for a sound, never a word picture or worksheet', () => {
    const library = [
      { id: 'sound-ship', kind: 'sound-picture', title: 'ship', sounds: ['sh'] },
      { id: 'starter-digraphs-1', kind: 'worksheet', title: 'Digraphs (Page 1)', sounds: [] },
      { id: 'mouth-quiet', collection: 'Mouth Pictures', title: 'Quiet Sound', sounds: ['sh'] },
    ];
    expect(mouthCardFor(library, 'sh').id).toBe('mouth-quiet');
    expect(mouthCardFor([...library, { id: 'phoneme-sh', title: 'SH', collection: 'Phoneme Articulation' }], 'sh').id).toBe('phoneme-sh');
    expect(mouthCardFor(library, 'zh')).toBeNull();
    expect(mouthCardFor(library, 'not-a-sound')).toBeNull();
  });
});
