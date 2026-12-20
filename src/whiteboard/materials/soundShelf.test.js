import { describe, expect, it } from 'vitest';
import { SOUND_GROUPS, cardMatchesSound, isSoundCard, needsKeyword, soundById, soundsForTile, soundsMatching } from './soundShelf.js';

describe('the sound-first shelf', () => {
  it('groups every sound into consonants, vowels and r-controlled sounds', () => {
    expect(SOUND_GROUPS.map((group) => group.id)).toEqual(['consonants', 'vowels', 'teams']);
    expect(SOUND_GROUPS[0].sounds.map((item) => item.id)).toContain('sh');
    expect(SOUND_GROUPS[1].sounds.every((item) => item.tone === 'vowel')).toBe(true);
    expect(SOUND_GROUPS[2].sounds.map((item) => item.id)).toContain('ar');
  });
  it('finds the right mouth card for a sound, old grouped cards included', () => {
    const lipPopper = { id: 'c1', title: 'Lip Popper', sounds: ['p', 'b', 'm'], collection: 'Mouth Pictures' };
    const smile = { id: 'c2', title: 'Smile Vowel', sounds: ['ee', 'i', 'e'], collection: 'Mouth Pictures' };
    const shCard = { id: 'phoneme-sh', title: 'SH sound', ipa: 'ʃ' };
    expect(cardMatchesSound(lipPopper, soundById('m'))).toBe(true);
    expect(cardMatchesSound(lipPopper, soundById('t'))).toBe(false);
    expect(cardMatchesSound(shCard, soundById('sh'))).toBe(true);
    expect(cardMatchesSound(smile, soundById('short-i'))).toBe(true);
    // The long E is /i/ in IPA, but that must not match by a card's plain sound list alone.
    expect(cardMatchesSound({ id: 'x', title: 'Ink', sounds: ['i'] }, soundById('ee'))).toBe(false);
  });
  it('keeps the two th and the two oo sounds apart with their keywords', () => {
    expect(needsKeyword(soundById('th-voiced'))).toBe(true);
    expect(needsKeyword(soundById('sh'))).toBe(false);
  });
  it('searches by spelling or keyword', () => {
    expect(soundsMatching('sh').map((item) => item.id)).toEqual(['sh']);
    expect(soundsMatching('think').map((item) => item.id)).toContain('th-unvoiced');
  });
  it('tells mouth cards from other pictures', () => {
    expect(isSoundCard({ collection: 'Mouth Pictures' })).toBe(true);
    expect(isSoundCard({ collection: 'Animals' })).toBe(false);
  });
});

describe('the sound a letter tile stands for', async () => {
  const { soundsForTile } = await import('./soundShelf.js');
  it('reads its own spelling first, then the sounds that list it as another spelling', () => {
    expect(soundsForTile('sh').map((item) => item.id)).toEqual(['sh']);
    expect(soundsForTile('c').map((item) => item.id)).toEqual(['k', 's']);
    expect(soundsForTile('igh').map((item) => item.id)).toEqual(['long-i']);
    expect(soundsForTile('a')[0].id).toBe('short-a');
    expect(soundsForTile('th').map((item) => item.id)).toEqual(['th-unvoiced', 'th-voiced']);
    expect(soundsForTile('x')).toEqual([]);
  });

  it('leaves the word pictures out of the mouth cards for a sound', () => {
    const sh = soundsMatching('sh')[0];
    expect(cardMatchesSound({ id: 'sound-ship', kind: 'sound-picture', sounds: ['sh'], title: 'ship' }, sh)).toBe(false);
  });
});

describe('audit fixes: tiles and sounds pick the right mouth card', () => {
  const grouped = [
    { id: 'vowel-front', title: 'Smile Vowel', collection: 'Mouth Pictures', sounds: ['ee', 'i', 'e'] },
    { id: 'vowel-rounded-back', title: 'Round Vowel', collection: 'Mouth Pictures', sounds: ['oh', 'oo'] },
    { id: 'phoneme-book-oo', title: 'Book OO', collection: 'Mouth Pictures', ipa: 'ʊ', kind: 'phoneme', sounds: ['oo', 'ʊ', 'book-oo', 'book oo', 'short oo'] },
  ];
  const first = (tile) => soundsForTile(tile)[0]?.id;
  it('reads letter tiles as letters, not phonetic symbols', () => {
    expect(first('i')).toBe('short-i');
    expect(first('u')).toBe('short-u');
    expect(soundsForTile('j').map((s) => s.id)).toEqual(['j']);
  });
  it('puts the usual sound first: w for wh, j for ge', () => {
    expect(first('wh')).toBe('w');
    expect(first('ge')).toBe('j');
  });
  it('knows the extra spellings', () => {
    expect(first('gn')).toBe('n');
    expect(first('mb')).toBe('m');
    expect(soundsForTile('ey').map((s) => s.id)).toContain('ee');
    expect(soundsForTile('y').map((s) => s.id)).toContain('ee');
  });
  it('keeps book oo and moon oo on their own cards', () => {
    const match = (id) => grouped.filter((card) => cardMatchesSound(card, soundById(id))).map((card) => card.title);
    expect(match('book-oo')).toEqual(['Book OO']);
    expect(match('moon-oo')).toEqual(['Round Vowel']);
    expect(match('short-i')).toEqual(['Smile Vowel']);
  });
});
