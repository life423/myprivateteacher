import React from 'react';
import ReactDOM from 'react-dom/client';
import App, { firstPageReady } from './App.jsx';
import './index.css';
// The public pages' styles stay in the one stylesheet every page links, so a
// prerendered page paints styled without waiting for its own code.
import './landing/landing.css';
import './games/games.css';
import './site/site.css';

// A prerendered page is already on screen: render once its code is here, so it is replaced by
// itself. Other pages render now and show the loading screen while their code arrives.
const root = document.getElementById('root');
(root.hasChildNodes() ? firstPageReady() : Promise.resolve()).then(() => {
  ReactDOM.createRoot(root).render(
    <React.StrictMode>
      <App />
    </React.StrictMode>,
  );
});
