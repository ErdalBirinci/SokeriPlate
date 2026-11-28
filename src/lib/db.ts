/**
 * Tiny promise wrapper around IndexedDB. Everything stays on this device:
 * there is no network layer, no account and no sync in SokeriPlate.
 */
import type { Entry, Meal, Settings } from './types';

const DB_NAME = 'sokeriplate';
const DB_VERSION = 2;

export type StoreName = 'meals' | 'entries' | 'settings' | 'snapshots';

export interface SafetySnapshotInfo {
  reason: string;
  createdAt: string;
}

export interface SafetySnapshot extends SafetySnapshotInfo {
  id: string;
  /** "manual" is the safety copy taken before a destructive action; "auto" is the daily ring. */
  kind?: 'manual' | 'auto';
  meals: Meal[];
  entries: Entry[];
  settings: Settings;
}

export interface SnapshotSummary extends SafetySnapshotInfo {
  id: string;
  kind: 'manual' | 'auto';
  meals: number;
  entries: number;
}

/** How many daily automatic snapshots are kept before the oldest is dropped. */
export const AUTO_SNAPSHOT_KEEP = 7;

export interface StorageInfo {
  usage: number;
  quota: number;
  persisted: boolean;
}

let dbPromise: Promise<IDBDatabase> | null = null;

export function openDb(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;

  const promise = new Promise<IDBDatabase>((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('This browser does not support IndexedDB.'));
      return;
    }

    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains('meals')) {
        db.createObjectStore('meals', { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains('entries')) {
        const store = db.createObjectStore('entries', { keyPath: 'id' });
        store.createIndex('byMeal', 'mealId', { unique: false });
        store.createIndex('byEatenAt', 'eatenAt', { unique: false });
      }
      if (!db.objectStoreNames.contains('settings')) {
        db.createObjectStore('settings', { keyPath: 'key' });
      }
      if (!db.objectStoreNames.contains('snapshots')) {
        db.createObjectStore('snapshots', { keyPath: 'id' });
      }
    };

    request.onsuccess = () => {
      const db = request.result;
      db.onversionchange = () => {
        db.close();
        dbPromise = null;
      };
      resolve(db);
    };
    request.onerror = () => {
      reject(request.error ?? new Error('The database could not be opened.'));
    };
    request.onblocked = () => {
      reject(new Error('The database is open in another tab.'));
    };
  });

  dbPromise = promise;
  void promise.catch(() => {
    if (dbPromise === promise) dbPromise = null;
  });
  return promise;
}

function requestToPromise<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('The database request failed.'));
  });
}

export async function getAll<T>(store: StoreName): Promise<T[]> {
  const db = await openDb();
  const tx = db.transaction(store, 'readonly');
  return requestToPromise(tx.objectStore(store).getAll() as IDBRequest<T[]>);
}

export async function getOne<T>(store: StoreName, key: IDBValidKey): Promise<T | undefined> {
  const db = await openDb();
  const tx = db.transaction(store, 'readonly');
  return requestToPromise(tx.objectStore(store).get(key) as IDBRequest<T | undefined>);
}

export async function put<T>(store: StoreName, value: T): Promise<void> {
  const db = await openDb();
  const tx = db.transaction(store, 'readwrite');
  tx.objectStore(store).put(value as unknown as Record<string, unknown> as never);
  return transactionDone(tx);
}

export async function putMany<T>(store: StoreName, values: T[]): Promise<void> {
  if (!values.length) return;
  const db = await openDb();
  const tx = db.transaction(store, 'readwrite');
  const objectStore = tx.objectStore(store);
  for (const value of values) {
    objectStore.put(value as unknown as Record<string, unknown> as never);
  }
  return transactionDone(tx);
}

export async function remove(store: StoreName, key: IDBValidKey): Promise<void> {
  const db = await openDb();
  const tx = db.transaction(store, 'readwrite');
  tx.objectStore(store).delete(key);
  return transactionDone(tx);
}

export async function clearStore(store: StoreName): Promise<void> {
  const db = await openDb();
  const tx = db.transaction(store, 'readwrite');
  tx.objectStore(store).clear();
  return transactionDone(tx);
}

/** Keeps one local recovery point before an operation that can replace a lot of data. */
export async function createSafetySnapshot(reason: string, settings: Settings): Promise<SafetySnapshotInfo> {
  const db = await openDb();
  const tx = db.transaction(['meals', 'entries'], 'readonly');
  const meals = await requestToPromise(tx.objectStore('meals').getAll() as IDBRequest<Meal[]>);
  const entries = await requestToPromise(tx.objectStore('entries').getAll() as IDBRequest<Entry[]>);
  const snapshot: SafetySnapshot = {
    id: 'latest',
    kind: 'manual',
    reason,
    createdAt: new Date().toISOString(),
    meals,
    entries,
    settings,
  };
  await put('snapshots', snapshot);
  return { reason: snapshot.reason, createdAt: snapshot.createdAt };
}

async function readCurrentData(): Promise<{ meals: Meal[]; entries: Entry[] }> {
  const db = await openDb();
  const tx = db.transaction(['meals', 'entries'], 'readonly');
  const meals = await requestToPromise(tx.objectStore('meals').getAll() as IDBRequest<Meal[]>);
  const entries = await requestToPromise(tx.objectStore('entries').getAll() as IDBRequest<Entry[]>);
  return { meals, entries };
}

function summarize(snapshot: SafetySnapshot): SnapshotSummary {
  return {
    id: snapshot.id,
    kind: snapshot.kind ?? 'manual',
    reason: snapshot.reason,
    createdAt: snapshot.createdAt,
    meals: snapshot.meals.length,
    entries: snapshot.entries.length,
  };
}

/**
 * One automatic snapshot per day, keeping a rolling week.
 * Local-only data can be lost by a bad edit or a cleared browser, so the app
 * keeps its own recovery points instead of asking the user to remember exports.
 */
export async function createAutoSnapshot(
  settings: Settings,
  now = new Date(),
): Promise<SnapshotSummary | null> {
  const id = `auto-${now.toISOString().slice(0, 10)}`;
  const existing = await getOne<SafetySnapshot>('snapshots', id);
  if (existing) return null;
  const { meals, entries } = await readCurrentData();
  if (!meals.length && !entries.length) return null;
  const snapshot: SafetySnapshot = {
    id,
    kind: 'auto',
    reason: 'Daily automatic snapshot',
    createdAt: now.toISOString(),
    meals,
    entries,
    settings,
  };
  await put('snapshots', snapshot);
  const all = await getAll<SafetySnapshot>('snapshots');
  const auto = all.filter((item) => item.kind === 'auto').sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  for (const stale of auto.slice(AUTO_SNAPSHOT_KEEP)) {
    await remove('snapshots', stale.id);
  }
  return summarize(snapshot);
}

/** Newest first, so the settings screen can offer a plain restore list. */
export async function listSnapshots(): Promise<SnapshotSummary[]> {
  const all = await getAll<SafetySnapshot>('snapshots');
  return all
    .map(summarize)
    .sort((a, b) => (a.kind === b.kind ? b.createdAt.localeCompare(a.createdAt) : a.kind === 'manual' ? -1 : 1));
}

export async function restoreSnapshotById(id: string): Promise<SafetySnapshot> {
  const snapshot = await getOne<SafetySnapshot>('snapshots', id);
  if (!snapshot) throw new Error('That recovery point is no longer stored.');
  await replaceBackupData(snapshot.meals, snapshot.entries, snapshot.settings);
  return snapshot;
}

export async function getSafetySnapshot(): Promise<SafetySnapshot | undefined> {
  return getOne<SafetySnapshot>('snapshots', 'latest');
}

export async function getSafetySnapshotInfo(): Promise<SafetySnapshotInfo | null> {
  const snapshot = await getSafetySnapshot();
  return snapshot ? { reason: snapshot.reason, createdAt: snapshot.createdAt } : null;
}

/** Restoring the snapshot is itself a full replace, so it is atomic like a backup restore. */
export async function restoreSafetySnapshot(): Promise<SafetySnapshot> {
  const snapshot = await getSafetySnapshot();
  if (!snapshot) throw new Error('There is no recovery snapshot to restore.');
  await replaceBackupData(snapshot.meals, snapshot.entries, snapshot.settings);
  return snapshot;
}

/** Merge never clears: imported records are upserted, current ones stay put. */
export async function mergeBackupData(meals: Meal[], entries: Entry[]): Promise<void> {
  if (!meals.length && !entries.length) return;
  const db = await openDb();
  const tx = db.transaction(['meals', 'entries'], 'readwrite');
  writeRecords(tx, meals, entries);
  return transactionDone(tx);
}

/** Replace is one transaction, so a failed write cannot leave half a backup behind. */
export async function replaceBackupData(
  meals: Meal[],
  entries: Entry[],
  settings: Settings,
): Promise<void> {
  const db = await openDb();
  const tx = db.transaction(['meals', 'entries', 'settings'], 'readwrite');
  tx.objectStore('meals').clear();
  tx.objectStore('entries').clear();
  tx.objectStore('settings').clear();
  writeRecords(tx, meals, entries);
  tx.objectStore('settings').put({ key: 'app', value: settings });
  return transactionDone(tx);
}

function writeRecords(tx: IDBTransaction, meals: Meal[], entries: Entry[]): void {
  const mealStore = tx.objectStore('meals');
  const entryStore = tx.objectStore('entries');
  for (const meal of meals) mealStore.put(meal);
  for (const entry of entries) entryStore.put(entry);
}

function transactionDone(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('The change could not be saved.'));
    tx.onabort = () => reject(tx.error ?? new Error('The change was cancelled.'));
  });
}

export async function storageState(): Promise<StorageInfo> {
  if (!navigator.storage?.estimate) {
    return { usage: 0, quota: 0, persisted: false };
  }
  try {
    const estimate = await navigator.storage.estimate();
    let persisted = false;
    try {
      persisted = navigator.storage.persisted ? await navigator.storage.persisted() : false;
    } catch {
      persisted = false;
    }
    return { usage: estimate.usage ?? 0, quota: estimate.quota ?? 0, persisted };
  } catch {
    return { usage: 0, quota: 0, persisted: false };
  }
}

export async function requestPersistence(): Promise<boolean> {
  try {
    if (!navigator.storage?.persist) return false;
    return await navigator.storage.persist();
  } catch {
    return false;
  }
}
