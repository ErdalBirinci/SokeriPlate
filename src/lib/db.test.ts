import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { getAll, getOne, mergeBackupData, openDb, put, replaceBackupData } from './db';
import type { Entry, Meal, Settings } from './types';

const CREATED = '2026-11-27T09:00:00.000Z';

const currentMeal: Meal = {
  id: 'current-meal',
  name: 'Mevcut Yemek',
  emoji: '🍽',
  category: 'ana',
  portionLabel: '1 porsiyon',
  carbsG: 40,
  proteinG: 15,
  fatG: 10,
  fiberG: 3,
  notes: '',
  createdAt: CREATED,
  updatedAt: CREATED,
};

const importedMeal: Meal = {
  ...currentMeal,
  id: 'imported-meal',
  name: 'Gelen Yemek',
};

function makeEntry(id: string, mealId: string): Entry {
  return {
    id,
    mealId,
    mealName: 'Test',
    eatenAt: CREATED,
    portion: 1,
    carbsG: 40,
    bolusUnits: 4,
    bolusKind: 'standard',
    extendedPct: null,
    extendedHours: null,
    cgm2h: 'green',
    cgm4h: 'red',
    cgm2hValue: 120,
    cgm4hValue: 210,
    notes: '',
    createdAt: CREATED,
  };
}

const currentSettings: Settings = {
  name: 'Ece',
  unit: 'mgdl',
  targetLow: 70,
  targetHigh: 180,
  onboarded: true,
};

interface SettingsRecord {
  key: string;
  value: Settings;
}

async function resetDb(): Promise<void> {
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(['meals', 'entries', 'settings'], 'readwrite');
    tx.objectStore('meals').clear();
    tx.objectStore('entries').clear();
    tx.objectStore('settings').clear();
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

beforeEach(async () => {
  await resetDb();
  await put('meals', currentMeal);
  await put('entries', makeEntry('current-entry', currentMeal.id));
  await put('settings', { key: 'app', value: currentSettings });
});

describe('backup merge', () => {
  it('adds imported records without deleting what is already on the device', async () => {
    await mergeBackupData([importedMeal], [makeEntry('imported-entry', importedMeal.id)]);

    const meals = await getAll<Meal>('meals');
    const entries = await getAll<Entry>('entries');

    expect(meals.map((meal) => meal.id).sort()).toEqual([currentMeal.id, importedMeal.id].sort());
    expect(entries.map((entry) => entry.id).sort()).toEqual(['current-entry', 'imported-entry']);
    expect((await getOne<SettingsRecord>('settings', 'app'))?.value.name).toBe('Ece');
  });

  it('updates a record with the same id and keeps the count unchanged', async () => {
    await mergeBackupData([{ ...currentMeal, name: 'Güncellenmiş Yemek' }], []);

    const meals = await getAll<Meal>('meals');
    expect(meals).toHaveLength(1);
    expect(meals[0].name).toBe('Güncellenmiş Yemek');
  });
});

describe('backup replace', () => {
  it('replaces meals, entries and settings together', async () => {
    const nextSettings: Settings = { ...currentSettings, name: 'Yeni Profil', unit: 'mmol' };

    await replaceBackupData([importedMeal], [makeEntry('imported-entry', importedMeal.id)], nextSettings);

    expect((await getAll<Meal>('meals')).map((meal) => meal.id)).toEqual([importedMeal.id]);
    expect((await getAll<Entry>('entries')).map((entry) => entry.id)).toEqual(['imported-entry']);
    expect((await getOne<SettingsRecord>('settings', 'app'))?.value).toEqual(nextSettings);
  });
});
