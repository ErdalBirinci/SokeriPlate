import { describe, expect, it } from 'vitest';
import { buildReminderIcs } from './calendar';
import type { Entry } from './types';

const entry: Entry = {
  id: 'entry-1',
  mealId: 'meal-1',
  mealName: 'Margherita Pizza',
  eatenAt: '2026-11-27T09:00:00.000Z',
  portion: 1,
  carbsG: 40,
  bolusUnits: 4,
  bolusKind: 'standard',
  extendedPct: null,
  extendedHours: null,
  cgm2h: null,
  cgm4h: null,
  cgm2hValue: null,
  cgm4hValue: null,
  notes: '',
  createdAt: '2026-11-27T09:00:00.000Z',
};

describe('calendar reminders', () => {
  it('creates a two-hour and four-hour event with a deep link', () => {
    const ics = buildReminderIcs(entry, 'https://example.test');

    expect(ics.match(/BEGIN:VEVENT/g)).toHaveLength(2);
    expect(ics).toContain('DTSTART:20261127T110000Z');
    expect(ics).toContain('DTSTART:20261127T130000Z');
    expect(ics).toContain('https://example.test/app/?entry=entry-1');
    expect(ics).toContain('Margherita Pizza');
  });

  it('only schedules the requested hour', () => {
    const ics = buildReminderIcs(entry, 'https://example.test', [4]);

    expect(ics.match(/BEGIN:VEVENT/g)).toHaveLength(1);
    expect(ics).toContain('DTSTART:20261127T130000Z');
  });
});
