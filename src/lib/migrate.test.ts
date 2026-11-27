import { describe, expect, it } from 'vitest';
import { migrateLegacyData } from './migrate';
import type { Entry, Meal, MealCategory, MealContext, Settings } from './types';
import { CURRENT_SCHEMA_VERSION } from './types';

const CREATED = '2026-11-20T09:00:00.000Z';

const legacySettings: Settings = {
  name: 'Alex',
  unit: 'mgdl',
  targetLow: 70,
  targetHigh: 180,
  onboarded: true,
};

function legacyMeal(id: string, name: string, category: string): Meal {
  return {
    id,
    name,
    emoji: '🍽',
    category: category as MealCategory,
    portionLabel: '1 serving',
    carbsG: 40,
    proteinG: 15,
    fatG: 10,
    fiberG: 3,
    notes: '',
    createdAt: CREATED,
    updatedAt: CREATED,
  };
}

function legacyEntry(overrides: Partial<Entry> & { id: string; mealId: string; mealName: string }): Entry {
  return {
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
    ...overrides,
  };
}

const OLD_DEMO_KEYS = ['pizza', 'tavuk', 'makarna', 'mercimek', 'sushi', 'simit', 'fasulye', 'lahmacun', 'meyve'];
const oldDemoMeals = OLD_DEMO_KEYS.map((key) =>
  legacyMeal(`demo-meal-${key}`, `Legacy ${key}`, key === 'meyve' ? 'atistirma' : key === 'simit' ? 'kahvalti' : 'ana'),
);

const userMeal = legacyMeal('meal-user-cake', 'User Cake', 'tatli');
const userEntry = legacyEntry({
  id: 'entry-user-cake',
  mealId: 'meal-user-cake',
  mealName: 'User Cake',
  context: ['ev', 'is'] as unknown as MealContext[],
});
const demoEntry = legacyEntry({
  id: 'demo-entry-tavuk-0',
  mealId: 'demo-meal-tavuk',
  mealName: 'Legacy tavuk',
  context: ['ev'] as unknown as MealContext[],
});
const livePizzaEntry = legacyEntry({
  id: 'demo-entry-live-pizza',
  mealId: 'demo-meal-pizza',
  mealName: 'Legacy pizza',
  notes: 'G\u00fcncel kay\u0131t \u00b7 etiket bekliyor',
});

describe('legacy storage migration', () => {
  it('keeps user records while upgrading Turkish keys and replacing old demo meals', () => {
    const result = migrateLegacyData([...oldDemoMeals, userMeal], [userEntry, demoEntry, livePizzaEntry], legacySettings);

    expect(result.changed).toBe(true);
    expect(result.settings.schemaVersion).toBe(CURRENT_SCHEMA_VERSION);

    const user = result.meals.find((meal) => meal.id === 'meal-user-cake');
    expect(user).toMatchObject({ name: 'User Cake', category: 'dessert', carbsG: 40 });

    const names = new Set(result.meals.map((meal) => meal.name));
    expect(names).toEqual(
      new Set([
        'Margherita Pizza',
        'Chicken Biryani',
        'Pasta Bolognese',
        'Beef Tacos',
        'Salmon Sushi',
        'Greek Salad & Pita',
        'Pad Thai',
        'Avocado Toast & Egg',
        'Berry Yogurt Bowl',
        'User Cake',
      ]),
    );
    expect(result.meals.some((meal) => meal.id.startsWith('demo-meal-tavuk'))).toBe(false);

    const keptUserEntry = result.entries.find((entry) => entry.id === 'entry-user-cake');
    expect(keptUserEntry).toMatchObject({
      mealId: 'meal-user-cake',
      mealName: 'User Cake',
      context: ['home', 'office'],
    });

    const migratedDemoEntry = result.entries.find((entry) => entry.id === 'demo-entry-tavuk-0');
    expect(migratedDemoEntry).toMatchObject({
      mealId: 'demo-meal-biryani',
      mealName: 'Chicken Biryani',
      context: ['home'],
    });

    const migratedLiveEntry = result.entries.find((entry) => entry.id === 'demo-entry-live-pizza');
    expect(migratedLiveEntry).toMatchObject({
      mealId: 'demo-meal-pizza',
      mealName: 'Margherita Pizza',
      notes: 'Current log · waiting for a label',
    });
  });

  it('is idempotent after the schema marker is current', () => {
    const once = migrateLegacyData(oldDemoMeals, [demoEntry], legacySettings);
    const twice = migrateLegacyData(once.meals, once.entries, once.settings);

    expect(twice.changed).toBe(false);
    expect(twice.meals).toBe(once.meals);
    expect(twice.entries).toBe(once.entries);
    expect(twice.settings).toBe(once.settings);
  });

  it('does not overwrite an existing global sample with an old sample of the same target', () => {
    const currentBiryani = legacyMeal('demo-meal-biryani', 'My Biryani', 'main');
    const result = migrateLegacyData(
      [legacyMeal('demo-meal-tavuk', 'Legacy tavuk', 'ana'), currentBiryani],
      [demoEntry],
      legacySettings,
    );

    expect(result.meals.filter((meal) => meal.name === 'My Biryani')).toHaveLength(1);
    expect(result.meals.find((meal) => meal.id === 'demo-meal-biryani')).toEqual(currentBiryani);
    expect(result.entries[0]).toMatchObject({ mealId: 'demo-meal-biryani', mealName: 'My Biryani' });
  });

  it('normalizes unknown legacy keys instead of leaving invalid categories or contexts', () => {
    const meal = legacyMeal('meal-old-unknown', 'Old Meal', 'bilinmeyen');
    const entry = legacyEntry({
      id: 'entry-old-unknown',
      mealId: meal.id,
      mealName: meal.name,
      context: ['bilinmeyen'] as unknown as MealContext[],
    });

    const result = migrateLegacyData([meal], [entry], legacySettings);

    expect(result.meals[0].category).toBe('other');
    expect(result.entries[0].context).toEqual([]);
  });

  it('keeps the target range inside the supported range while migrating', () => {
    const result = migrateLegacyData([], [], { ...legacySettings, targetLow: 500, targetHigh: 600 });

    expect(result.settings).toMatchObject({ targetLow: 390, targetHigh: 400 });
  });
});
