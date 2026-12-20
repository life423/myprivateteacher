// Takes the card pictures for the free online tools on /resources (kind 'tool' in
// shared/freeResources.js): the top of each tool's panel, as public/resources/<id>.webp at the
// same 680 x 880 size as the PDF previews.
// Run against a built site that is serving: node scripts/make-tool-previews.mjs --url http://localhost:8791 [--browser chrome]
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import { FREE_RESOURCES } from '../shared/freeResources.js';

const args = process.argv.slice(2);
const url = args.includes('--url') ? args[args.indexOf('--url') + 1] : 'http://localhost:8791';
const channel = args.includes('--browser') ? args[args.indexOf('--browser') + 1] : undefined;

// Some numbers in each tool, so the picture shows it working.
const FILL = {
  'reading-fluency-calculator': [['#fl-words', '104'], ['#fl-errors', '4']],
};

// Where the picture starts, when the top of the panel isn't the best part: the words, the score.
const FROM = {
  'reading-fluency-calculator': 'label[for="fl-words"]',
  'nonsense-word-generator': '[aria-live]',
  'tutoring-rate-calculator': 'label[for="rt-length"]',
};

const browser = await chromium.launch({ channel });
try {
  // 425 x 550 css px at 1.6x is 680 x 880: a phone-width panel, like a page of a PDF.
  const page = await browser.newPage({ viewport: { width: 457, height: 900 }, deviceScaleFactor: 1.6 });
  for (const tool of FREE_RESOURCES.filter((r) => r.kind === 'tool')) {
    await page.goto(url + tool.path, { waitUntil: 'networkidle' });
    for (const [selector, value] of FILL[tool.id] ?? []) await page.fill(selector, value);
    // No site header over the panel, and no focus ring left from filling in.
    await page.addStyleTag({ content: 'body > div > header, header.sticky, [class*="sticky"] { display: none !important; }' });
    await page.evaluate(() => document.activeElement?.blur());
    const panel = page.locator('[data-tool-panel]');
    const from = FROM[tool.id] ?? '[data-tool-panel]';
    await page.evaluate((selector) => window.scrollTo(0, document.querySelector(selector).getBoundingClientRect().top + window.scrollY - 40), from);
    const box = await panel.boundingBox();
    const top = FROM[tool.id] ? (await page.locator(from).first().boundingBox()).y - 12 : box.y;
    const png = await page.screenshot({ clip: { x: box.x, y: Math.max(top, box.y), width: 425, height: 550 } });
    const webp = await page.evaluate(async (b64) => {
      const img = new Image();
      img.src = `data:image/png;base64,${b64}`;
      await img.decode();
      const canvas = Object.assign(document.createElement('canvas'), { width: 680, height: 880 });
      canvas.getContext('2d').drawImage(img, 0, 0, 680, 880);
      return canvas.toDataURL('image/webp', 0.85).split(',')[1];
    }, png.toString('base64'));
    writeFileSync(fileURLToPath(new URL(`../public/resources/${tool.id}.webp`, import.meta.url)), Buffer.from(webp, 'base64'));
    console.log(tool.id);
  }
} finally {
  await browser.close();
}
