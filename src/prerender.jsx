// Renders the public pages to HTML at build time (scripts/prerender.mjs), so search engines and
// link previews see each page's real content before any JavaScript runs. The browser then
// hydrates it: src/main.jsx attaches the app to this HTML instead of drawing it again.
import { Suspense } from 'react';
import { renderToString } from 'react-dom/server';
import { PUBLIC_PAGES } from '../shared/seo.js';

// Each page's component, loaded only when rendered: a page that needs a browser to load
// (window, audio) falls back to a plain summary instead of breaking the others.
const PAGES = {
  '/': () => import('./landing/LandingPage.jsx'),
  '/tools': () => import('./site/ToolsPage.jsx'),
  '/sound-boxes': () => import('./site/SoundBoxesPage.jsx'),
  '/letter-tiles': () => import('./site/LetterTilesPage.jsx'),
  '/mouth-pictures': () => import('./site/MouthPicturesPage.jsx'),
  '/phonics-whiteboard': () => import('./site/PhonicsWhiteboardPage.jsx'),
  '/games': () => import('./games/GamesPage.jsx'),
  '/how-it-works': () => import('./site/HowItWorksPage.jsx'),
  '/about': () => import('./site/AboutPage.jsx'),
  '/resources': () => import('./site/ResourcesPage.jsx'),
  '/resources/lesson-planning': () => import('./site/ResourcesPage.jsx').then(tab('lesson-planning')),
  '/resources/word-lists': () => import('./site/ResourcesPage.jsx').then(tab('word-lists')),
  '/resources/charts': () => import('./site/ResourcesPage.jsx').then(tab('charts')),
  '/resources/calculators': () => import('./site/ResourcesPage.jsx').then(tab('calculators')),
  '/resources/for-parents': () => import('./site/ResourcesPage.jsx').then(tab('for-parents')),
  '/resources/reading-fluency-calculator': () => import('./site/free/FluencyCalculatorPage.jsx'),
  '/resources/nonsense-word-generator': () => import('./site/free/NonsenseWordGeneratorPage.jsx'),
  '/resources/tutoring-rate-calculator': () => import('./site/free/TutoringRateCalculatorPage.jsx'),
  '/word-ladder': () => import('./ladder/LadderSolo.jsx'),
  '/sound-bingo': () => import('./bingo/BingoSolo.jsx'),
  '/phoneme-pop': () => import('./phoneme-pop/components/PhonemeSeparationGame.jsx'),
  '/bridge': () => import('./bridge/BridgeSolo.jsx'),
  '/terms': () => import('./legal/TermsPage.jsx'),
  '/privacy': () => import('./legal/PrivacyPage.jsx'),
};

// One tab of the resources page: the same page, showing one kind.
function tab(category) {
  return ({ default: Page }) => ({ default: () => <Page category={category} /> });
}

const escape = (value) => String(value).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

// The plain summary: the page's name, what it is, and links on to the rest of the site.
export function summary(page) {
  const name = page.jsonLd?.[0]?.name || page.title.split(' · ')[0];
  return `<main><h1>${escape(name)}</h1><p>${escape(page.description)}</p><p><a href="/games">More reading games</a> · <a href="/">My Private Teacher</a></p></main>`;
}

// { path: html } for every public page; failures fall back to the summary and are reported.
// A page whose HTML changes from one render to the next (random letters, say) is reported to
// varies(): the browser will draw it fresh rather than take over this HTML.
export async function renderAll(report = () => {}, varies = () => {}) {
  const pages = {};
  for (const page of PUBLIC_PAGES) {
    try {
      const { default: Page } = await PAGES[page.path]();
      // A page that can't render here throws on its own; inside Suspense it would quietly
      // render nothing instead, so check it first.
      const plain = renderToString(<Page />);
      if (renderToString(<Page />) !== plain) varies(page.path);
      // The same Suspense boundary App puts around every page, so hydration finds its markers.
      pages[page.path] = renderToString(<Suspense fallback={null}><Page /></Suspense>);
    } catch (error) {
      report(page.path, error);
      pages[page.path] = summary(page);
    }
  }
  return pages;
}
