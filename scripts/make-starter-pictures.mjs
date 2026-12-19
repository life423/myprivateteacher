// Draws the sound pictures every tutor gets in the picture library: one 480 x 480 card per word
// in server/starterPictures/pictures, a line picture on a white card like the home page's ship
// and fish. Run: node scripts/make-starter-pictures.mjs [--browser msedge] [--sheet out.png]
// --sheet also saves every card on one page, to check the drawings by eye.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import { PICTURE_COLORS, SOUND_PICTURE_SETS } from '../server/starterPictures/catalog.js';
import { iconMarkup } from '../server/starterPictures/icons.js';
import { PICTURE_SIZE, soundPictureId } from '../server/starterPictures/index.js';

const args = process.argv.slice(2);
const option = (name) => (args.includes(name) ? args[args.indexOf(name) + 1] : undefined);
const root = fileURLToPath(new URL('../', import.meta.url));
const out = join(root, 'server/starterPictures/pictures');
mkdirSync(out, { recursive: true });

const S = PICTURE_SIZE;
const card = (item) => `<div class="card" id="${soundPictureId(item.word)}">
  <svg viewBox="0 0 24 24" fill="none" stroke="${PICTURE_COLORS[item.color]}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${iconMarkup(item.icon)}</svg>
  <span class="label">${item.word}</span></div>`;
const cards = SOUND_PICTURE_SETS.flatMap((set) => set.cards);
const html = (labels) => `<!doctype html><style>
  body { margin: 0; background: transparent; display: flex; flex-wrap: wrap; gap: 16px; padding: 16px; width: ${labels ? 8 * (S + 16) : S + 32}px; font: 600 28px system-ui; }
  .card { position: relative; width: ${S}px; height: ${S}px; box-sizing: border-box; background: #fff; border: 4px solid #e2e8f0; border-radius: 56px; display: flex; align-items: center; justify-content: center; }
  .card svg { width: ${Math.round(S * 0.64)}px; height: ${Math.round(S * 0.64)}px; }
  .label { display: ${labels ? 'block' : 'none'}; position: absolute; bottom: 6px; color: #334155; }
</style>${cards.map(card).join('')}`;

const browser = await chromium.launch({ channel: option('--browser') });
try {
  const tab = await browser.newPage({ viewport: { width: S + 32, height: S + 32 }, deviceScaleFactor: 1 });
  await tab.setContent(html(false));
  for (const item of cards) {
    const id = soundPictureId(item.word);
    writeFileSync(join(out, `${id}.png`), await tab.locator(`#${id}`).screenshot({ type: 'png', omitBackground: true }));
  }
  console.log(`Drew ${cards.length} sound pictures in ${out}`);
  if (option('--sheet')) {
    await tab.setViewportSize({ width: 8 * (S + 16) + 32, height: 1000 });
    await tab.setContent(html(true));
    await tab.screenshot({ path: option('--sheet'), fullPage: true });
  }
} finally {
  await browser.close();
}
