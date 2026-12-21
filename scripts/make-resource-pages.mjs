// Draws every page of each free PDF on /resources as a picture, for the preview reader that opens
// when a visitor taps a resource's picture (src/site/ResourceReader.jsx). Showing pictures instead
// of the PDF itself means no PDF library is downloaded and a page appears at once on any device.
// Each page is drawn from the real PDF (public/resources/<id>.pdf) with pdf.js in a headless
// browser, so the preview always matches the download, and saved as
//   public/resources/pages/<id>-<page>-<width>.webp
// at 800 px wide (a laptop) and 1600 px (sharp screens and zooming in). Run after the PDFs change:
//   node scripts/make-resource-pages.mjs [--browser msedge] [--only <id>]
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import { FREE_RESOURCES } from '../shared/freeResources.js';
import { RESOURCE_PAGE_WIDTHS } from '../shared/resourcePages.js';

const args = process.argv.slice(2);
const browserChannel = args.includes('--browser') ? args[args.indexOf('--browser') + 1] : undefined;
const only = args.includes('--only') ? args[args.indexOf('--only') + 1] : null;
const root = fileURLToPath(new URL('../', import.meta.url));
const out = join(root, 'public/resources/pages');
mkdirSync(out, { recursive: true });

// A made-up local address serves pdf.js and the PDFs to the headless page; nothing goes online.
const HOST = 'http://pages.local';
const files = {
  '/pdf.mjs': [join(root, 'node_modules/pdfjs-dist/build/pdf.min.mjs'), 'text/javascript'],
  '/pdf.worker.mjs': [join(root, 'node_modules/pdfjs-dist/build/pdf.worker.min.mjs'), 'text/javascript'],
};
const pdfs = FREE_RESOURCES.filter((r) => r.kind === 'pdf' && (!only || r.id === only));
for (const { id } of pdfs) files[`/${id}.pdf`] = [join(root, 'public/resources', `${id}.pdf`), 'application/pdf'];

const browser = await chromium.launch({ channel: browserChannel, headless: true });
try {
  const tab = await browser.newPage();
  await tab.route(`${HOST}/**`, (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path === '/') return route.fulfill({ status: 200, contentType: 'text/html', body: '<!doctype html><title>pages</title>' });
    const file = files[path];
    if (!file) return route.fulfill({ status: 404, body: '' });
    return route.fulfill({ status: 200, contentType: file[1], body: readFileSync(file[0]) });
  });
  await tab.goto(`${HOST}/`);
  for (const resource of pdfs) {
    const pages = await tab.evaluate(async ({ host, id, widths }) => {
      const pdfjs = await import(`${host}/pdf.mjs`);
      pdfjs.GlobalWorkerOptions.workerSrc = `${host}/pdf.worker.mjs`;
      const doc = await pdfjs.getDocument({ url: `${host}/${id}.pdf`, isEvalSupported: false }).promise;
      const result = [];
      for (let n = 1; n <= doc.numPages; n += 1) {
        const page = await doc.getPage(n);
        const base = page.getViewport({ scale: 1 });
        const sizes = {};
        for (const width of widths) {
          const viewport = page.getViewport({ scale: width / base.width });
          const canvas = Object.assign(document.createElement('canvas'), { width: Math.round(viewport.width), height: Math.round(viewport.height) });
          const context = canvas.getContext('2d');
          context.fillStyle = '#fff';
          context.fillRect(0, 0, canvas.width, canvas.height);
          await page.render({ canvasContext: context, canvas, viewport }).promise;
          sizes[width] = { webp: canvas.toDataURL('image/webp', 0.86).split(',')[1], height: canvas.height };
        }
        result.push(sizes);
      }
      return result;
    }, { host: HOST, id: resource.id, widths: RESOURCE_PAGE_WIDTHS });
    if (pages.length !== resource.pages) throw new Error(`${resource.id}: PDF has ${pages.length} pages, catalog says ${resource.pages}`);
    pages.forEach((sizes, i) => {
      for (const [width, { webp }] of Object.entries(sizes)) writeFileSync(join(out, `${resource.id}-${i + 1}-${width}.webp`), Buffer.from(webp, 'base64'));
    });
    console.log(`${resource.id}: ${pages.length} pages`);
  }
} finally {
  await browser.close();
}
