import { describe, expect, it } from 'vitest';
import { entriesToCsv } from './export';
import type { Entry } from './types';

const entry: Entry = {
  id: 'csv-entry',
  mealId: 'meal-csv',
  mealName: 'Pizza, "the sequel"',
  eatenAt: '2026-11-27T18:00:00.000Z',
  portion: 1.5,
  carbsG: 75,
  bolusUnits: 7,
  bolusKind: 'dual',
  extendedPct: 35,
  extendedHours: 3,
  cgm2h: 'green',
  cgm4h: 'red',
  cgm2hValue: 120,
  cgm4hValue: 210,
  notes: 'First line\nSecond line',
  createdAt: '2026-11-27T18:00:00.000Z',
  preBolusMin: 15,
  context: ['out', 'active'],
};

describe('history CSV', () => {
  it('quotes commas, quotes and line breaks without losing context', () => {
    const csv = entriesToCsv([entry]);

    expect(csv).toContain('"Pizza, ""the sequel"""');
    expect(csv).toContain('"First line\nSecond line"');
    expect(csv).toContain('Eating out / Active day');
    expect(csv).toContain('Dual wave');
  });
});
