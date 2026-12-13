import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import './dark.css';
import { initTheme } from './lib/theme';
import { captureRefFromUrl } from './lib/referral';
import { initPwa } from './lib/pwa';
import { installUzDates } from './lib/uzDate';
import { installClientErrorReporting } from './lib/clientErrors';

initTheme();   // qorong'i rejim — render'dan oldin (2026-12-13)
installClientErrorReporting();   // xatolar → Doctor (2026-12-05)
installUzDates();     // o'zbekcha oy nomlari (Chrome/WebView'da uz-UZ yo'q — «M12» chiqardi), 2026-11-28

captureRefFromUrl();   // ?ref=PROMOKOD havolasi (2026-11-17)
initPwa();             // telefon ekraniga o'rnatish + service worker (2026-11-22)

// Yangi versiya chiqqanda ochiq turgan sahifa eski (o'chirilgan) bo'lim faylini so'rasa — bir marta qayta yuklaymiz
window.addEventListener('vite:preloadError', (e) => {
  try {
    if (sessionStorage.getItem('operon_chunk_reload')) return;
    sessionStorage.setItem('operon_chunk_reload', '1');
  } catch { /* storage yopiq */ }
  e.preventDefault();
  window.location.reload();
});
window.addEventListener('load', () => setTimeout(() => { try { sessionStorage.removeItem('operon_chunk_reload'); } catch { /* */ } }, 10000));

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
