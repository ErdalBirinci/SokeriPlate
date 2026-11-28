import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  autoLockEnabled,
  hideValuesEnabled,
  setAutoLockPreference,
  setHideValuesPreference,
} from './privacy';

function makeStorage() {
  const values = new Map<string, string>();
  return {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => {
      values.set(key, value);
    },
    removeItem: (key: string) => {
      values.delete(key);
    },
    clear: () => values.clear(),
    key: (index: number) => [...values.keys()][index] ?? null,
    get length() {
      return values.size;
    },
  };
}

const storage = makeStorage();

beforeEach(() => {
  storage.clear();
  vi.stubGlobal('window', { localStorage: storage });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('privacy preferences', () => {
  it('defaults to auto-lock on and visible labels', () => {
    expect(autoLockEnabled()).toBe(true);
    expect(hideValuesEnabled()).toBe(false);
  });

  it('remembers both preferences without touching the app lock', () => {
    storage.setItem('sokeriplate-app-lock', '{"salt":"x"}');
    setAutoLockPreference(false);
    setHideValuesPreference(true);

    expect(autoLockEnabled()).toBe(false);
    expect(hideValuesEnabled()).toBe(true);
    expect(storage.getItem('sokeriplate-app-lock')).toBe('{"salt":"x"}');
  });
});
