// Makes the 1200x630 link-preview pictures (og:image) from the built site:
//   public/og-site.jpg   the site-wide default
//   public/og-games.jpg  the free games page
// Run: npm run build && node scripts/make-share-images.mjs [--browser msedge] [--peek DIR]
import http from 'node:http';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import { createApp } from '../server/index.js';

const args = process.argv.slice(2);
const option = (name) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : undefined; };
const root = fileURLToPath(new URL('../', import.meta.url));
const peek = option('--peek');
const app = createApp({ library: { list: async () => [], image: async () => null }, words: { bank: async () => ({ levels: [], words: {} }) } });
const server = http.createServer(app);
await new Promise((done) => server.listen(0, '127.0.0.1', done));
const base = `http://127.0.0.1:${server.address().port}`;
const browser = await chromium.launch({ channel: option('--browser') });
try {
  // Built from the live games page so the cards, fonts and colours are the site's own.
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 1 });
  await page.goto(`${base}/games`, { waitUntil: 'networkidle' });
  if (peek) await page.screenshot({ path: join(peek, 'games-page.png'), fullPage: true });
  const compose = (kind) => page.evaluate((kind) => {
    const cards = [...document.querySelectorAll('main ul > li article')].slice(0, 4).map((card) => {
      const art = card.firstElementChild.cloneNode(true);
      art.querySelectorAll('span.absolute').forEach((badge) => badge.remove()); // the NEW badge
      return { art, name: card.querySelector('h2').textContent };
    });
    const logo = document.querySelector('header a').cloneNode(true);
    const font = getComputedStyle(document.querySelector('h1')).fontFamily;
    document.body.innerHTML = '';
    document.documentElement.style.background = '#fff';
    const frame = document.createElement('div');
    frame.style.cssText = `width:1200px;height:630px;overflow:hidden;position:relative;box-sizing:border-box;padding:48px 56px;background:linear-gradient(160deg,#f3efff 0%,#fcfbfe 55%,#fff8e1 100%);font-family:${font};display:flex;flex-direction:column`;
    logo.style.cssText += ';transform:scale(1.35);transform-origin:left top;pointer-events:none';
    const top = document.createElement('div');
    top.style.cssText = 'height:58px';
    top.append(logo);
    const title = document.createElement('h1');
    const line = document.createElement('p');
    title.style.cssText = 'margin:18px 0 0;font-size:62px;line-height:1.04;font-weight:800;letter-spacing:-0.02em;color:#0f172a';
    line.style.cssText = 'margin:14px 0 0;font-size:27px;line-height:1.3;color:#475569;font-weight:500';
    const mark = (text) => `<span style="background:linear-gradient(transparent 58%,#fde68a 58%);padding:0 4px">${text}</span>`;
    if (kind === 'games') {
      title.innerHTML = `Free reading &amp; ${mark('phonics games')}`;
      line.textContent = 'Play free on any phone, tablet or computer. No sign-up, no ads.';
    } else {
      title.innerHTML = `Teach the sounds. ${mark('Build the word.')}`;
      line.textContent = 'A live lesson space for dyslexia tutors and their students.';
    }
    const row = document.createElement('div');
    row.style.cssText = 'margin-top:auto;padding-top:24px;display:grid;grid-template-columns:repeat(4,1fr);gap:18px';
    for (const { art, name } of cards) {
      const tile = document.createElement('div');
      tile.style.cssText = 'border-radius:22px;overflow:hidden;background:#fff;border:1px solid #e2e8f0;box-shadow:0 6px 18px rgba(46,16,101,.08)';
      art.style.cssText += ';aspect-ratio:auto;height:100%;min-height:0';
      const label = document.createElement('div');
      label.textContent = name;
      label.style.cssText = 'padding:9px 14px 11px;font-size:19px;font-weight:800;color:#0f172a;text-align:center';
      const holder = document.createElement('div');
      holder.style.cssText = 'height:216px;overflow:hidden;display:flex;align-items:center;justify-content:center';
      art.style.width = '100%';
      holder.append(art);
      tile.append(holder, label);
      row.append(tile);
    }
    frame.append(top, title, line, row);
    document.body.style.margin = '0';
    document.body.append(frame);
    // Each picture grows to fill its card (they are drawn small for a phone-sized card).
    for (const holder of row.querySelectorAll('.game-art')) {
      const inner = holder.firstElementChild;
      const box = holder.getBoundingClientRect(), got = inner.getBoundingClientRect();
      const scale = Math.min((box.width * 0.86) / got.width, (box.height * 0.86) / got.height);
      inner.style.transform = `scale(${scale})`;
    }
  }, kind);
  await page.setViewportSize({ width: 1200, height: 630 });
  for (const [kind, file] of [['games', 'og-games.jpg'], ['site', 'og-site.jpg']]) {
    await page.goto(`${base}/games`, { waitUntil: 'networkidle' });
    await compose(kind);
    await page.waitForTimeout(300);
    await page.screenshot({ path: join(root, 'public', file), type: 'jpeg', quality: 88, clip: { x: 0, y: 0, width: 1200, height: 630 } });
    if (peek) await page.screenshot({ path: join(peek, file.replace('.jpg', '.png')), clip: { x: 0, y: 0, width: 1200, height: 630 } });
    console.log(`public/${file}`);
  }
} finally {
  await browser.close();
  server.close();
}
