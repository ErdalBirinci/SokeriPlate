import { useEffect, useState } from 'react';
import { ToastHost } from './components/ui';
import { applyServiceWorkerUpdate, onServiceWorkerUpdate } from './lib/pwa';
import { useLocation } from './lib/router';
import { AppWorkspace } from './pages/AppWorkspace';
import { Landing } from './pages/Landing';
import { AppProvider } from './state/app';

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
    document.title = isApp
      ? 'SokeriPlate — Meal memory'
      : 'SokeriPlate — Remember the 4th hour too';
  }, [isApp]);

  return (
    <>
      {isApp ? (
        <AppProvider>
          <AppWorkspace />
        </AppProvider>
      ) : (
        <Landing />
      )}
      <UpdateBanner />
      <ToastHost />
    </>
  );
}
