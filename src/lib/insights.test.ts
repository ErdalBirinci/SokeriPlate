import { describe, expect, it } from 'vitest';
import { bucketStats, buildDelayHeatmap, hasDelayedRise, mealInsight } from './insights';
import type { Entry, Meal, TrafficLight } from './types';

const meal: Meal = {
  id: 'meal-1',
  name: 'Test Pizza',
  emoji: '🍕',
  category: 'main',
  portionLabel: '1 serving',
  carbsG: 60,
  proteinG: 18,
  fatG: 20,
  fiberG: 3,
  notes: '',
  createdAt: '2026-11-01T10:00:00.000Z',
  updatedAt: '2026-11-01T10:00:00.000Z',
};

function entry(index: number, cgm2h: TrafficLight, cgm4h: TrafficLight): Entry {
  return {
    id: `entry-${index}`,
    mealId: meal.id,
    mealName: meal.name,
    eatenAt: `2026-11-${String(index + 1).padStart(2, '0')}T18:00:00.000Z`,
    portion: 1,
    carbsG: 60,
    bolusUnits: 6,
    bolusKind: 'standard',
    extendedPct: null,
    extendedHours: null,
    cgm2h,
    cgm4h,
    cgm2hValue: null,
    cgm4hValue: null,
    notes: '',
    createdAt: `2026-11-${String(index + 1).padStart(2, '0')}T18:00:00.000Z`,
  };
}

describe('delayed-rise definitions', () => {
  it('treats a yellow 4-hour result as a delayed rise in the heatmap', () => {
    const yellow = entry(1, 'green', 'yellow');
    const cells = buildDelayHeatmap([yellow]);

    expect(hasDelayedRise(yellow)).toBe(true);
    expect(cells.reduce((sum, cell) => sum + cell.delayed, 0)).toBe(1);
  });

  it('does not call a bucket with only unlabelled logs the toughest window', () => {
    const morning = new Date(2026, 10, 27, 8, 0, 0, 0).toISOString();
    const unlabelled: Entry = {
      ...entry(2, 'green', 'red'),
      eatenAt: morning,
      cgm2h: null,
      cgm4h: null,
    };
    const labelled: Entry = { ...entry(3, 'green', 'green'), eatenAt: morning };
    const morningBucket = bucketStats([unlabelled, labelled]).find((bucket) => bucket.bucket === 'morning');

    expect(morningBucket).toMatchObject({ logs: 2, resolved: 1, greenRate: 1 });
  });
});

describe('meal confidence', () => {
  it('does not let an empty meal pretend to have personal data', () => {
    const insight = mealInsight(meal, []);

    expect(insight.confidence).toBe('none');
    expect(insight.personalWeight).toBe(0);
    expect(insight.riskScore).toBe(insight.macroScore);
  });

  it('keeps two pairs at low confidence and shrinks the personal score', () => {
    const insight = mealInsight(meal, [entry(1, 'green', 'red'), entry(2, 'green', 'red')]);

    expect(insight.confidence).toBe('low');
    expect(insight.personalWeight).toBeCloseTo(1 / 3, 2);
    expect(insight.riskScore).not.toBe(insight.macroScore);
  });

  it('raises confidence only after eight tracked pairs', () => {
    const entries = Array.from({ length: 8 }, (_, index) =>
      entry(index + 1, 'green', index % 2 ? 'green' : 'red'),
    );
    const insight = mealInsight(meal, entries);

    expect(insight.confidence).toBe('high');
    expect(insight.personalWeight).toBeCloseTo(2 / 3, 2);
  });
});
