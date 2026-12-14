import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App.tsx'
import './index.css'
import {
  applyAppFont,
  applyFontWeightMode,
  applyLetterSpacingMode,
  getStoredFontId,
  getStoredFontWeightMode,
  getStoredLetterSpacingMode,
} from './utils/fontUtils'
import { applyGradientMode, getStoredGradientMode } from './utils/gradientUtils'
import { applySoundTheme, applySoundVolume, getStoredSoundTheme, getStoredSoundVolume } from './utils/audio'

// Apply cached master font, typography, gradient mode, and sound preferences immediately before initial render
applyAppFont(getStoredFontId());
applyFontWeightMode(getStoredFontWeightMode(), false);
applyLetterSpacingMode(getStoredLetterSpacingMode(), false);
applyGradientMode(getStoredGradientMode());
applySoundTheme(getStoredSoundTheme(), false);
applySoundVolume(getStoredSoundVolume(), false);

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
)

// Register lightweight service worker in production for full standalone PWA installability
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch((err) => {
      console.warn('Service worker registration skipped:', err);
    });
  });
}
