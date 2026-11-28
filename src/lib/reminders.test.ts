import { describe, expect, it } from 'vitest';
import { dueChecks, lateText, upcomingChecks, untilText } from './reminders';
import type { Entry } from './types';

const NOW = new Date('2026-11-28T18:00:00.000Z').getTime();
const HOUR = 3_600_000;

function entry(overrides: Partial<Entry> = {}): Entry {
  return {
    id: 'entry-1',
    mealId: 'meal-1',
    mealName: 'Margherita Pizza',
    eatenAt: new Date(NOW - 90 * 60_000).toISOString(),
    portion: 1,
    carbsG: 60,
    bolusUnits: 5,
    bolusKind: 'standard',
    extendedPct: null,
    extendedHours: null,
    cgm2h: null,
    cgm4h: null,
    cgm2hValue: null,
    cgm4hValue: null,
    notes: '',
    createdAt: new Date(NOW - 90 * 60_000).toISOString(),
    ...overrides,
  };
}

describe('check-in reminders', () => {
  it('announces a 2-hour check that is still ahead', () => {
    const checks = upcomingChecks([entry()], NOW);
    expect(checks).toHaveLength(1);
    expect(checks[0].hour).toBe(2);
    expect(checks[0].minutesUntil).toBe(30);
  });

  it('does not announce a check outside the lead time', () => {
    const checks = upcomingChecks([entry({ eatenAt: new Date(NOW - 10 * 60_000).toISOString() })], NOW);
    expect(checks).toHaveLength(0);
  });

  it('reports a 2-hour check as late, without the 4-hour one yet', () => {
    const checks = dueChecks([entry({ eatenAt: new Date(NOW - 3 * HOUR).toISOString() })], NOW);
    expect(checks.map((check) => check.hour)).toEqual([2]);
    expect(checks[0].minutesLate).toBe(60);
  });

  it('reports both checks once the fourth hour has passed', () => {
    const checks = dueChecks([entry({ eatenAt: new Date(NOW - 5 * HOUR).toISOString() })], NOW);
    expect(checks.map((check) => check.hour)).toEqual([2, 4]);
  });

  it('skips entries that already carry the label', () => {
    const checks = dueChecks([entry({ eatenAt: new Date(NOW - 5 * HOUR).toISOString(), cgm2h: 'green' })], NOW);
    expect(checks.map((check) => check.hour)).toEqual([4]);
  });

  it('honours a snooze and stale logs', () => {
    const snoozed = entry({
      eatenAt: new Date(NOW - 5 * HOUR).toISOString(),
      snoozedUntil: new Date(NOW + HOUR).toISOString(),
    });
    const stale = entry({ id: 'old', eatenAt: new Date(NOW - 30 * HOUR).toISOString() });
    expect(dueChecks([snoozed, stale], NOW)).toHaveLength(0);
  });

  it('words the delay for people, not milliseconds', () => {
    expect(lateText(12)).toBe('12 min late');
    expect(lateText(60)).toBe('1 hr late');
    expect(lateText(185)).toBe('3 hr late');
    expect(untilText(1)).toBe('any minute');
    expect(untilText(25)).toBe('25 min');
  });
});
