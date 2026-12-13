import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  clearStore,
  createAutoSnapshot as saveAutoSnapshot,
  createSafetySnapshot as saveSafetySnapshot,
  getAll,
  getOne,
  getSafetySnapshotInfo,
  listSnapshots,
  mergeBackupData,
  put,
  putMany,
  remove,
  replaceBackupData,
  restoreSafetySnapshot as restoreSnapshotFromDb,
  restoreSnapshotById,
  storageState,
  type SafetySnapshotInfo,
  type SnapshotSummary,
  type StorageInfo,
} from '../lib/db';
import { uid } from '../lib/format';
import { migrateLegacyData } from '../lib/migrate';
import { buildDemoData } from '../lib/seed';
import {
  hasAppLock,
  removeAppLock,
  setAppLock,
  verifyAppLock,
} from '../lib/lock';
import {
  autoLockEnabled as readAutoLock,
  hideValuesEnabled as readHideValues,
  setAutoLockPreference,
  setHideValuesPreference,
} from '../lib/privacy';
import type { BackupPayload, Entry, EntryInput, ImportMode, Meal, MealInput, Settings } from '../lib/types';
import { DEFAULT_SETTINGS } from '../lib/types';
import { takeLegacyReminderOptIn } from '../lib/reminders';

interface SettingsRecord {
  key: string;
  value: Settings;
}

interface AppContextValue {
  ready: boolean;
  error: string | null;
  settings: Settings;
  meals: Meal[];
  entries: Entry[];
  storage: StorageInfo;
  saveMeal: (input: MealInput, id?: string) => Promise<Meal>;
  deleteMeal: (id: string) => Promise<void>;
  saveEntry: (input: EntryInput, id?: string) => Promise<Entry>;
  updateEntry: (id: string, patch: Partial<Entry>) => Promise<void>;
  deleteEntry: (id: string) => Promise<void>;
  undoDelete: () => Promise<void>;
  canUndo: boolean;
  locked: boolean;
  lockEnabled: boolean;
  unlockApp: (passcode: string) => Promise<boolean>;
  lockApp: () => void;
  enableAppLock: (passcode: string) => Promise<void>;
  disableAppLock: () => void;
  updateSettings: (patch: Partial<Settings>) => Promise<void>;
  loadDemo: () => Promise<void>;
  clearDemo: () => Promise<void>;
  clearData: () => Promise<void>;
  importBackup: (payload: BackupPayload, mode?: ImportMode) => Promise<void>;
  safetySnapshot: SafetySnapshotInfo | null;
  createSafetySnapshot: (reason: string) => Promise<SafetySnapshotInfo>;
  restoreSafetySnapshot: () => Promise<void>;
  snapshots: SnapshotSummary[];
  refreshSnapshots: () => Promise<void>;
  captureAutoSnapshot: () => Promise<SnapshotSummary | null>;
  restoreSnapshot: (id: string) => Promise<void>;
  autoLock: boolean;
  setAutoLock: (enabled: boolean) => void;
  hideValues: boolean;
  setHideValues: (enabled: boolean) => void;
  reloadStorage: () => Promise<void>;
  retry: () => void;
}

const AppContext = createContext<AppContextValue | null>(null);

const byName = (a: Meal, b: Meal) => a.name.localeCompare(b.name, 'en');
const byDate = (a: Entry, b: Entry) => b.eatenAt.localeCompare(a.eatenAt);

export function AppProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const [meals, setMeals] = useState<Meal[]>([]);
  const [entries, setEntries] = useState<Entry[]>([]);
  const [storage, setStorage] = useState<StorageInfo>({ usage: 0, quota: 0, persisted: false });
  const [attempt, setAttempt] = useState(0);
  const [canUndo, setCanUndo] = useState(false);
  const [lockEnabled, setLockEnabled] = useState(() => hasAppLock());
  const [locked, setLocked] = useState(lockEnabled);
  const [safetySnapshot, setSafetySnapshot] = useState<SafetySnapshotInfo | null>(null);
  const [snapshots, setSnapshots] = useState<SnapshotSummary[]>([]);
  const [autoLock, setAutoLockState] = useState(() => readAutoLock());
  const [hideValues, setHideValuesState] = useState(() => readHideValues());
  const lastDeleted = useRef<{ kind: 'meal'; item: Meal } | { kind: 'entry'; item: Entry } | null>(null);

  const settingsRef = useRef(settings);
  const mealsRef = useRef(meals);
  const entriesRef = useRef(entries);
  settingsRef.current = settings;
  mealsRef.current = meals;
  entriesRef.current = entries;

  const refreshStorage = useCallback(async () => {
    const next = await storageState();
    setStorage(next);
  }, []);

  const refresh = useCallback(
    async (withStorage = true) => {
      const [storedMeals, storedEntries, record, info] = await Promise.all([
        getAll<Meal>('meals'),
        getAll<Entry>('entries'),
        getOne<SettingsRecord>('settings', 'app'),
        withStorage ? storageState() : Promise.resolve(null),
      ]);
      const stored = record?.value;
      const nextSettings: Settings = { ...DEFAULT_SETTINGS, ...(stored ?? {}) };
      // The reminder opt-in used to live in localStorage only; adopt it once so
      // an upgrade does not silently switch notifications off.
      if (stored && stored.reminders === undefined && takeLegacyReminderOptIn()) {
        nextSettings.reminders = true;
        await put('settings', { key: 'app', value: nextSettings });
      }
      const migrated = migrateLegacyData(storedMeals, storedEntries, nextSettings);
      let finalInfo = info;
      if (migrated.changed) {
        await replaceBackupData(migrated.meals, migrated.entries, migrated.settings);
        if (withStorage) finalInfo = await storageState();
      }
      setMeals([...migrated.meals].sort(byName));
      setEntries([...migrated.entries].sort(byDate));
      settingsRef.current = migrated.settings;
      setSettings(migrated.settings);
      if (finalInfo) setStorage(finalInfo);
    },
    [],
  );

  useEffect(() => {
    let active = true;
    setReady(false);
    setError(null);
    refresh()
      .catch((err: unknown) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Data could not be loaded.');
      })
      .finally(() => {
        if (active) setReady(true);
      });
    return () => {
      active = false;
    };
  }, [refresh, attempt]);

  useEffect(() => {
    let active = true;
    void getSafetySnapshotInfo()
      .then((info) => {
        if (active) setSafetySnapshot(info);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  const updateSettings = useCallback(async (patch: Partial<Settings>) => {
    const next: Settings = { ...settingsRef.current, ...patch };
    await put('settings', { key: 'app', value: next });
    settingsRef.current = next;
    setSettings(next);
  }, []);

  const saveMeal = useCallback(async (input: MealInput, id?: string) => {
    const existing = id ? mealsRef.current.find((meal) => meal.id === id) : undefined;
    const now = new Date().toISOString();
    const meal: Meal = {
      ...input,
      name: input.name.trim(),
      id: existing?.id ?? uid('meal'),
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
    };
    await put('meals', meal);
    // Logs keep a denormalised meal name for deleted meals; keep them in sync
    // while the meal still exists so a rename is visible in past logs too.
    const renamedEntries =
      existing && existing.name !== meal.name
        ? entriesRef.current
            .filter((entry) => entry.mealId === meal.id)
            .map((entry) => ({ ...entry, mealName: meal.name }))
        : [];
    if (renamedEntries.length) {
      await putMany('entries', renamedEntries);
    }
    setMeals((prev) => [...prev.filter((item) => item.id !== meal.id), meal].sort(byName));
    if (renamedEntries.length) {
      const names = new Map(renamedEntries.map((entry) => [entry.id, entry.mealName]));
      setEntries((prev) =>
        prev.map((entry) => (names.has(entry.id) ? { ...entry, mealName: names.get(entry.id)! } : entry)),
      );
    }
    void refreshStorage();
    return meal;
  }, [refreshStorage]);

  const deleteMeal = useCallback(async (id: string) => {
    const item = mealsRef.current.find((meal) => meal.id === id);
    await remove('meals', id);
    if (item) {
      lastDeleted.current = { kind: 'meal', item };
      setCanUndo(true);
    }
    setMeals((prev) => prev.filter((meal) => meal.id !== id));
    void refreshStorage();
  }, [refreshStorage]);

  const saveEntry = useCallback(async (input: EntryInput, id?: string) => {
    const existing = id ? entriesRef.current.find((entry) => entry.id === id) : undefined;
    const meal = mealsRef.current.find((item) => item.id === input.mealId);
    if (!meal && !existing) {
      throw new Error('This meal could not be found. It may have been deleted.');
    }
    const portion = Math.max(0.1, input.portion);
    const entry: Entry = {
      ...input,
      portion,
      id: existing?.id ?? uid('entry'),
      mealName: meal?.name ?? existing?.mealName ?? 'Deleted meal',
      carbsG: meal ? Math.round(meal.carbsG * portion) : existing?.carbsG ?? 0,
      bolusUnits: Math.max(0, input.bolusUnits),
      createdAt: existing?.createdAt ?? new Date().toISOString(),
    };
    await put('entries', entry);
    setEntries((prev) => [entry, ...prev.filter((item) => item.id !== entry.id)].sort(byDate));
    void refreshStorage();
    return entry;
  }, [refreshStorage]);

  const updateEntry = useCallback(async (id: string, patch: Partial<Entry>) => {
    const current = entriesRef.current.find((entry) => entry.id === id);
    if (!current) throw new Error('Log not found.');
    const next: Entry = { ...current, ...patch, id: current.id, createdAt: current.createdAt };
    await put('entries', next);
    setEntries((prev) => prev.map((entry) => (entry.id === id ? next : entry)).sort(byDate));
    void refreshStorage();
  }, [refreshStorage]);

  const deleteEntry = useCallback(async (id: string) => {
    const item = entriesRef.current.find((entry) => entry.id === id);
    await remove('entries', id);
    if (item) {
      lastDeleted.current = { kind: 'entry', item };
      setCanUndo(true);
    }
    setEntries((prev) => prev.filter((entry) => entry.id !== id));
    void refreshStorage();
  }, [refreshStorage]);

  const undoDelete = useCallback(async () => {
    const deleted = lastDeleted.current;
    if (!deleted) return;
    if (deleted.kind === 'meal') {
      await put('meals', deleted.item);
      setMeals((prev) => [...prev.filter((meal) => meal.id !== deleted.item.id), deleted.item].sort(byName));
    } else {
      await put('entries', deleted.item);
      setEntries((prev) => [deleted.item, ...prev.filter((entry) => entry.id !== deleted.item.id)].sort(byDate));
    }
    lastDeleted.current = null;
    setCanUndo(false);
    void refreshStorage();
  }, [refreshStorage]);

  const loadDemo = useCallback(async () => {
    const demo = buildDemoData();
    // Remove only earlier sample records; user-created meals and logs stay put.
    await Promise.all([
      ...mealsRef.current.filter((meal) => meal.id.startsWith('demo-meal-')).map((meal) => remove('meals', meal.id)),
      ...entriesRef.current
        .filter((entry) => entry.id.startsWith('demo-entry-'))
        .map((entry) => remove('entries', entry.id)),
    ]);
    await putMany('meals', demo.meals);
    await putMany('entries', demo.entries);
    await refresh();
  }, [refresh]);

  const clearDemo = useCallback(async () => {
    // Remove the sample week and nothing the visitor made themselves.
    await Promise.all([
      ...mealsRef.current.filter((meal) => meal.id.startsWith('demo-meal-')).map((meal) => remove('meals', meal.id)),
      ...entriesRef.current
        .filter((entry) => entry.id.startsWith('demo-entry-'))
        .map((entry) => remove('entries', entry.id)),
    ]);
    await refresh();
  }, [refresh]);

  const clearData = useCallback(async () => {
    if (mealsRef.current.length || entriesRef.current.length) {
      const info = await saveSafetySnapshot('Before deleting all records', settingsRef.current);
      setSafetySnapshot(info);
    }
    await clearStore('meals');
    await clearStore('entries');
    lastDeleted.current = null;
    setCanUndo(false);
    await refresh();
  }, [refresh]);

  const refreshSnapshots = useCallback(async () => {
    setSnapshots(await listSnapshots());
  }, []);

  useEffect(() => {
    let active = true;
    void listSnapshots()
      .then((items) => {
        if (active) setSnapshots(items);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  const createSafetySnapshot = useCallback(
    async (reason: string) => {
      const info = await saveSafetySnapshot(reason, settingsRef.current);
      setSafetySnapshot(info);
      await refreshSnapshots();
      return info;
    },
    [refreshSnapshots],
  );

  /** One recovery point per day, so a week of history exists without any user action. */
  const captureAutoSnapshot = useCallback(async () => {
    const created = await saveAutoSnapshot(settingsRef.current);
    await refreshSnapshots();
    return created;
  }, [refreshSnapshots]);

  const restoreSnapshot = useCallback(
    async (id: string) => {
      await restoreSnapshotById(id);
      await refresh();
      await refreshSnapshots();
      lastDeleted.current = null;
      setCanUndo(false);
    },
    [refresh, refreshSnapshots],
  );

  const restoreSafetySnapshot = useCallback(async () => {
    await restoreSnapshotFromDb();
    await refresh();
    lastDeleted.current = null;
    setCanUndo(false);
  }, [refresh]);

  const importBackup = useCallback(
    async (payload: BackupPayload, mode: ImportMode = 'replace') => {
      const info = await saveSafetySnapshot(
        mode === 'replace' ? 'Before replacing with a backup' : 'Before merging a backup',
        settingsRef.current,
      );
      setSafetySnapshot(info);
      if (mode === 'replace') {
        // A backup carries records, not this browser's notification permission,
        // so the reminder opt-in stays whatever the user chose on this device.
        await replaceBackupData(payload.meals, payload.entries, {
          ...payload.settings,
          reminders: settingsRef.current.reminders === true,
        });
      } else {
        // Merge keeps this device's profile/targets; imported records win on the same id.
        await mergeBackupData(payload.meals, payload.entries);
      }
      await refresh();
      await refreshSnapshots();
      lastDeleted.current = null;
      setCanUndo(false);
    },
    [refresh, refreshSnapshots],
  );

  const setAutoLock = useCallback((enabled: boolean) => {
    setAutoLockPreference(enabled);
    setAutoLockState(enabled);
  }, []);

  const setHideValues = useCallback((enabled: boolean) => {
    setHideValuesPreference(enabled);
    setHideValuesState(enabled);
  }, []);

  const reloadStorage = useCallback(async () => {
    await refreshStorage();
  }, [refreshStorage]);

  const retry = useCallback(() => setAttempt((value) => value + 1), []);

  const unlockApp = useCallback(async (passcode: string) => {
    const ok = await verifyAppLock(passcode);
    if (ok) setLocked(false);
    return ok;
  }, []);

  const lockApp = useCallback(() => {
    if (lockEnabled) setLocked(true);
  }, [lockEnabled]);

  const enableAppLock = useCallback(async (passcode: string) => {
    await setAppLock(passcode);
    setLockEnabled(true);
    setLocked(false);
  }, []);

  const disableAppLock = useCallback(() => {
    removeAppLock();
    setLockEnabled(false);
    setLocked(false);
  }, []);

  const value = useMemo<AppContextValue>(
    () => ({
      ready,
      error,
      settings,
      meals,
      entries,
      storage,
      saveMeal,
      deleteMeal,
      saveEntry,
      updateEntry,
      deleteEntry,
      undoDelete,
      canUndo,
      locked,
      lockEnabled,
      unlockApp,
      lockApp,
      enableAppLock,
      disableAppLock,
      updateSettings,
      loadDemo,
      clearDemo,
      clearData,
      importBackup,
      safetySnapshot,
      createSafetySnapshot,
      restoreSafetySnapshot,
      snapshots,
      refreshSnapshots,
      captureAutoSnapshot,
      restoreSnapshot,
      autoLock,
      setAutoLock,
      hideValues,
      setHideValues,
      reloadStorage,
      retry,
    }),
    [
      ready,
      error,
      settings,
      meals,
      entries,
      storage,
      saveMeal,
      deleteMeal,
      saveEntry,
      updateEntry,
      deleteEntry,
      undoDelete,
      canUndo,
      locked,
      lockEnabled,
      unlockApp,
      lockApp,
      enableAppLock,
      disableAppLock,
      updateSettings,
      loadDemo,
      clearDemo,
      clearData,
      importBackup,
      safetySnapshot,
      createSafetySnapshot,
      restoreSafetySnapshot,
      snapshots,
      refreshSnapshots,
      captureAutoSnapshot,
      restoreSnapshot,
      autoLock,
      setAutoLock,
      hideValues,
      setHideValues,
      reloadStorage,
      retry,
    ],
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppContextValue {
  const context = useContext(AppContext);
  if (!context) throw new Error('useApp must be used inside AppProvider.');
  return context;
}
