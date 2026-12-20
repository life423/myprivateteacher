import { describe, expect, it } from 'vitest';
import { PUBLIC_PAGES, headTags, pageFor } from './seo.js';
import { FOUNDER } from './founder.js';

const ldOf = (path) => [...headTags(pageFor(path)).matchAll(/<script type='application\/ld\+json'>(.*?)<\/script>/g)].map((m) => JSON.parse(m[1]));

describe('search snippets', () => {
  it('keeps every public title and description a length Google shows whole', () => {
    for (const page of PUBLIC_PAGES) {
      expect(page.title.length, page.path).toBeLessThanOrEqual(80);
      expect(page.description.length, page.path).toBeLessThanOrEqual(200);
      expect(page.description.length, page.path).toBeGreaterThanOrEqual(70);
    }
  });

  it('describes the founder and her credentials on the About page', () => {
    const person = ldOf('/about').find((data) => data['@type'] === 'Person');
    expect(person.name).toBe(FOUNDER.name);
    expect(person.hasCredential.map((c) => c.alternateName)).toEqual(expect.arrayContaining(['LDT', 'CALT', 'QI']));
    expect(person.memberOf.map((o) => o.alternateName)).toEqual(['ALTA', 'IDA']);
    expect(ldOf('/about').find((data) => data['@type'] === 'AboutPage').mainEntity['@id']).toBe(person['@id']);
  });

  it('names the founder on the home page organization', () => {
    const org = ldOf('/').find((data) => data['@type'] === 'Organization');
    expect(org.founder['@id']).toBe('https://myprivateteacher.com/about#founder');
  });
});
