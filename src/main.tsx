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
import { applyAppLanguage, getStoredLanguage } from './i18n'

// Apply cached (or first-visit default) language, font, typography, theme, and sound preferences before initial render
applyAppLanguage(getStoredLanguage(), false);
applyAppFont(getStoredFontId(), false);
applyFontWeightMode(getStoredFontWeightMode(), false);
applyLetterSpacingMode(getStoredLetterSpacingMode(), false);
applyGradientMode(getStoredGradientMode(), false);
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
