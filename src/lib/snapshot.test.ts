import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  createSafetySnapshot,
  getAll,
  getOne,
  getSafetySnapshotInfo,
  openDb,
  put,
  replaceBackupData,
  restoreSafetySnapshot,
} from './db';
import type { Entry, Meal, Settings } from './types';

const CREATED = '2026-11-27T09:00:00.000Z';

const meal: Meal = {
  id: 'snapshot-meal',
  name: 'Snapshot meal',
  emoji: '🍽',
  category: 'main',
  portionLabel: '1 serving',
  carbsG: 40,
  proteinG: 15,
  fatG: 10,
  fiberG: 3,
  notes: '',
  createdAt: CREATED,
  updatedAt: CREATED,
};

const entry: Entry = {
  id: 'snapshot-entry',
  mealId: meal.id,
  mealName: meal.name,
  eatenAt: CREATED,
  portion: 1,
  carbsG: 40,
  bolusUnits: 4,
  bolusKind: 'standard',
  extendedPct: null,
  extendedHours: null,
  cgm2h: 'green',
  cgm4h: 'yellow',
  cgm2hValue: 120,
  cgm4hValue: 170,
  notes: '',
  createdAt: CREATED,
};

const settings: Settings = {
  name: 'Alex',
  unit: 'mgdl',
  targetLow: 70,
  targetHigh: 180,
  onboarded: true,
};

interface SettingsRecord {
  key: string;
  value: Settings;
}

async function reset(): Promise<void> {
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(['meals', 'entries', 'settings', 'snapshots'], 'readwrite');
    tx.objectStore('meals').clear();
    tx.objectStore('entries').clear();
    tx.objectStore('settings').clear();
    tx.objectStore('snapshots').clear();
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

beforeEach(async () => {
  await reset();
  await put('meals', meal);
  await put('entries', entry);
  await put('settings', { key: 'app', value: settings });
});

describe('local safety snapshot', () => {
  it('restores meals, logs and settings after a replace', async () => {
    const info = await createSafetySnapshot('Before replacing with a backup', settings);
    expect(info.reason).toMatch(/before replacing/i);
    expect(await getSafetySnapshotInfo()).toMatchObject({ reason: info.reason });

    const otherMeal = { ...meal, id: 'other-meal', name: 'Other' };
    await replaceBackupData([otherMeal], [{ ...entry, id: 'other-entry', mealId: otherMeal.id }], {
      ...settings,
      name: 'Other profile',
    });

    expect((await getAll<Meal>('meals')).map((item) => item.id)).toEqual(['other-meal']);

    await restoreSafetySnapshot();

    expect((await getAll<Meal>('meals')).map((item) => item.id)).toEqual([meal.id]);
    expect((await getAll<Entry>('entries')).map((item) => item.id)).toEqual([entry.id]);
    expect((await getOne<SettingsRecord>('settings', 'app'))?.value.name).toBe('Alex');
  });

  it('reports no snapshot before one is created', async () => {
    expect(await getSafetySnapshotInfo()).toBeNull();
    await expect(restoreSafetySnapshot()).rejects.toThrow(/no recovery snapshot/i);
  });
});
