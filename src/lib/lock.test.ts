import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { hasAppLock, removeAppLock, setAppLock, verifyAppLock } from './lock';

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

describe('local app lock', () => {
  it('sets, verifies and resets without touching other local settings', async () => {
    storage.setItem('sokeriplate-last-backup-at', '2026-11-27T09:00:00.000Z');

    await setAppLock('1234');

    expect(hasAppLock()).toBe(true);
    expect(await verifyAppLock('1234')).toBe(true);
    expect(await verifyAppLock('4321')).toBe(false);

    removeAppLock();

    expect(hasAppLock()).toBe(false);
    expect(storage.getItem('sokeriplate-last-backup-at')).toBe('2026-11-27T09:00:00.000Z');
  });

  it('requires at least four characters', async () => {
    await expect(setAppLock('123')).rejects.toThrow(/at least 4/i);
    expect(hasAppLock()).toBe(false);
  });
});
