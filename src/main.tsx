import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

import { App } from '@/app/App';
import { initializeThemeEarly } from '@/lib/theme';
import '@/styles/global.css';

initializeThemeEarly();

const rootElement = document.getElementById('root');

if (!rootElement) {
  throw new Error('Elemen #root tidak ditemukan');
}

createRoot(rootElement).render(
  <StrictMode>
    <App />
  </StrictMode>,
);