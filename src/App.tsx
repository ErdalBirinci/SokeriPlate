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

  useEffect(() => onServiceWorkerUpdate(() => setReady(true)), []);

  if (!ready || dismissed) return null;

  return (
    <div className="update-banner" role="status">
      <span>
        <b>Yeni sürüm hazır.</b> Kayıtların yerinde kalır.
      </span>
      <button type="button" className="btn btn-primary btn-sm" onClick={applyServiceWorkerUpdate}>
        Yenile
      </button>
      <button
        type="button"
        className="icon-btn"
        aria-label="Güncelleme bildirimini kapat"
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
      ? 'SokeriPlate — Öğün hafızası'
      : 'SokeriPlate — Öğünün 4. saatini de hatırla';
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
