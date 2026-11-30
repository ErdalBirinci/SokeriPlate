import { describe, expect, it } from 'vitest';
import { buildBackupText, diffBackup, parseBackup } from './backup';
import { decryptBackupText, encryptBackupText } from './crypto';
import type { Entry, GlucoseUnit, Meal, Settings } from './types';

const CREATED = '2026-11-27T09:00:00.000Z';

const meal: Meal = {
  id: 'meal-test',
  name: 'Test Meal',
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

function makeEntry(cgm2hValue: number | null, cgm4hValue: number | null): Entry {
  return {
    id: 'entry-test',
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
    cgm4h: 'red',
    cgm2hValue,
    cgm4hValue,
    notes: '',
    createdAt: CREATED,
  };
}

function makeSettings(unit: GlucoseUnit): Settings {
  return { name: 'Test', unit, targetLow: 70, targetHigh: 180, onboarded: true };
}

describe('backup CGM values', () => {
  // CGM values are stored in mg/dL. Restoring an mmol/L backup used to run the
  // values through toMgdl() a second time, turning 120 mg/dL into 2162 mg/dL.
  it.each(['mmol', 'mgdl'] as const)(
    'keeps mg/dL CGM values intact when the backup unit is %s',
    (unit) => {
      const text = buildBackupText([meal], [makeEntry(120, 210)], makeSettings(unit));
      const parsed = parseBackup(text);

      expect(parsed.settings.unit).toBe(unit);
      expect(parsed.entries).toHaveLength(1);
      expect(parsed.entries[0].cgm2hValue).toBe(120);
      expect(parsed.entries[0].cgm4hValue).toBe(210);
    },
  );

  it('keeps unmeasured CGM values empty after an mmol/L restore', () => {
    const text = buildBackupText([meal], [makeEntry(null, null)], makeSettings('mmol'));
    const parsed = parseBackup(text);

    expect(parsed.entries[0].cgm2hValue).toBeNull();
    expect(parsed.entries[0].cgm4hValue).toBeNull();
  });
});

describe('encrypted backup round-trip', () => {
  it('decrypts and parses the same payload, including optional meal context', async () => {
    const entry: Entry = {
      ...makeEntry(120, 210),
      preBolusMin: 15,
      context: ['home', 'active'],
    };
    const encrypted = await encryptBackupText(
      buildBackupText([meal], [entry], makeSettings('mmol')),
      'e2e-password-123',
    );

    const parsed = parseBackup(await decryptBackupText(encrypted, 'e2e-password-123'));

    expect(parsed.meals[0].id).toBe(meal.id);
    expect(parsed.entries[0]).toMatchObject({
      cgm2hValue: 120,
      cgm4hValue: 210,
      preBolusMin: 15,
      context: ['home', 'active'],
    });
    expect(parsed.settings).toMatchObject({ unit: 'mmol', targetLow: 70, targetHigh: 180 });
  });
});

describe('legacy backup format', () => {
  it('maps old category and context keys before they reach storage', () => {
    const legacyPayload = {
      app: 'SokeriPlate',
      version: 1,
      exportedAt: CREATED,
      settings: { name: 'Alex', unit: 'mgdl', targetLow: 70, targetHigh: 180, onboarded: true },
      meals: [{ ...meal, category: 'ana' }],
      entries: [{ ...makeEntry(120, 210), context: ['ev', 'is'] }],
    };

    const parsed = parseBackup(JSON.stringify(legacyPayload));

    expect(parsed.meals[0].category).toBe('main');
    expect(parsed.entries[0].context).toEqual(['home', 'office']);
    expect(parsed.settings.schemaVersion).toBe(2);
  });

  it('keeps the current schema marker when restoring a new backup', () => {
    const parsed = parseBackup(buildBackupText([meal], [makeEntry(120, 210)], { ...makeSettings('mgdl'), schemaVersion: 2 }));

    expect(parsed.settings.schemaVersion).toBe(2);
  });

  it('moves old demo meal ids to the global catalog while restoring a legacy backup', () => {
    const legacyPayload = {
      app: 'SokeriPlate',
      version: 1,
      exportedAt: CREATED,
      settings: { name: 'Alex', unit: 'mgdl', targetLow: 70, targetHigh: 180, onboarded: true },
      meals: [{ ...meal, id: 'demo-meal-tavuk', name: 'Legacy tavuk' }],
      entries: [{ ...makeEntry(120, 210), mealId: 'demo-meal-tavuk', mealName: 'Legacy tavuk' }],
    };

    const parsed = parseBackup(JSON.stringify(legacyPayload));

    expect(parsed.meals[0]).toMatchObject({ id: 'demo-meal-biryani', name: 'Chicken Biryani' });
    expect(parsed.entries[0]).toMatchObject({ mealId: 'demo-meal-biryani', mealName: 'Chicken Biryani' });
  });
});

describe('backup safety', () => {
  it('previews exactly what a restore will add, change and remove', () => {
    const changedMeal = { ...meal, name: 'Changed Meal' };
    const currentEntry = makeEntry(120, 210);
    const nextEntry = { ...currentEntry, id: 'entry-other' };
    const diff = diffBackup(
      {
        format: 'sokeri-backup',
        formatVersion: 1,
        app: 'plate',
        version: 1,
        exportedAt: CREATED,
        settings: makeSettings('mgdl'),
        meals: [changedMeal],
        entries: [nextEntry],
      },
      [meal],
      [currentEntry],
    );

    expect(diff.meals).toMatchObject({ added: 0, updated: 1, unchanged: 0, removed: 0 });
    expect(diff.entries).toMatchObject({ added: 1, updated: 0, unchanged: 0, removed: 1 });
  });

  it('preserves portion presets through a backup', () => {
    const withVariants = {
      ...meal,
      variants: [
        { id: 'variant-small', label: 'Small plate', portion: 0.8 },
        { id: 'variant-large', label: 'Restaurant portion', portion: 1.6 },
      ],
    };
    const parsed = parseBackup(buildBackupText([withVariants], [makeEntry(120, 210)], makeSettings('mgdl')));

    expect(parsed.meals[0].variants).toEqual(withVariants.variants);
  });

  it('rejects a damaged checksum but still accepts older backups without one', () => {
    const text = buildBackupText([meal], [makeEntry(120, 210)], makeSettings('mgdl'));
    const payload = JSON.parse(text) as Record<string, unknown>;
    payload.integrity = '00000000';

    expect(() => parseBackup(JSON.stringify(payload))).toThrow(/checksum/i);

    delete payload.integrity;
    expect(parseBackup(JSON.stringify(payload)).meals).toHaveLength(1);
  });
});
