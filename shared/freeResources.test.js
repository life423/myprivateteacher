import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { PDFDocument } from 'pdf-lib';
import { FREE_RESOURCES, NONSENSE_WORDS, RESOURCE_CATEGORIES } from './freeResources.js';
import { pageFor } from './seo.js';

describe('free resources', () => {
  it('has a PDF and a preview picture for every card, with the pages and fields the card promises', async () => {
    for (const resource of FREE_RESOURCES) {
      const base = new URL(`../public/resources/${resource.id}`, import.meta.url);
      expect(existsSync(new URL(`${base.href}.webp`)), resource.id).toBe(true);
      const pdf = await PDFDocument.load(readFileSync(new URL(`${base.href}.pdf`)));
      expect(pdf.getPageCount(), resource.id).toBe(resource.pages);
      expect(pdf.getTitle()).toContain(resource.title);
      expect(pdf.getForm().getFields().length, resource.id).toBeGreaterThan(0);
    }
  });

  it('lists the resources page and each of its tabs as public pages, every resource in a tab', () => {
    expect(pageFor('/resources').kind).toBe('public');
    for (const category of RESOURCE_CATEGORIES) {
      expect(pageFor(`/resources/${category.id}`).kind).toBe('public');
      expect(FREE_RESOURCES.some((r) => r.category === category.id), category.id).toBe(true);
    }
    for (const resource of FREE_RESOURCES) expect(RESOURCE_CATEGORIES.map((c) => c.id), resource.id).toContain(resource.category);
    expect(pageFor('/resources/not-a-tab').kind).toBe('missing');
  });

  it('keeps the nonsense word lists at 20 different words each', () => {
    const all = NONSENSE_WORDS.flatMap((list) => list.words);
    for (const list of NONSENSE_WORDS) expect(list.words, list.pattern).toHaveLength(20);
    expect(new Set(all).size).toBe(all.length);
  });
});
