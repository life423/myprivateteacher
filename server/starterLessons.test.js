import { describe, expect, it, vi } from 'vitest';
import { STARTER_LESSONS } from './starterLessons/catalog.js';
import { starterLessonTemplates, tileBank, withStarterLessons } from './starterLessons/index.js';
import { STARTER_WORKSHEETS } from './starterWorksheets/catalog.js';
import { soundPictureCards } from './starterPictures/index.js';
import { PHONEME_ARTICULATION_CARDS } from '../src/data/phonemeArticulation.js';
import { CHAINS } from '../shared/ladder.js';
import { DECKS } from '../shared/bingo.js';
import { cleanLessonInput, parseLessonGame, studentProjection } from '../shared/lessons.js';
import { memoryLessons } from './lessons/lessonFixtures.js';

const pictures = new Set(soundPictureCards().map((card) => card.id));
const sounds = new Set(PHONEME_ARTICULATION_CARDS.map((card) => card.id));
const worksheets = new Set(STARTER_WORKSHEETS.map((sheet) => sheet.id));
const templates = starterLessonTemplates();

describe('ready-made lessons', () => {
  it('cover the structured literacy sequence, in order, once each', () => {
    expect(templates.map((t) => t.skill)).toEqual(['Short vowels', 'Short vowels', 'Short vowels', 'Short vowels', 'Short vowels', 'Short vowels',
      'Digraphs', 'Digraphs', 'Blends', 'Blends', 'Magic e', 'Vowel teams', 'Vowel teams', 'R-controlled vowels']);
    expect(new Set(templates.map((t) => t.id)).size).toBe(templates.length);
    for (const t of templates) expect(t.id).toMatch(/^[A-Za-z0-9_-]{1,64}$/);
  });

  it('are valid lesson documents with five steps each', () => {
    for (const t of templates) {
      expect(cleanLessonInput(t).activities).toEqual(t.activities);
      expect(t.activities.map((a) => a.type)).toEqual(['review', 'build', 'dictation', 'read', 'review']);
      expect(t.assets).toEqual([]);
      expect(t.sourceHash).toMatch(/^[a-f0-9]{64}$/);
    }
  });

  it('wire every step to pictures, mouth cards, a worksheet and a game that exist', () => {
    for (const t of templates) {
      const [warmUp, build, dictation, read, game] = t.activities;
      expect(warmUp.sounds.length).toBeGreaterThan(0);
      for (const id of warmUp.sounds) expect(sounds, `${t.id}: ${id}`).toContain(id);
      for (const id of [...warmUp.cardIds, ...build.cardIds]) expect(pictures, `${t.id}: ${id}`).toContain(id);
      expect(build.cardIds.length).toBeGreaterThan(1);
      expect(worksheets).toContain(read.worksheet);
      const { id, option } = parseLessonGame(game.game);
      if (id === 'ladder') expect(CHAINS.map((c) => c.id)).toContain(option);
      if (id === 'bingo') expect(DECKS.map((d) => d.id)).toContain(option);
      expect(dictation.boxes).toBeGreaterThanOrEqual(2);
    }
  });

  it('give each build step every tile its words need, and boxes for its longest word', () => {
    for (const lesson of STARTER_LESSONS.filter((l) => l.build.words)) {
      const build = templates.find((t) => t.id === `ready-${lesson.id}`).activities[1];
      expect(build.boxes).toBe(Math.max(...lesson.build.words.map((w) => w.split(' ').length)));
      expect(build.targets.split('\n')).toEqual(lesson.build.words.map((w) => w.replaceAll(' ', '')));
      for (const word of lesson.build.words) {
        const bank = build.letters.split(' ');
        for (const tile of word.split(' ')) { const at = bank.indexOf(tile); expect(at, `${lesson.id}: ${word}`).toBeGreaterThanOrEqual(0); bank.splice(at, 1); }
      }
    }
    expect(tileBank(['b o b', 'c a t'])).toBe('b b o c a t');
  });

  it('keep the private words, worksheet and game out of what the student gets', () => {
    for (const t of templates) for (const a of t.activities) {
      const shared = studentProjection(a);
      expect(Object.keys(shared).sort()).toEqual(['assetIds', 'boxes', 'cardIds', 'letters', 'type']);
    }
  });

  it('list after the cloud templates, and still list when the cloud fails', async () => {
    const cloud = { list: vi.fn(async () => [{ id: 'starter-short-a-amstp-v2', title: 'Short a practice' }]), get: vi.fn(async () => null), image: vi.fn() };
    const listed = await withStarterLessons(cloud).list();
    expect(listed[0].id).toBe('starter-short-a-amstp-v2');
    expect(listed.slice(1).map((t) => t.order)).toEqual(templates.map((_, i) => i + 1));
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    cloud.list.mockRejectedValueOnce(new Error('down'));
    expect(await withStarterLessons(cloud).list()).toHaveLength(templates.length);
    expect(await withStarterLessons(null).list()).toHaveLength(templates.length);
    warn.mockRestore();
  });

  it('make one private copy per tutor that keeps the lesson helpers', async () => {
    const wrapped = withStarterLessons(null);
    const { lessons } = memoryLessons({ templates: wrapped, ownerExists: async () => true });
    const template = await wrapped.get('ready-digraphs-sh-ch-th');
    const copy = await lessons.createFromTemplate('owner-a', template);
    expect(copy.title).toBe(template.title);
    expect(copy.activities[0].sounds).toEqual(['sh', 'ch', 'th-unvoiced']);
    expect(copy.activities[3].worksheet).toBe('digraphs');
    expect(copy.activities[4].game).toBe('ladder:ship');
    expect((await lessons.createFromTemplate('owner-a', template)).id).toBe(copy.id);
    expect(await wrapped.get('ready-nope')).toBeNull();
    expect(await wrapped.image('ready-short-a', 'x')).toBeNull();
  });
});
