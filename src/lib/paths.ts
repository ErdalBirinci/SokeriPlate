/**
 * GitHub Pages project sites live under /<repo>/. Vite exposes that prefix as
 * BASE_URL; the router still works with app-relative paths like "/app".
 */
const rawBase = import.meta.env.BASE_URL || '/';
export const BASE_PATH = rawBase.replace(/\/+$/, '');

export function withBase(path: string): string {
  if (!path.startsWith('/')) return path;
  if (!BASE_PATH || path === BASE_PATH || path.startsWith(`${BASE_PATH}/`)) return path;
  return `${BASE_PATH}${path}`;
}

export function stripBase(pathname: string): string {
  if (!BASE_PATH) return pathname || '/';
  if (pathname === BASE_PATH) return '/';
  if (pathname.startsWith(`${BASE_PATH}/`)) return pathname.slice(BASE_PATH.length) || '/';
  return pathname;
}
