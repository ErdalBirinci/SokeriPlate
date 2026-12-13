import { Suspense, lazy, useEffect, useState } from 'react';
import { ToastHost } from './components/ui';
import { applyServiceWorkerUpdate, onServiceWorkerUpdate } from './lib/pwa';
import { useLocation } from './lib/router';
import { Landing } from './pages/Landing';

/** The journal is a separate chunk: landing visitors never download it. */
const AppRoute = lazy(() => import('./pages/AppRoute'));

function UpdateBanner() {
  const [ready, setReady] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  useEffect(
    () =>
      onServiceWorkerUpdate(() => {
        setReady(true);
        setDismissed(false);
      }),
    [],
  );

  if (!ready || dismissed) return null;

  return (
    <div className="update-banner" role="status">
      <span>
        <b>A new version is ready.</b> Your records stay in place.
      </span>
      <button type="button" className="btn btn-primary btn-sm" onClick={applyServiceWorkerUpdate}>
        Refresh
      </button>
      <button
        type="button"
        className="icon-btn"
        aria-label="Dismiss update notification"
        onClick={() => setDismissed(true)}
      >
        ×
      </button>
    </div>
  );
}

export default function App() {
  const location = useLocation();
  const path = (location.split('?')[0] || '/').replace(/\/+$/, '') || '/';
  const isApp = path === '/app' || path.startsWith('/app/');

  useEffect(() => {
    document.title = 'SokeriPlate — Remember the 4th hour of your meal';
    // The static family pill is helpful on the landing page and covers the
    // bottom navigation inside the app, so the surface decides whether it shows.
    document.body.dataset.surface = isApp ? 'app' : 'landing';
  }, [isApp]);

  return (
    <>
      {isApp ? (
        <Suspense
          fallback={
            <div className="boot">
              <div className="boot-inner">
                <span className="boot-spinner" />
                <p>Opening your local memory…</p>
              </div>
            </div>
          }
        >
          <AppRoute />
        </Suspense>
      ) : (
        <Landing />
      )}
      <UpdateBanner />
      <ToastHost />
    </>
  );
}
