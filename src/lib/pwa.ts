interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

let installEvent: BeforeInstallPromptEvent | null = null;
const installListeners = new Set<(available: boolean) => void>();

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    installEvent = event as BeforeInstallPromptEvent;
    installListeners.forEach((listener) => listener(true));
  });
  window.addEventListener('appinstalled', () => {
    installEvent = null;
    installListeners.forEach((listener) => listener(false));
  });
}

const updateListeners = new Set<() => void>();
let waitingWorker: ServiceWorker | null = null;
let applyingUpdate = false;

function announceUpdate(worker: ServiceWorker): void {
  waitingWorker = worker;
  updateListeners.forEach((listener) => listener());
}

/** Tells the app a newer shell is installed and ready to take over. */
export function onServiceWorkerUpdate(listener: () => void): () => void {
  updateListeners.add(listener);
  if (waitingWorker) listener();
  return () => {
    updateListeners.delete(listener);
  };
}

export function applyServiceWorkerUpdate(): void {
  if (!waitingWorker) return;
  applyingUpdate = true;
  waitingWorker.postMessage({ type: 'SKIP_WAITING' });
}

export function registerServiceWorker(): void {
  if (typeof window === 'undefined') return;
  if (!import.meta.env.PROD) return;
  if (!('serviceWorker' in navigator)) return;

  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (applyingUpdate) window.location.reload();
  });

  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register(`${import.meta.env.BASE_URL}sw.js`, { updateViaCache: 'none' })
      .then((registration) => {
        const check = () => {
          if (registration.waiting && navigator.serviceWorker.controller) announceUpdate(registration.waiting);
        };
        check();
        registration.addEventListener('updatefound', () => {
          const installing = registration.installing;
          installing?.addEventListener('statechange', () => {
            if (installing.state === 'installed' && navigator.serviceWorker.controller) announceUpdate(installing);
          });
        });
        document.addEventListener('visibilitychange', () => {
          if (document.visibilityState !== 'visible') return;
          void registration.update().then(check).catch(() => undefined);
        });
      })
      .catch(() => {
        /* offline cache is a progressive enhancement */
      });
  });
}

export function isStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  const navigatorStandalone = (navigator as Navigator & { standalone?: boolean }).standalone;
  return window.matchMedia('(display-mode: standalone)').matches || navigatorStandalone === true;
}

export function installAvailable(): boolean {
  return installEvent !== null;
}

export function onInstallAvailable(listener: (available: boolean) => void): () => void {
  installListeners.add(listener);
  listener(installEvent !== null);
  return () => {
    installListeners.delete(listener);
  };
}

export async function promptInstall(): Promise<boolean> {
  if (!installEvent) return false;
  const event = installEvent;
  installEvent = null;
  try {
    await event.prompt();
    const choice = await event.userChoice;
    installListeners.forEach((listener) => listener(false));
    return choice.outcome === 'accepted';
  } catch {
    return false;
  }
}
