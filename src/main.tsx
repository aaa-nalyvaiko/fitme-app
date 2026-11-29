import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import App from './App';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

// iOS при фокусе в поле прокручивает весь документ — возвращаем его на место после ввода
document.addEventListener('focusout', () => {
  setTimeout(() => {
    if (!document.activeElement || document.activeElement === document.body) window.scrollTo(0, 0);
  }, 50);
});

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  });
}
