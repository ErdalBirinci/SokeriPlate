import { describe, expect, it } from 'vitest';
import {
  bolusStrategyStats,
  bucketStats,
  buildDelayHeatmap,
  contextStats,
  hasDelayedRise,
  mealInsight,
  pendingLabels,
  preBolusStats,
  suggestTraffic,
  wilsonInterval,
} from './insights';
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

function entry(
  index: number,
  cgm2h: TrafficLight | null,
  cgm4h: TrafficLight | null,
  preBolusMin: number | null = null,
): Entry {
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
    preBolusMin,
    createdAt: `2026-11-${String(index + 1).padStart(2, '0')}T18:00:00.000Z`,
  };
}

describe('pre-bolus comparison', () => {
  it('compares delayed rises only when both timing groups have two pairs', () => {
    const entries = [
      entry(1, 'green', 'red', 15),
      entry(2, 'green', 'yellow', 20),
      entry(3, 'green', 'green', 0),
      entry(4, 'green', 'green', null),
    ];

    const stats = preBolusStats(entries);
    expect(stats.map((stat) => stat.key)).toEqual(['pre', 'none']);
    expect(stats[0]).toMatchObject({ pairs: 2, delayed: 2, delayedRate: 1 });
    expect(stats[1]).toMatchObject({ pairs: 2, delayed: 0, delayedRate: 0 });
    expect(preBolusStats(entries.slice(0, 3))).toEqual([]);
  });
});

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

describe('portion and strategy memory', () => {
  it('adjusts the macro score to the portions actually logged', () => {
    const entries = [
      { ...entry(1, 'green', 'red'), portion: 2, carbsG: 120 },
      { ...entry(2, 'green', 'red'), portion: 2, carbsG: 120 },
    ];
    const insight = mealInsight(meal, entries);

    expect(insight.typicalPortion).toBe(2);
    expect(insight.portionScore).toBeGreaterThan(insight.macroScore);
    expect(insight.portionEffect).toBeNull();
  });

  it('compares delayed rates by bolus strategy without inventing empty groups', () => {
    const entries = [
      { ...entry(1, 'green', 'red'), bolusKind: 'standard' as const },
      { ...entry(2, 'green', 'red'), bolusKind: 'standard' as const },
      { ...entry(3, 'green', 'green'), bolusKind: 'dual' as const },
    ];
    const stats = bolusStrategyStats(entries);

    expect(stats.map((stat) => stat.key)).toEqual(['standard', 'dual']);
    expect(stats[0]).toMatchObject({ pairs: 2, delayed: 2, delayedRate: 1 });
    expect(stats[1]).toMatchObject({ pairs: 1, delayed: 0, delayedRate: 0 });
  });

  it('only shows context clues with at least two paired logs', () => {
    const entries = [
      { ...entry(1, 'green', 'red'), context: ['out' as const] },
      { ...entry(2, 'green', 'yellow'), context: ['out' as const] },
      { ...entry(3, 'green', 'green'), context: ['home' as const] },
    ];
    const stats = contextStats(entries);

    expect(stats).toHaveLength(1);
    expect(stats[0]).toMatchObject({ key: 'out', pairs: 2, delayed: 2 });
  });
});

describe('descriptive traffic suggestions', () => {
  it('suggests from the target range and keeps a clear override path', () => {
    expect(suggestTraffic(110, 70, 180)).toBe('green');
    expect(suggestTraffic(60, 70, 180)).toBe('yellow');
    expect(suggestTraffic(45, 70, 180)).toBe('red');
    expect(suggestTraffic(200, 70, 180)).toBe('yellow');
    expect(suggestTraffic(240, 70, 180)).toBe('red');
  });

  it('shows a wide interval for a very small sample', () => {
    const interval = wilsonInterval(1, 2);

    expect(interval.low).toBeLessThan(0.2);
    expect(interval.high).toBeGreaterThan(0.8);
  });

  it('hides a snoozed pending label until its time has passed', () => {
    const now = Date.parse('2026-11-27T18:00:00.000Z');
    const snoozed = {
      ...entry(1, 'green', 'red'),
      eatenAt: new Date(now - 3 * 3_600_000).toISOString(),
      cgm4h: null,
      snoozedUntil: new Date(now + 30 * 60_000).toISOString(),
    };

    expect(pendingLabels([snoozed], now)).toHaveLength(0);
    expect(pendingLabels([snoozed], now + 61 * 60_000)).toHaveLength(1);
  });
});
