import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import { ErrorBoundary } from './components/ErrorBoundary';
import './index.css';

// Versões anteriores registavam um service worker de notificações: remove-o dos browsers que o têm.
void navigator.serviceWorker
  ?.getRegistrations()
  .then((regs) => regs.forEach((reg) => void reg.unregister()))
  .catch(() => undefined);

createRoot(document.getElementById('root')!).render(
  <ErrorBoundary>
    <App />
  </ErrorBoundary>
);
