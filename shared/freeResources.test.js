import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { PDFDocument } from 'pdf-lib';
import { FREE_RESOURCES } from './freeResources.js';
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

  it('lists the resources page as a public page for search engines', () => {
    expect(pageFor('/resources').kind).toBe('public');
  });
});
