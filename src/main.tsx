import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';

// Google Maps Platform Demo Key Quota Defense: catch gm_authFailure and quota errors
const win = window as unknown as {
  gm_authFailure?: () => void;
  __gmpQuotaExceeded?: boolean;
};

win.gm_authFailure = () => {
  win.__gmpQuotaExceeded = true;
  window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
};

const origConsoleError = console.error;
console.error = (...args: unknown[]) => {
  if (
    typeof args[0] === 'string' &&
    (args[0].includes('OverQuotaMapError') || args[0].includes('QuotaExceededError'))
  ) {
    win.__gmpQuotaExceeded = true;
    window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
  }
  origConsoleError.apply(console, args);
};

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
