import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { enableHostTheme, isForge } from './api.js';
import { App } from './App.js';
import './styles.css';

// Standalone dev: ?theme=dark|light (default dark, the video target), ?motion=reduce to force
// reduced motion. In Forge, the host sets data-color-mode once theming is enabled.
if (!isForge) {
  const params = new URLSearchParams(window.location.search);
  document.documentElement.dataset.colorMode = params.get('theme') === 'light' ? 'light' : 'dark';
  if (params.get('motion') === 'reduce') document.documentElement.dataset.motion = 'reduce';
} else {
  void enableHostTheme();
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
