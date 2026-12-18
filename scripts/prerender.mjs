// After `vite build`: renders each public page to HTML (src/prerender.jsx, built for Node) and
// writes dist/prerendered/<page>.html with that page's title, description, canonical address and
// structured data, plus dist/sitemap.xml. The server sends these to visitors and crawlers.
import { build } from 'vite';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';
import { pageFor, pageHtml, sitemapXml } from '../shared/seo.js';

const root = fileURLToPath(new URL('..', import.meta.url));
const dist = path.join(root, 'dist');
const out = path.join(root, 'node_modules', '.prerender');

export const prerenderedFile = (pagePath) => (pagePath === '/' ? 'index' : pagePath.slice(1).replace(/\//g, '_'));

await rm(out, { recursive: true, force: true });
await build({ root, logLevel: 'warn', build: { ssr: 'src/prerender.jsx', outDir: out, emptyOutDir: true, copyPublicDir: false } });
const { renderAll } = await import(pathToFileURL(path.join(out, 'prerender.js')).href);

const shell = await readFile(path.join(dist, 'index.html'), 'utf8');
const pages = await renderAll((pagePath, error) => console.log(`Prerender: ${pagePath} uses its summary (${error.message.split('\n')[0]})`));
await mkdir(path.join(dist, 'prerendered'), { recursive: true });
for (const [pagePath, body] of Object.entries(pages)) {
  await writeFile(path.join(dist, 'prerendered', `${prerenderedFile(pagePath)}.html`), pageHtml(shell, pageFor(pagePath), body));
}
await writeFile(path.join(dist, 'sitemap.xml'), sitemapXml(undefined, new Date().toISOString().slice(0, 10)));
await rm(out, { recursive: true, force: true });
console.log(`Prerendered ${Object.keys(pages).length} public pages and the sitemap.`);
