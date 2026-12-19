import { describe, expect, it } from 'vitest';
import { documentPages, pageOf, worksheetDocuments } from './worksheetPages.js';

describe('worksheet pages', () => {
  it('reads the PDF and page from a page title', () => {
    expect(pageOf('Short a (Page 12)')).toEqual({ doc: 'Short a', n: 12 });
    expect(pageOf('photo.jpg')).toEqual({ doc: 'photo.jpg', n: 0 });
  });
  it('keeps one PDF together, in page order', () => {
    const pictures = [
      { id: 'a2', material: 'worksheet', title: 'A (Page 2)' },
      { id: 'b1', material: 'worksheet', title: 'B (Page 1)' },
      { id: 'a10', material: 'worksheet', title: 'A (Page 10)' },
      { id: 'a1', material: 'worksheet', title: 'A (Page 1)' },
      { id: 'p', title: 'A (Page 3)' },
    ];
    expect(documentPages(pictures, 'a10').map(p => p.id)).toEqual(['a1', 'a2', 'a10']);
    expect(documentPages(pictures, 'p')).toEqual([]);
  });
  it('lists each PDF once, with its pages, and never mixes a starter with an upload of the same name', () => {
    const pictures = [
      { id: 'a2', material: 'worksheet', title: 'A (Page 2)' },
      { id: 'p', title: 'photo' },
      { id: 'a1', material: 'worksheet', title: 'A (Page 1)' },
      { id: 's1', material: 'worksheet', title: 'A (Page 1)', library: 'starter-a-1' },
      { id: 'one', material: 'worksheet', title: 'Single sheet.png' },
    ];
    expect(worksheetDocuments(pictures).map(d => [d.name, d.pages.map(p => p.id)])).toEqual([
      ['A', ['a1', 'a2']], ['photo', ['p']], ['A', ['s1']], ['Single sheet.png', ['one']],
    ]);
  });
});
