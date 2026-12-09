import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './i18n';
// Polices servies par l'app elle-même : pas d'appel à Google, et l'export
// PNG (html-to-image) peut les intégrer, ce qu'il ne sait pas faire avec une
// feuille de style d'un autre domaine.
import '@fontsource-variable/archivo/wdth.css';
import '@fontsource/jetbrains-mono/500.css';
import '@fontsource/jetbrains-mono/700.css';
import './index.css';
import App from './App';
import { startAnalytics } from './lib/analytics';

startAnalytics();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
