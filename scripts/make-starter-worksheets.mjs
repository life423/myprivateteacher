// Draws the starter worksheets every tutor gets in the worksheet library: print-quality letter
// pages (8.5 x 11 in at 150 dpi, 1275 x 1650 px) in server/starterWorksheets/pages, and each
// worksheet as one PDF in public/starter-worksheets.
// The words and layouts are our own. Run: node scripts/make-starter-worksheets.mjs [--browser msedge]
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import { STARTER_WORKSHEETS } from '../server/starterWorksheets/catalog.js';

const args = process.argv.slice(2);
const browserChannel = args.includes('--browser') ? args[args.indexOf('--browser') + 1] : undefined;
const root = fileURLToPath(new URL('../', import.meta.url));
const out = join(root, 'server/starterWorksheets/pages');
mkdirSync(out, { recursive: true });
const pdfs = join(root, 'public/starter-worksheets'); // served as /starter-worksheets/<id>.pdf
mkdirSync(pdfs, { recursive: true });
const font = readFileSync(join(root, 'node_modules/@fontsource-variable/lexend/files/lexend-latin-wght-normal.woff2')).toString('base64');

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
const boxes = (n, size = 64) => `<span class="boxes">${`<span class="box" style="width:${size}px;height:${size}px"></span>`.repeat(n)}</span>`;
const line = (width = '100%') => `<span class="line" style="width:${width}"></span>`;
const gap = (text) => esc(text).replace(/_+/g, '<span class="blank"></span>');

// Each layout returns the page body.
const LAYOUTS = {
  build: ({ words }) => `<ol class="rows">${words.map((w) => `<li><span class="word">${esc(w)}</span>${boxes([...w].length)}${line('190px')}</li>`).join('')}</ol>`,
  circle: ({ rows }) => `<ol class="rows">${rows.map((r) => `<li class="choices">${r.map((w) => `<span class="choice">${esc(w)}</span>`).join('')}</li>`).join('')}</ol>`,
  sort: (p) => { const { heads, bank } = p; return `<div class="bank">${bank.map((w) => `<span>${esc(w)}</span>`).join('')}</div>
    <div class="columns" style="grid-template-columns:repeat(${heads.length},1fr)">${heads.map((h) => `<div class="column"><div class="head">${esc(h)}</div>${line().repeat(p.lines || 7)}</div>`).join('')}</div>`; },
  fill: ({ bank, items }) => `${bank ? `<div class="bank small">${bank.map((w) => `<span>${esc(w)}</span>`).join('')}</div>` : ''}
    <ol class="rows two">${items.map((it) => `<li><span class="word">${gap(it)}</span></li>`).join('')}</ol>`,
  soundBoxes: ({ count, rows }) => `<ol class="rows">${Array.from({ length: rows }, () => `<li>${boxes(count, 80)}</li>`).join('')}</ol>`,
  trace: ({ words }) => `<ol class="rows trace">${words.map((w) => `<li><span class="word">${esc(w)}</span><span class="traced">${esc(w)}</span>${line('230px')}</li>`).join('')}</ol>`,
  ladder: ({ start, end, steps }) => `<div class="ladder">
    <div class="rung given">${esc(start)}</div>
    ${steps.map((s) => `<div class="hint">${esc(s)}</div><div class="rung"></div>`).join('')}
    <div class="end">You made <b>${esc(end)}</b>!</div></div>`,
};

const html = (sections) => `<!doctype html><html><head><meta charset="utf-8"><style>
@font-face { font-family: Lexend; src: url(data:font/woff2;base64,${font}) format('woff2'); font-weight: 100 900; }
* { box-sizing: border-box; }
html, body { margin: 0; }
@page { size: letter; margin: 0; }
.sheet { break-after: page; overflow: hidden; }
.sheet { width: 850px; height: 1100px; padding: 54px 62px 40px; font-family: Lexend, sans-serif; color: #0f172a; background: #fff; display: flex; flex-direction: column; }
header { display: flex; justify-content: space-between; align-items: flex-end; border-bottom: 3px solid #0f172a; padding-bottom: 12px; }
.tag { font-size: 14px; font-weight: 700; letter-spacing: .12em; text-transform: uppercase; color: #6d28d9; }
h1 { margin: 4px 0 0; font-size: 38px; line-height: 1.1; font-weight: 800; letter-spacing: -.01em; }
.who { display: grid; gap: 14px; font-size: 16px; color: #334155; text-align: left; }
.who span { display: inline-block; width: 170px; border-bottom: 1.5px solid #64748b; margin-left: 6px; }
.task { margin: 22px 0 18px; font-size: 21px; line-height: 1.45; color: #1e293b; }
.task b { color: #0f172a; }
main { flex: 1; }
.rows { margin: 0; padding: 0; list-style: none; counter-reset: row; display: grid; gap: 22px; }
.rows li { counter-increment: row; display: flex; align-items: center; gap: 34px; font-size: 40px; min-height: 64px; }
.rows li::before { content: counter(row) "."; width: 34px; font-size: 20px; color: #64748b; font-weight: 600; }
.rows.two { grid-template-columns: 1fr 1fr; gap: 58px 40px; }
.word { min-width: 150px; font-weight: 600; letter-spacing: .02em; }
.boxes { display: inline-flex; gap: 10px; }
.box { display: inline-block; border: 2.5px solid #334155; border-radius: 10px; }
.line { display: inline-block; height: 2px; background: #64748b; align-self: flex-end; margin-bottom: 10px; }
.blank { display: inline-block; width: 74px; border-bottom: 2.5px solid #334155; margin: 0 4px; height: 1em; vertical-align: -6px; }
.choices { gap: 26px !important; }
.choice { min-width: 150px; padding: 6px 22px; border: 2px dashed #cbd5e1; border-radius: 40px; text-align: center; font-weight: 600; }
.bank { display: flex; flex-wrap: wrap; justify-content: center; gap: 12px 18px; padding: 18px 22px; border: 2.5px solid #0f172a; border-radius: 18px; font-size: 32px; font-weight: 600; margin-bottom: 30px; }
.bank.small { font-size: 30px; gap: 10px 30px; }
.columns { display: grid; gap: 18px; }
.column { border: 2px solid #94a3b8; border-radius: 16px; padding: 14px 16px 22px; display: flex; flex-direction: column; gap: 46px; }
.column .head { font-size: 34px; font-weight: 800; text-align: center; padding-bottom: 8px; border-bottom: 2px solid #94a3b8; }
.column .line { width: 100%; margin: 0; }
.trace { gap: 12px; }
.trace li { gap: 40px; min-height: 58px; }
.traced { min-width: 190px; font-size: 52px; font-weight: 600; color: transparent; -webkit-text-stroke: 1.5px #94a3b8; letter-spacing: .04em; }
.ladder { display: flex; flex-direction: column; align-items: center; gap: 5px; font-size: 34px; }
.rung { width: 320px; min-height: 60px; border: 3px solid #334155; border-radius: 14px; display: flex; align-items: center; justify-content: center; font-weight: 700; }
.rung .line { margin: 0 0 -18px; }
.rung.given { background: #f5f3ff; border-color: #6d28d9; }
.hint { font-size: 18px; color: #475569; font-weight: 600; }
.hint::before { content: "\\2193  "; }
.end { margin-top: 18px; font-size: 24px; color: #334155; }
footer { display: flex; justify-content: space-between; font-size: 13px; color: #94a3b8; border-top: 1px solid #e2e8f0; padding-top: 10px; }
</style></head><body>${sections}</body></html>`;

const sheetPage = (sheet, p, n, total) => `<section class="sheet">
<header><div><div class="tag">${esc(sheet.skill)}</div><h1>${esc(p.heading)}</h1></div>
<div class="who"><div>Name<span></span></div><div>Date<span></span></div></div></header>
<p class="task">${p.task}</p>
<main>${LAYOUTS[p.layout](p)}</main>
<footer><span>My Private Teacher · Starter worksheet</span><span>${total > 1 ? `Page ${n} of ${total}` : ''}</span></footer>
</section>`;

const browser = await chromium.launch({ channel: browserChannel });
try {
  const tab = await browser.newPage({ viewport: { width: 850, height: 1100 }, deviceScaleFactor: 1.5 });
  for (const sheet of STARTER_WORKSHEETS) {
    for (const [i, p] of sheet.pages.entries()) {
      await tab.setContent(html(sheetPage(sheet, p, i + 1, sheet.pages.length)), { waitUntil: 'load' });
      await tab.evaluate(() => document.fonts.ready);
      const file = join(out, `${sheet.id}-${i + 1}.png`);
      writeFileSync(file, await tab.screenshot({ type: 'png' }));
      console.log(file);
    }
    // The same pages as one real PDF, Letter size, to print or keep.
    await tab.setContent(html(sheet.pages.map((p, i) => sheetPage(sheet, p, i + 1, sheet.pages.length)).join('')), { waitUntil: 'load' });
    await tab.evaluate(() => document.fonts.ready);
    const pdf = join(pdfs, `${sheet.id}.pdf`);
    writeFileSync(pdf, await tab.pdf({ format: 'Letter', scale: 816 / 850, printBackground: true, margin: { top: 0, right: 0, bottom: 0, left: 0 } }));
    console.log(pdf);
  }
} finally {
  await browser.close();
}
