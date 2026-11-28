import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  AUTO_SNAPSHOT_KEEP,
  createAutoSnapshot,
  createSafetySnapshot,
  getAll,
  listSnapshots,
  openDb,
  put,
  replaceBackupData,
  restoreSnapshotById,
} from './db';
import type { Entry, Meal, Settings } from './types';

const CREATED = '2026-11-27T09:00:00.000Z';

const meal: Meal = {
  id: 'ring-meal',
  name: 'Ring meal',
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
  id: 'ring-entry',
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
  cgm4h: null,
  cgm2hValue: 120,
  cgm4hValue: null,
  notes: '',
  createdAt: CREATED,
};

const settings: Settings = {
  name: 'Sam',
  unit: 'mgdl',
  targetLow: 70,
  targetHigh: 180,
  onboarded: true,
};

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
});

describe('automatic snapshot ring', () => {
  it('stores one snapshot per day', async () => {
    const first = await createAutoSnapshot(settings, new Date('2026-11-28T10:00:00.000Z'));
    const second = await createAutoSnapshot(settings, new Date('2026-11-28T21:00:00.000Z'));
    expect(first?.kind).toBe('auto');
    expect(first?.entries).toBe(1);
    expect(second).toBeNull();
    expect(await listSnapshots()).toHaveLength(1);
  });

  it('keeps the newest snapshots and prunes the rest', async () => {
    for (let day = 1; day <= AUTO_SNAPSHOT_KEEP + 3; day += 1) {
      const now = new Date(Date.UTC(2026, 10, day, 9));
      await createAutoSnapshot(settings, now);
    }
    const stored = await listSnapshots();
    expect(stored).toHaveLength(AUTO_SNAPSHOT_KEEP);
    expect(stored.every((item) => item.kind === 'auto')).toBe(true);
  });

  it('leaves the manual safety snapshot out of the ring', async () => {
    await createSafetySnapshot('Before a wipe', settings);
    await createAutoSnapshot(settings, new Date('2026-11-28T10:00:00.000Z'));
    const stored = await listSnapshots();
    expect(stored.map((item) => item.kind)).toEqual(['manual', 'auto']);
  });

  it('restores a chosen recovery point', async () => {
    const info = await createAutoSnapshot(settings, new Date('2026-11-28T10:00:00.000Z'));
    await replaceBackupData([{ ...meal, id: 'other' }], [], settings);
    expect((await getAll<Meal>('meals')).map((item) => item.id)).toEqual(['other']);
    await restoreSnapshotById(info!.id);
    expect((await getAll<Meal>('meals')).map((item) => item.id)).toEqual(['ring-meal']);
  });

  it('refuses to restore a missing point', async () => {
    await expect(restoreSnapshotById('auto-2030-01-01')).rejects.toThrow(/no longer stored/i);
  });
});
