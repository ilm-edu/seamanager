import { StrictMode, Suspense, lazy, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import { ErrorBoundary } from './ErrorBoundary.tsx';
import { MobileViewportGuard } from './components/MobileViewportGuard.tsx';
import PortalLoadingSkeleton from './components/PortalLoadingSkeleton.tsx';
import './index.css';

const App = lazy(() => import('./App.tsx'));
const ParentPortal = lazy(() => import('./components/ParentPortal'));
const UsthadPortal = lazy(() => import('./components/UsthadPortal'));

type StandaloneRouteMode = 'parent' | 'usthad' | 'app';

function detectStandalonePortalRoute(): StandaloneRouteMode {
  if (typeof window === 'undefined') return 'app';
  const search = window.location.search || '';
  const hash = window.location.hash || '';
  if (
    search.includes('view=parent-portal') ||
    search.includes('portal=parent') ||
    search.includes('view=tarbiyah-portal') ||
    search.includes('portal=tarbiyah') ||
    hash === '#parent-portal'
  ) {
    return 'parent';
  }
  if (
    search.includes('view=usthad') ||
    search.includes('portal=usthad') ||
    hash === '#usthad'
  ) {
    return 'usthad';
  }
  return 'app';
}

function readLocalParentBootstrap() {
  const params = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : new URLSearchParams();
  const explicitInst = (params.get('inst') || params.get('madrasa') || '').trim();
  let storedUid = '';
  let regNo = '';
  let mName = '';
  let isDemoActive = false;
  try {
    const rawUser = localStorage.getItem('melad_saas_user_session');
    if (rawUser) {
      const parsed = JSON.parse(rawUser);
      if (parsed?.uid && typeof parsed.uid === 'string' && !parsed.uid.startsWith('demo_')) {
        storedUid = parsed.uid;
      }
    }
    regNo = localStorage.getItem('madrasa_reg_no') || '';
    mName = localStorage.getItem('madrasa_name') || '';
    isDemoActive = localStorage.getItem('madrasa_demo_sandbox_active') === '1';
  } catch {}
  const isGuestDemoSandbox = !explicitInst && !storedUid && isDemoActive;
  const instId = explicitInst || (isGuestDemoSandbox ? 'demo_madrasa' : storedUid || regNo || mName || 'demo_madrasa');
  const defaultMadrasaId = isGuestDemoSandbox ? 'demo_madrasa' : params.get('madrasa') || regNo || mName || 'demo_madrasa';
  const fromAppState = typeof window !== 'undefined' ? (window.history.state as any)?.fromApp : undefined;
  return { instId, defaultMadrasaId, isGuestDemoSandbox, fromAppState };
}

function RootRouter() {
  const [routeMode, setRouteMode] = useState<StandaloneRouteMode>(() => detectStandalonePortalRoute());

  useEffect(() => {
    const onPopState = () => {
      setRouteMode(detectStandalonePortalRoute());
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  if (routeMode === 'parent') {
    const { instId, defaultMadrasaId, isGuestDemoSandbox, fromAppState } = readLocalParentBootstrap();
    return (
      <Suspense fallback={<PortalLoadingSkeleton variant="parent" />}>
        <ParentPortal
          instId={instId}
          defaultMadrasaId={defaultMadrasaId}
          isDemoSandbox={isGuestDemoSandbox}
          onBackToApp={
            fromAppState === 'tarbiyah_suite'
              ? () => {
                  try {
                    sessionStorage.setItem('madrasa_active_view', 'tarbiyah_suite');
                  } catch {}
                  window.history.pushState({}, '', '?view=tarbiyah');
                  setRouteMode('app');
                }
              : undefined
          }
          onBackToLanding={() => {
            try {
              sessionStorage.removeItem('madrasa_active_view');
            } catch {}
            window.history.pushState({}, '', window.location.pathname);
            setRouteMode('app');
          }}
        />
      </Suspense>
    );
  }

  if (routeMode === 'usthad') {
    const params = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : new URLSearchParams();
    const instParam = params.get('inst') || params.get('madrasa') || '';
    const usthadParam = params.get('usthad') || undefined;
    return (
      <Suspense fallback={<PortalLoadingSkeleton variant="usthad" />}>
        <UsthadPortal
          instId={instParam}
          preselectedUsthadId={usthadParam}
          onBackToLanding={() => {
            try {
              sessionStorage.removeItem('madrasa_active_view');
            } catch {}
            window.history.pushState({}, '', window.location.pathname);
            setRouteMode('app');
          }}
        />
      </Suspense>
    );
  }

  return (
    <Suspense fallback={<PortalLoadingSkeleton variant="workspace" />}>
      <App />
    </Suspense>
  );
}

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
      <RootRouter />
    </ErrorBoundary>
  </StrictMode>,
);
