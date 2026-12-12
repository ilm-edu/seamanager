import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import {registerSW} from 'virtual:pwa-register';
import App from './App.tsx';
import { ErrorBoundary } from './ErrorBoundary.tsx';
import { MobileViewportGuard } from './components/MobileViewportGuard.tsx';
import './index.css';

if (typeof window !== 'undefined') {
  const hadControllerAtBoot = Boolean(
    'serviceWorker' in navigator && navigator.serviceWorker.controller
  );
  let hasReloadedForSwUpdate = false;

  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (!hadControllerAtBoot || hasReloadedForSwUpdate) return;
      hasReloadedForSwUpdate = true;
      window.location.reload();
    });
  }

  registerSW({
    immediate: true,
    onRegisteredSW(_swUrl, registration) {
      if (!registration) return;
      registration.update().catch(() => {});
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') {
          registration.update().catch(() => {});
        }
      });
    },
  });

  if ('caches' in window) {
    caches.keys().then((keys) => {
      keys.forEach((key) => {
        if (key.startsWith('madrasa-exam-')) {
          caches.delete(key).catch(() => {});
        }
      });
    }).catch(() => {});
  }
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <MobileViewportGuard />
      <App />
    </ErrorBoundary>
  </StrictMode>,
);
