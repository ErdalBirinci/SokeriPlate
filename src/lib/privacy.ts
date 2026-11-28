/**
 * Display and auto-lock preferences. These are preferences, not secrets:
 * they live in localStorage and never weaken or replace the screen lock.
 */
const AUTO_LOCK_KEY = 'sokeriplate-auto-lock';
const HIDE_VALUES_KEY = 'sokeriplate-hide-values';

export function autoLockEnabled(): boolean {
  try {
    return window.localStorage.getItem(AUTO_LOCK_KEY) !== 'off';
  } catch {
    return true;
  }
}

export function setAutoLockPreference(enabled: boolean): void {
  try {
    window.localStorage.setItem(AUTO_LOCK_KEY, enabled ? 'on' : 'off');
  } catch {
    /* private mode: keep the in-memory preference */
  }
}

export function hideValuesEnabled(): boolean {
  try {
    return window.localStorage.getItem(HIDE_VALUES_KEY) === 'on';
  } catch {
    return false;
  }
}

export function setHideValuesPreference(enabled: boolean): void {
  try {
    window.localStorage.setItem(HIDE_VALUES_KEY, enabled ? 'on' : 'off');
  } catch {
    /* private mode: keep the in-memory preference */
  }
}
