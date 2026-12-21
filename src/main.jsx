import React from 'react';
import ReactDOM from 'react-dom/client';
import App, { firstPageReady } from './App.jsx';
import './index.css';
import { startSiteStats } from './siteStats.js';
// The public pages' styles stay in the one full stylesheet, so a page opened from another is
// styled before its code arrives.
import './landing/landing.css';
import './games/games.css';
import './site/site.css';

const app = (
  <React.StrictMode>
    <App />
  </React.StrictMode>
);

// A prerendered page carries the styles it needs inline and only preloads the full
// stylesheet, so nothing blocks its first paint (scripts/prerender.mjs). Applying that sheet
// costs a long style pass over the whole page, so it waits until the visitor first reaches for
// the page (dialogs, menus and other pages need it) or the page has been idle a few seconds.
function applyFullStylesheet() {
  for (const preload of document.querySelectorAll('link[rel="preload"][data-app-css]')) {
    preload.removeAttribute('data-app-css');
    const sheet = document.createElement('link');
    sheet.rel = 'stylesheet';
    sheet.crossOrigin = '';
    sheet.href = preload.href;
    document.head.append(sheet);
  }
}
if (document.querySelector('link[rel="preload"][data-app-css]')) {
  const WAKE = ['pointerdown', 'pointermove', 'keydown', 'focusin', 'touchstart', 'scroll'];
  const wake = () => {
    WAKE.forEach((type) => window.removeEventListener(type, wake, true));
    applyFullStylesheet();
  };
  WAKE.forEach((type) => window.addEventListener(type, wake, { capture: true, passive: true }));
  const later = () => setTimeout(() => (window.requestIdleCallback || setTimeout)(wake), 4000);
  if (document.readyState === 'complete') later();
  else window.addEventListener('load', later, { once: true });
}

// A prerendered page is already on screen: once its code is here, the app takes over that HTML
// (hydration) instead of drawing it again. If a page renders differently in the browser (one
// that needs browser-only state, or random letters), React quietly draws that page fresh.
// Other pages render now and show the loading screen while their code arrives.
startSiteStats(); // public pages only; see src/siteStats.js
const root = document.getElementById('root');
if (root.hasChildNodes()) {
  // A page drawn fresh has markup its inline styles don't cover: give it the full stylesheet.
  firstPageReady().then(() => ReactDOM.hydrateRoot(root, app, { onRecoverableError: applyFullStylesheet }));
} else {
  ReactDOM.createRoot(root).render(app);
}
