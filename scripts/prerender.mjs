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
const manifest = JSON.parse(await readFile(path.join(dist, '.vite', 'manifest.json'), 'utf8'));
const sources = pageSources(await readFile(path.join(root, 'src', 'prerender.jsx'), 'utf8'));
// The text font is otherwise found only once the stylesheet arrives: fetch its Latin file
// with the stylesheet (the other subsets only download for text that needs them).
const latinFont = Object.values(manifest).flatMap((chunk) => chunk.assets || []).find((file) => /\/lexend-latin-wght-normal-[^/]+\.woff2$/.test(file));
if (!latinFont) throw new Error('Prerender: the Lexend font is missing from the build.');
await mkdir(path.join(dist, 'prerendered'), { recursive: true });
for (const [pagePath, body] of Object.entries(pages)) {
  const page = manifest[sources[pagePath]];
  const hints = [
    `<link rel="preload" href="/${latinFont}" as="font" type="font/woff2" crossorigin>`,
    // The page's own code starts downloading with the app's, instead of after it.
    ...(page ? [`<link rel="modulepreload" crossorigin href="/${page.file}">`] : []),
  ];
  const html = pageHtml(shell, pageFor(pagePath), body).replace('</head>', `  ${hints.join('\n    ')}\n  </head>`);
  await writeFile(path.join(dist, 'prerendered', `${prerenderedFile(pagePath)}.html`), html);
}
await writeFile(path.join(dist, 'sitemap.xml'), sitemapXml(undefined, new Date().toISOString().slice(0, 10)));
await rm(out, { recursive: true, force: true });
await rm(path.join(dist, '.vite'), { recursive: true, force: true });
console.log(`Prerendered ${Object.keys(pages).length} public pages and the sitemap.`);

// { page path: its source file } from the PAGES table in src/prerender.jsx.
function pageSources(code) {
  const found = Object.fromEntries([...code.matchAll(/'(\/[^']*)': \(\) => import\('\.\/([^']+)'\)/g)].map(([, page, file]) => [page, `src/${file}`]));
  if (Object.keys(found).length !== Object.keys(pages).length) throw new Error('Prerender: could not match every page in src/prerender.jsx to its file.');
  return found;
}
