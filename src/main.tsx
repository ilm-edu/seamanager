import { StrictMode, Suspense, lazy, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import { ErrorBoundary } from './ErrorBoundary.tsx';
import { MobileViewportGuard } from './components/MobileViewportGuard.tsx';
import { PwaUpdateBanner } from './components/PwaUpdateBanner.tsx';
import PortalLoadingSkeleton from './components/PortalLoadingSkeleton.tsx';
import './index.css';

const App = lazy(() => import('./App.tsx'));
const ParentPortal = lazy(() => import('./components/ParentPortal'));
const UsthadPortal = lazy(() => import('./components/UsthadPortal'));
const StudentResultPortal = lazy(() => import('./components/StudentResultPortal'));
const StandaloneMeeladPortal = lazy(() => import('./components/meelad/StandaloneMeeladPortal'));

type StandaloneRouteMode = 'parent' | 'usthad' | 'result' | 'meelad_portal' | 'meelad_judge' | 'app';

function detectStandalonePortalRoute(): StandaloneRouteMode {
  if (typeof window === 'undefined') return 'app';
  const search = window.location.search || '';
  const hash = window.location.hash || '';
  const params = new URLSearchParams(search);
  const view = params.get('view') || '';
  const portal = params.get('portal') || '';

  if (
    view === 'parent-portal' ||
    portal === 'parent' ||
    view === 'tarbiyah-portal' ||
    portal === 'tarbiyah' ||
    hash === '#parent-portal'
  ) {
    return 'parent';
  }
  if (view === 'usthad' || portal === 'usthad' || hash === '#usthad') {
    return 'usthad';
  }
  if (view === 'result' || portal === 'result') {
    return 'result';
  }
  if (view === 'meelad-portal' || portal === 'meelad') {
    return 'meelad_portal';
  }
  if (view === 'meelad-judge') {
    return 'meelad_judge';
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

function readLocalDefaultMadrasaId(): string {
  try {
    return (
      localStorage.getItem('madrasa_reg_no') ||
      localStorage.getItem('madrasa_name') ||
      'demo_madrasa'
    );
  } catch {
    return 'demo_madrasa';
  }
}

function RootRouter() {
  const [routeMode, setRouteMode] = useState<StandaloneRouteMode>(() => detectStandalonePortalRoute());

  useEffect(() => {
    const onPopState = () => {
      setRouteMode(detectStandalonePortalRoute());
    };
    window.addEventListener('popstate', onPopState);
    return () => {
      window.removeEventListener('popstate', onPopState);
    };
  }, []);

  const navigateBackToLanding = () => {
    try {
      sessionStorage.removeItem('madrasa_active_view');
    } catch {}
    window.history.pushState({}, '', window.location.pathname);
    setRouteMode('app');
  };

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
          onBackToLanding={navigateBackToLanding}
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
          onBackToLanding={navigateBackToLanding}
        />
      </Suspense>
    );
  }

  if (routeMode === 'result') {
    return (
      <Suspense fallback={<PortalLoadingSkeleton variant="workspace" />}>
        <StudentResultPortal
          defaultMadrasaId={readLocalDefaultMadrasaId()}
          isPublicPortal={true}
          isAdminPreview={false}
        />
      </Suspense>
    );
  }

  if (routeMode === 'meelad_portal' || routeMode === 'meelad_judge') {
    return (
      <Suspense fallback={<PortalLoadingSkeleton variant="workspace" />}>
        <StandaloneMeeladPortal
          mode={routeMode === 'meelad_judge' ? 'judge' : 'public'}
          onBackToLanding={navigateBackToLanding}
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

let swUpdateAvailable = false;
let updateServiceWorkerFn: ((reloadPage?: boolean) => Promise<void>) | null = null;
const swUpdateListeners = new Set<(ready: boolean) => void>();

function notifySwUpdateListeners(ready: boolean) {
  swUpdateAvailable = ready;
  swUpdateListeners.forEach((listener) => listener(ready));
}

function PwaUpdateHost() {
  const [updateReady, setUpdateReady] = useState(() => swUpdateAvailable);

  useEffect(() => {
    setUpdateReady(swUpdateAvailable);
    const listener = (ready: boolean) => setUpdateReady(ready);
    swUpdateListeners.add(listener);
    return () => {
      swUpdateListeners.delete(listener);
    };
  }, []);

  return (
    <PwaUpdateBanner
      visible={updateReady}
      onUpdate={async () => {
        if (updateServiceWorkerFn) {
          await updateServiceWorkerFn(true);
        } else {
          window.location.reload();
        }
      }}
      onDismiss={() => notifySwUpdateListeners(false)}
    />
  );
}

if (typeof window !== 'undefined') {
  updateServiceWorkerFn = registerSW({
    immediate: true,
    onNeedRefresh() {
      notifySwUpdateListeners(true);
    },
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
      <PwaUpdateHost />
    </ErrorBoundary>
  </StrictMode>,
);
