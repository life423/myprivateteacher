// After `vite build`: renders each public page to HTML (src/prerender.jsx, built for Node) and
// writes dist/prerendered/<page>.html with that page's title, description, canonical address and
// structured data, plus dist/sitemap.xml. The server sends these to visitors and crawlers.
import { build } from 'vite';
import Beasties from 'beasties';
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
// Pages the app will draw fresh instead of taking over: a summary, or a page that differs each time.
const drawnFresh = new Set();
const pages = await renderAll((pagePath, error) => {
  drawnFresh.add(pagePath);
  console.log(`Prerender: ${pagePath} uses its summary (${error.message.split('\n')[0]})`);
}, (pagePath) => {
  drawnFresh.add(pagePath);
  console.log(`Prerender: ${pagePath} differs on each render, so it keeps the full stylesheet`);
});
const manifest = JSON.parse(await readFile(path.join(dist, '.vite', 'manifest.json'), 'utf8'));
const sources = pageSources(await readFile(path.join(root, 'src', 'prerender.jsx'), 'utf8'));
// The text font is otherwise found only once the stylesheet arrives: fetch its Latin file
// with the stylesheet (the other subsets only download for text that needs them).
const latinFont = Object.values(manifest).flatMap((chunk) => chunk.assets || []).find((file) => /\/lexend-latin-wght-normal-[^/]+\.woff2$/.test(file));
if (!latinFont) throw new Error('Prerender: the Lexend font is missing from the build.');
const entry = Object.values(manifest).find((chunk) => chunk.isEntry);
const appCss = entry?.css || [];
if (appCss.length !== 1) throw new Error(`Prerender: expected the app to have one stylesheet, found ${appCss.length}.`);
const fontFaces = (await readFile(path.join(dist, appCss[0]), 'utf8')).match(/@font-face\s*{[^}]*}/g)?.join('') || '';
if (!fontFaces.includes(latinFont)) throw new Error('Prerender: the Lexend faces are missing from the app stylesheet.');
// Only the rules each page uses go inline in its head, so nothing blocks its first paint. The
// full stylesheet is preloaded and src/main.jsx applies it (our Content-Security-Policy rules
// out the usual inline onload swap). Beasties keeps a font face only if the same sheet's rules
// use it by name, so the Lexend faces are added here.
const beasties = new Beasties({ path: dist, publicPath: '/', preload: 'body', pruneSource: false, reduceInlineStyles: false, fonts: false, logLevel: 'warn' });
await mkdir(path.join(dist, 'prerendered'), { recursive: true });
for (const [pagePath, body] of Object.entries(pages)) {
  const hints = [
    `<link rel="preload" href="/${latinFont}" as="font" type="font/woff2" crossorigin>`,
    `<link rel="preload" as="style" crossorigin href="/${appCss[0]}" fetchpriority="low" data-app-css>`,
    // The page's own code, and the code it imports, download with the app's instead of after it.
    ...pageCode(sources[pagePath]).map((file) => `<link rel="modulepreload" crossorigin href="/${file}">`),
  ];
  // Beasties only works out the rules; the page keeps its own markup byte for byte (Beasties
  // would re-serialise it), with the stylesheet link swapped for those rules.
  let html = pageHtml(shell, pageFor(pagePath), body);
  if (drawnFresh.has(pagePath)) {
    // The app draws over this HTML with different markup, so it needs the full stylesheet up front.
    html = html.replace('</head>', `  ${hints.filter((hint) => !hint.includes('data-app-css')).join('\n    ')}\n  </head>`);
    await writeFile(path.join(dist, 'prerendered', `${prerenderedFile(pagePath)}.html`), html);
    continue;
  }
  const critical = [...(await beasties.process(html)).matchAll(/<style>([\s\S]*?)<\/style>/g)].map((m) => m[1]).join('');
  const link = html.match(/\s*<link rel="stylesheet"[^>]*>/g);
  if (!critical || link?.length !== 1) throw new Error(`Prerender: ${pagePath} needs one app stylesheet and its page rules.`);
  html = html.replace(link[0], '').replace('</head>', `  <style>${critical}${fontFaces}</style>\n    ${hints.join('\n    ')}\n  </head>`);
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

// A page's chunk and every chunk it imports, leaving out those the app already loads.
function pageCode(source) {
  const inShell = new Set();
  const collect = (key, into) => {
    const chunk = manifest[key];
    if (!chunk || into.has(chunk.file)) return;
    into.add(chunk.file);
    (chunk.imports || []).forEach((next) => collect(next, into));
  };
  collect(Object.keys(manifest).find((key) => manifest[key].isEntry), inShell);
  const files = new Set();
  collect(source, files);
  return [...files].filter((file) => !inShell.has(file));
}
