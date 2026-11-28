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
    name: 'Margherita Pizza',
    emoji: '🍕',
    category: 'main',
    portionLabel: '2 slices · medium',
    carbsG: 58,
    proteinG: 16,
    fatG: 17,
    fiberG: 3,
    notes: 'Thin crust, no extra cheese',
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
    key: 'biryani',
    name: 'Chicken Biryani',
    emoji: '🍛',
    category: 'main',
    portionLabel: '1 plate · 380 g',
    carbsG: 64,
    proteinG: 32,
    fatG: 18,
    fiberG: 5,
    notes: 'Basmati rice with yogurt raita',
    outcomes: [
      ['green', 'green'],
      ['green', 'yellow'],
      ['green', 'red'],
      ['yellow', 'yellow'],
      ['green', 'red'],
    ],
    bolusFactor: 0.95,
    dual: true,
  },
  {
    key: 'pasta',
    name: 'Pasta Bolognese',
    emoji: '🍝',
    category: 'main',
    portionLabel: '1 serving · 320 g',
    carbsG: 62,
    proteinG: 26,
    fatG: 18,
    fiberG: 4,
    notes: 'Homemade with slow-cooked sauce',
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
    key: 'tacos',
    name: 'Beef Tacos',
    emoji: '🌮',
    category: 'main',
    portionLabel: '2 tacos · 240 g',
    carbsG: 42,
    proteinG: 26,
    fatG: 20,
    fiberG: 6,
    notes: 'Corn tortillas, salsa, no sour cream',
    outcomes: [
      ['green', 'green'],
      ['green', 'red'],
      ['yellow', 'yellow'],
      ['green', 'yellow'],
    ],
    bolusFactor: 1,
    dual: true,
  },
  {
    key: 'sushi',
    name: 'Salmon Sushi',
    emoji: '🍣',
    category: 'main',
    portionLabel: '8 pieces + soy sauce',
    carbsG: 52,
    proteinG: 22,
    fatG: 7,
    fiberG: 2,
    notes: 'Salmon and avocado roll, rice',
    outcomes: [
      ['green', 'yellow'],
      ['green', 'green'],
      ['yellow', 'green'],
      ['green', 'yellow'],
    ],
    bolusFactor: 1,
  },
  {
    key: 'greek-salad',
    name: 'Greek Salad & Pita',
    emoji: '🥗',
    category: 'main',
    portionLabel: '1 bowl + whole-wheat pita',
    carbsG: 38,
    proteinG: 14,
    fatG: 19,
    fiberG: 8,
    notes: 'Feta, olives and whole-wheat pita',
    outcomes: [
      ['green', 'green'],
      ['green', 'yellow'],
      ['green', 'green'],
    ],
    bolusFactor: 1.1,
  },
  {
    key: 'pad-thai',
    name: 'Pad Thai',
    emoji: '🍜',
    category: 'main',
    portionLabel: '1 plate · 350 g',
    carbsG: 58,
    proteinG: 22,
    fatG: 16,
    fiberG: 4,
    notes: 'Rice noodles, peanuts and tamarind',
    outcomes: [
      ['green', 'yellow'],
      ['green', 'red'],
      ['yellow', 'yellow'],
    ],
    bolusFactor: 1,
    dual: true,
  },
  {
    key: 'avocado-toast',
    name: 'Avocado Toast & Egg',
    emoji: '🥑',
    category: 'breakfast',
    portionLabel: '2 slices · 240 g',
    carbsG: 34,
    proteinG: 16,
    fatG: 18,
    fiberG: 9,
    notes: 'Sourdough, poached egg and chili flakes',
    outcomes: [
      ['green', 'green'],
      ['green', 'yellow'],
      ['green', 'green'],
    ],
    bolusFactor: 1.1,
  },
  {
    key: 'berry-bowl',
    name: 'Berry Yogurt Bowl',
    emoji: '🍓',
    category: 'snack',
    portionLabel: '1 bowl · 250 g',
    carbsG: 33,
    proteinG: 11,
    fatG: 5,
    fiberG: 6,
    notes: 'Strawberries, blueberries and Greek yogurt',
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

/**
 * Pre-bolus minutes for some logs, none for others, so the analytics panel
 * has a real comparison instead of its empty state.
 */
const PRE_BOLUS: Record<string, Array<number | null>> = {
  pizza: [20, null, null, 15, null],
  biryani: [15, 20, null, null, null],
  sushi: [null, 15, 18, null],
  'greek-salad': [15, null, null],
  'berry-bowl': [null, 18, null],
};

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
  preBolusMin: number | null,
  live = false,
): Entry {
  const carbs = Math.round(meal.carbsG * portion);
  const bolus = round((carbs / 10) * meal.bolusFactor + (seed % 3) * 0.2, 1);
  const notes = live ? 'Current log · waiting for a label' : seed % 2 === 0 ? meal.notes : '';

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
    preBolusMin,
    createdAt: eatenAt.toISOString(),
  };
}

/**
 * Deterministic sample data so the memory, delayed-rise warnings and
 * analytics can be explored immediately. Fixed ids keep it idempotent.
 */
export function buildDemoMeals(stamp = new Date().toISOString()): Meal[] {
  return DEMO_MEALS.map((meal) => ({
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
}

export function buildDemoData(): { meals: Meal[]; entries: Entry[] } {
  const now = new Date();
  const stamp = now.toISOString();
  const meals = buildDemoMeals(stamp);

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
          PRE_BOLUS[meal.key]?.[outcomeIndex] ?? null,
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
      null,
      true,
    ),
  );

  // A very recent log with no labels yet — the normal "just ate" state.
  entries.push(
    buildEntry(
      DEMO_MEALS[1],
      'demo-entry-live-biryani',
      new Date(now.getTime() - 1.2 * 3_600_000),
      1,
      null,
      null,
      1,
      null,
      true,
    ),
  );

  return { meals, entries };
}
