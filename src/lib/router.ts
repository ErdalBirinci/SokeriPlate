import { useEffect, useState } from 'react';
import { stripBase, withBase } from './paths';

function currentLocation(): string {
  if (typeof window === 'undefined') return '/';
  return `${stripBase(window.location.pathname)}${window.location.search}`;
}

export function navigate(to: string, options: { replace?: boolean } = {}): void {
  if (typeof window === 'undefined') return;
  const target = withBase(to || '/');
  if (`${window.location.pathname}${window.location.search}` === target) return;
  if (options.replace) {
    window.history.replaceState({}, '', target);
  } else {
    window.history.pushState({}, '', target);
  }
  window.dispatchEvent(new PopStateEvent('popstate'));
  window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
}

export function useLocation(): string {
  const [location, setLocation] = useState(currentLocation);

  useEffect(() => {
    const handle = () => setLocation(currentLocation());
    window.addEventListener('popstate', handle);
    return () => window.removeEventListener('popstate', handle);
  }, []);

  return location;
}

export function useSearchParams(location: string): URLSearchParams {
  const query = location.includes('?') ? location.slice(location.indexOf('?') + 1) : '';
  return new URLSearchParams(query);
}

export function useOnline(): boolean {
  const [online, setOnline] = useState(() => (typeof navigator === 'undefined' ? true : navigator.onLine));
  useEffect(() => {
    const up = () => setOnline(true);
    const down = () => setOnline(false);
    window.addEventListener('online', up);
    window.addEventListener('offline', down);
    return () => {
      window.removeEventListener('online', up);
      window.removeEventListener('offline', down);
    };
  }, []);
  return online;
}
