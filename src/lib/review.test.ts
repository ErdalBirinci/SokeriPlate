import { describe, expect, it } from 'vitest';
import { buildWeeklyReview } from './review';
import type { Entry, Meal, TrafficLight } from './types';

const now = Date.parse('2026-11-27T18:00:00.000Z');

const meal: Meal = {
  id: 'meal-review',
  name: 'Review Meal',
  emoji: '🍕',
  category: 'main',
  portionLabel: '1 serving',
  carbsG: 50,
  proteinG: 15,
  fatG: 20,
  fiberG: 2,
  notes: '',
  createdAt: '2026-11-20T09:00:00.000Z',
  updatedAt: '2026-11-20T09:00:00.000Z',
};

function entry(
  index: number,
  cgm2h: TrafficLight | null,
  cgm4h: TrafficLight | null,
  context: Entry['context'] = [],
): Entry {
  return {
    id: `review-entry-${index}`,
    mealId: meal.id,
    mealName: meal.name,
    eatenAt: new Date(now - index * 86_400_000).toISOString(),
    portion: 1,
    carbsG: 50,
    bolusUnits: 5,
    bolusKind: 'standard',
    extendedPct: null,
    extendedHours: null,
    cgm2h,
    cgm4h,
    cgm2hValue: null,
    cgm4hValue: null,
    notes: '',
    createdAt: new Date(now - index * 86_400_000).toISOString(),
    context,
  };
}

describe('weekly review', () => {
  it('turns missing labels into the first action', () => {
    const review = buildWeeklyReview(
      [meal],
      [entry(1, 'green', null), entry(2, 'green', 'green')],
      now,
    );

    expect(review.action.kind).toBe('labels');
    expect(review.pending).toBe(1);
    expect(review.logs).toBe(2);
    expect(review.eligible).toBe(2);
    expect(review.complete).toBe(1);
    expect(review.completionRate).toBe(0.5);
  });

  it('surfaces a repeated delayed-rise meal and its context clue', () => {
    const review = buildWeeklyReview(
      [meal],
      [
        entry(1, 'green', 'red', ['out']),
        entry(2, 'green', 'yellow', ['out']),
        entry(3, 'green', 'green', ['home']),
      ],
      now,
    );

    expect(review.paired).toBe(3);
    expect(review.topMeal).toMatchObject({ mealId: meal.id, delayed: 2, trackedPairs: 3 });
    expect(review.contexts[0]).toMatchObject({ key: 'out', pairs: 2, delayed: 2 });
    expect(review.action).toMatchObject({ kind: 'meal', mealId: meal.id });
  });

  it('does not show a context clue from a single pair', () => {
    const review = buildWeeklyReview([meal], [entry(1, 'green', 'red', ['out'])], now);

    expect(review.contexts).toHaveLength(0);
  });
});
