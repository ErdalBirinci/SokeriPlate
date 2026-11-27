import { buildDemoMeals } from './seed';
import {
  CATEGORY_ORDER,
  CONTEXT_LABEL,
  CURRENT_SCHEMA_VERSION,
  type Entry,
  type Meal,
  type MealCategory,
  type MealContext,
  type Settings,
} from './types';

/** Storage keys written by the Turkish-only v1 build. */
const LEGACY_CATEGORY: Record<string, MealCategory> = {
  kahvalti: 'breakfast',
  ana: 'main',
  atistirma: 'snack',
  tatli: 'dessert',
  icecek: 'drink',
  diger: 'other',
};

const LEGACY_CONTEXT: Record<string, MealContext> = {
  ev: 'home',
  disari: 'out',
  is: 'office',
  hareket: 'active',
  stres: 'stress',
  uyku: 'sleep',
};

/** Old sample ids mapped to their closest meal in the global catalog. */
const LEGACY_DEMO_MEALS: Record<string, string> = {
  'demo-meal-pizza': 'demo-meal-pizza',
  'demo-meal-tavuk': 'demo-meal-biryani',
  'demo-meal-makarna': 'demo-meal-pasta',
  'demo-meal-mercimek': 'demo-meal-greek-salad',
  'demo-meal-sushi': 'demo-meal-sushi',
  'demo-meal-simit': 'demo-meal-avocado-toast',
  'demo-meal-fasulye': 'demo-meal-pad-thai',
  'demo-meal-lahmacun': 'demo-meal-tacos',
  'demo-meal-meyve': 'demo-meal-berry-bowl',
};

const CURRENT_CATEGORIES = new Set<string>(CATEGORY_ORDER);
const CURRENT_CONTEXTS = new Set<string>(Object.keys(CONTEXT_LABEL));

// Old demo notes were Turkish; English notes use punctuation such as `·` and
// `’`, so only Turkish-specific letters identify a note that must be replaced.
const LEGACY_TEXT = /[\u00c7\u011e\u0130\u00d6\u015e\u00dc\u00e7\u011f\u0131\u00f6\u015f\u00fc]/;

export function normalizeLegacyCategory(value: unknown): MealCategory {
  const key = String(value);
  if (LEGACY_CATEGORY[key]) return LEGACY_CATEGORY[key];
  return CURRENT_CATEGORIES.has(key) ? (key as MealCategory) : 'other';
}

export function normalizeLegacyContext(value: unknown): MealContext | null {
  const key = String(value);
  if (LEGACY_CONTEXT[key]) return LEGACY_CONTEXT[key];
  return CURRENT_CONTEXTS.has(key) ? (key as MealContext) : null;
}

function migratedNote(entry: Entry, target: Meal): string {
  if (!entry.id.startsWith('demo-entry-')) return entry.notes;
  if (entry.id.includes('-live-')) return 'Current log · waiting for a label';
  return LEGACY_TEXT.test(entry.notes) ? target.notes : entry.notes;
}

export interface MigrationResult {
  meals: Meal[];
  entries: Entry[];
  settings: Settings;
  changed: boolean;
}

/**
 * One-time upgrade from the Turkish v1 storage format.
 *
 * User-created meals and logs are kept. Old sample meals are replaced with the
 * global catalog, and logs that referenced them follow the new id and name.
 * Running the migration again is a no-op once the settings marker is current.
 */
export function migrateLegacyData(
  meals: Meal[],
  entries: Entry[],
  settings: Settings,
): MigrationResult {
  if ((settings.schemaVersion ?? 1) >= CURRENT_SCHEMA_VERSION) {
    return { meals, entries, settings, changed: false };
  }

  const demoById = new Map(buildDemoMeals().map((meal) => [meal.id, meal]));
  const storedById = new Map(meals.map((meal) => [meal.id, meal]));
  const targetByLegacyId = new Map<string, Meal>();
  for (const [oldId, newId] of Object.entries(LEGACY_DEMO_MEALS)) {
    const storedTarget = storedById.get(newId);
    const target = storedTarget && storedTarget.id !== oldId ? storedTarget : demoById.get(newId);
    if (target) targetByLegacyId.set(oldId, target);
  }

  // If the new sample already exists, the old sample is redundant. Logs are
  // still remapped below, but the old meal row is not written twice.
  const existingIds = new Set(meals.map((meal) => meal.id));
  const skippedMealIds = new Set(
    meals
      .filter((meal) => {
        const target = targetByLegacyId.get(meal.id);
        return Boolean(target && target.id !== meal.id && existingIds.has(target.id));
      })
      .map((meal) => meal.id),
  );

  const nextMeals: Meal[] = [];
  const writtenMealIds = new Set<string>();
  for (const meal of meals) {
    if (skippedMealIds.has(meal.id)) continue;

    const target = targetByLegacyId.get(meal.id);
    const next: Meal = target
      ? { ...target, createdAt: meal.createdAt || target.createdAt }
      : { ...meal, category: normalizeLegacyCategory(meal.category) };

    if (writtenMealIds.has(next.id)) continue;
    writtenMealIds.add(next.id);
    nextMeals.push(next);
  }

  const nextEntries = entries.map((entry): Entry => {
    const target = targetByLegacyId.get(entry.mealId);
    const next: Entry = target
      ? {
          ...entry,
          mealId: target.id,
          mealName: target.name,
          notes: migratedNote(entry, target),
        }
      : { ...entry };

    if (entry.context !== undefined) {
      const contexts: MealContext[] = [];
      const values = Array.isArray(entry.context) ? entry.context : [entry.context];
      for (const value of values) {
        const normalized = normalizeLegacyContext(value);
        if (normalized && !contexts.includes(normalized)) contexts.push(normalized);
      }
      next.context = contexts;
    }

    return next;
  });

  const rawHigh = Number.isFinite(settings.targetHigh) ? settings.targetHigh : 180;
  const rawLow = Number.isFinite(settings.targetLow) ? settings.targetLow : 70;
  const targetHigh = Math.max(50, Math.min(400, rawHigh));
  const targetLow = Math.max(40, Math.min(rawLow, targetHigh - 10));

  return {
    meals: nextMeals,
    entries: nextEntries,
    settings: { ...settings, targetLow, targetHigh, schemaVersion: CURRENT_SCHEMA_VERSION },
    changed: true,
  };
}
