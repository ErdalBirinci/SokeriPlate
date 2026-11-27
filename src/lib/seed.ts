import { round } from './format';
import type { Entry, Meal, MealCategory, TrafficLight } from './types';

type Outcome = [TrafficLight, TrafficLight];

interface DemoMeal {
  key: string;
  name: string;
  emoji: string;
  category: MealCategory;
  portionLabel: string;
  carbsG: number;
  proteinG: number;
  fatG: number;
  fiberG: number;
  notes: string;
  outcomes: Outcome[];
  bolusFactor: number;
  dual?: boolean;
}

const DEMO_MEALS: DemoMeal[] = [
  {
    key: 'pizza',
    name: 'Pizza Margherita',
    emoji: '🍕',
    category: 'ana',
    portionLabel: '1 orta boy · 2 dilim',
    carbsG: 58,
    proteinG: 16,
    fatG: 17,
    fiberG: 3,
    notes: 'İnce hamur, ekstra peynir yok',
    outcomes: [
      ['green', 'red'],
      ['green', 'yellow'],
      ['yellow', 'red'],
      ['green', 'green'],
      ['green', 'red'],
    ],
    bolusFactor: 0.95,
    dual: true,
  },
  {
    key: 'tavuk',
    name: 'Izgara Tavuk & Bulgur',
    emoji: '🍗',
    category: 'ana',
    portionLabel: '1 tabak · 350 g',
    carbsG: 46,
    proteinG: 38,
    fatG: 12,
    fiberG: 7,
    notes: 'Yoğurtlu, az yağlı',
    outcomes: [
      ['green', 'green'],
      ['green', 'yellow'],
      ['green', 'green'],
      ['yellow', 'green'],
    ],
    bolusFactor: 1.05,
  },
  {
    key: 'makarna',
    name: 'Makarna Bolonez',
    emoji: '🍝',
    category: 'ana',
    portionLabel: '1 porsiyon · 320 g',
    carbsG: 62,
    proteinG: 26,
    fatG: 18,
    fiberG: 4,
    notes: 'Ev yapımı, bolonez soslu',
    outcomes: [
      ['green', 'yellow'],
      ['green', 'red'],
      ['yellow', 'yellow'],
      ['green', 'red'],
    ],
    bolusFactor: 1,
    dual: true,
  },
  {
    key: 'mercimek',
    name: 'Mercimek Çorbası & Ekmek',
    emoji: '🥣',
    category: 'ana',
    portionLabel: '1 kase + 1 dilim',
    carbsG: 44,
    proteinG: 15,
    fatG: 7,
    fiberG: 9,
    notes: 'Tam buğday ekmeği',
    outcomes: [
      ['green', 'green'],
      ['green', 'green'],
      ['green', 'yellow'],
      ['green', 'green'],
    ],
    bolusFactor: 1.1,
  },
  {
    key: 'sushi',
    name: 'Sushi · 8 parça',
    emoji: '🍣',
    category: 'ana',
    portionLabel: '8 parça + soya',
    carbsG: 52,
    proteinG: 22,
    fatG: 7,
    fiberG: 2,
    notes: 'Somon avokado, pirinç',
    outcomes: [
      ['green', 'yellow'],
      ['green', 'green'],
      ['yellow', 'green'],
      ['green', 'yellow'],
    ],
    bolusFactor: 1,
  },
  {
    key: 'simit',
    name: 'Simit & Beyaz Peynir',
    emoji: '🥨',
    category: 'kahvalti',
    portionLabel: '1 simit + 40 g peynir',
    carbsG: 47,
    proteinG: 16,
    fatG: 13,
    fiberG: 2,
    notes: 'Sabah kahvaltısı',
    outcomes: [
      ['yellow', 'yellow'],
      ['green', 'yellow'],
      ['yellow', 'red'],
      ['green', 'green'],
    ],
    bolusFactor: 0.95,
  },
  {
    key: 'fasulye',
    name: 'Kuru Fasulye & Pilav',
    emoji: '🍛',
    category: 'ana',
    portionLabel: '1 tabak · 380 g',
    carbsG: 68,
    proteinG: 21,
    fatG: 11,
    fiberG: 12,
    notes: 'Tereyağlı pirinç pilavı',
    outcomes: [
      ['green', 'red'],
      ['yellow', 'yellow'],
      ['green', 'yellow'],
      ['green', 'red'],
    ],
    bolusFactor: 0.9,
    dual: true,
  },
  {
    key: 'lahmacun',
    name: 'Lahmacun · 2 adet',
    emoji: '🫓',
    category: 'ana',
    portionLabel: '2 adet + bol yeşillik',
    carbsG: 54,
    proteinG: 19,
    fatG: 16,
    fiberG: 3,
    notes: 'Limonlu, acısız',
    outcomes: [
      ['green', 'red'],
      ['green', 'yellow'],
      ['yellow', 'yellow'],
    ],
    bolusFactor: 1,
    dual: true,
  },
  {
    key: 'meyve',
    name: 'Yoğurtlu Meyve Kâsesi',
    emoji: '🍓',
    category: 'atistirma',
    portionLabel: '1 kâse · 250 g',
    carbsG: 33,
    proteinG: 11,
    fatG: 5,
    fiberG: 6,
    notes: 'Çilek, yaban mersini, süzme yoğurt',
    outcomes: [
      ['green', 'green'],
      ['green', 'yellow'],
      ['green', 'green'],
    ],
    bolusFactor: 1.15,
  },
];

const HOURS = [8, 13, 19, 20, 12, 18, 21, 9];
const MINUTES = [10, 25, 40, 5];

function demoGlucose(light: TrafficLight | null, seed: number): number | null {
  if (!light) return null;
  const base = light === 'green' ? 118 : light === 'yellow' ? 174 : 238;
  return Math.round(base + (seed % 5) * 8);
}

function buildEntry(
  meal: DemoMeal,
  id: string,
  eatenAt: Date,
  portion: number,
  twoHour: TrafficLight | null,
  fourHour: TrafficLight | null,
  seed: number,
  live = false,
): Entry {
  const carbs = Math.round(meal.carbsG * portion);
  const bolus = round((carbs / 10) * meal.bolusFactor + (seed % 3) * 0.2, 1);
  const notes = live ? 'Güncel kayıt · etiket bekliyor' : seed % 2 === 0 ? meal.notes : '';

  return {
    id,
    mealId: `demo-meal-${meal.key}`,
    mealName: meal.name,
    eatenAt: eatenAt.toISOString(),
    portion,
    carbsG: carbs,
    bolusUnits: bolus,
    bolusKind: meal.dual ? 'dual' : 'standard',
    extendedPct: meal.dual ? 35 : null,
    extendedHours: meal.dual ? 3 : null,
    cgm2h: twoHour,
    cgm4h: fourHour,
    cgm2hValue: demoGlucose(twoHour, seed + 1),
    cgm4hValue: demoGlucose(fourHour, seed + 4),
    notes,
    createdAt: eatenAt.toISOString(),
  };
}

/**
 * Deterministic sample data so the memory, delayed-rise warnings and
 * analytics can be explored immediately. Fixed ids keep it idempotent.
 */
export function buildDemoData(): { meals: Meal[]; entries: Entry[] } {
  const now = new Date();
  const stamp = now.toISOString();

  const meals: Meal[] = DEMO_MEALS.map((meal) => ({
    id: `demo-meal-${meal.key}`,
    name: meal.name,
    emoji: meal.emoji,
    category: meal.category,
    portionLabel: meal.portionLabel,
    carbsG: meal.carbsG,
    proteinG: meal.proteinG,
    fatG: meal.fatG,
    fiberG: meal.fiberG,
    notes: meal.notes,
    createdAt: stamp,
    updatedAt: stamp,
  }));

  const entries: Entry[] = [];

  DEMO_MEALS.forEach((meal, mealIndex) => {
    meal.outcomes.forEach(([twoHour, fourHour], outcomeIndex) => {
      const eaten = new Date(now);
      const daysAgo = 1 + ((mealIndex * 3 + outcomeIndex * 5) % 24);
      eaten.setDate(eaten.getDate() - daysAgo);
      eaten.setHours(
        HOURS[(mealIndex + outcomeIndex) % HOURS.length],
        MINUTES[(mealIndex + outcomeIndex) % MINUTES.length],
        0,
        0,
      );
      const portion = outcomeIndex === 2 ? 1.5 : 1;
      entries.push(
        buildEntry(
          meal,
          `demo-entry-${meal.key}-${outcomeIndex}`,
          eaten,
          portion,
          twoHour,
          fourHour,
          mealIndex * 3 + outcomeIndex,
        ),
      );
    });
  });

  // A live pizza log that already has a 2h label but is waiting for the 4h one.
  entries.push(
    buildEntry(
      DEMO_MEALS[0],
      'demo-entry-live-pizza',
      new Date(now.getTime() - 5.4 * 3_600_000),
      1,
      'green',
      null,
      2,
      true,
    ),
  );

  // A very recent log with no labels yet — the normal "just ate" state.
  entries.push(
    buildEntry(
      DEMO_MEALS[1],
      'demo-entry-live-chicken',
      new Date(now.getTime() - 1.2 * 3_600_000),
      1,
      null,
      null,
      1,
      true,
    ),
  );

  return { meals, entries };
}
