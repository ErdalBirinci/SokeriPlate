import { describe, expect, it } from 'vitest';
import { inspectCgmFile, parseCgmFile, suggestCgmLabels } from './cgm';
import type { Entry, Settings } from './types';

const settings: Settings = { name: '', unit: 'mgdl', targetLow: 70, targetHigh: 180, onboarded: true };

const entry: Entry = {
  id: 'entry-1',
  mealId: 'meal-1',
  mealName: 'Pizza',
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

describe('CGM import', () => {
  it('reads a Nightscout JSON payload', () => {
    const readings = parseCgmFile(
      JSON.stringify({
        entries: [
          { sgv: 140, date: Date.parse('2026-11-27T11:05:00.000Z') },
          { sgv: 210, date: Date.parse('2026-11-27T13:10:00.000Z') },
        ],
      }),
    );

    expect(readings).toHaveLength(2);
    expect(readings[0].mgdl).toBe(140);
  });

  it('reads a day-first decimal CSV in mmol/L', () => {
    const readings = parseCgmFile('date;mmol\n27.11.2026 11:00;7,8\n27.11.2026 13:00;11,6');

    expect(readings).toHaveLength(2);
    expect(readings[0].mgdl).toBe(141);
    expect(readings[1].mgdl).toBe(209);
  });

  it('keeps a genuine 30 mg/dL low as mg/dL', () => {
    const readings = parseCgmFile(
      JSON.stringify([
        { sgv: 30, date: Date.parse('2026-11-27T11:00:00.000Z') },
        { sgv: 120, date: Date.parse('2026-11-27T13:00:00.000Z') },
      ]),
    );

    expect(readings[0].mgdl).toBe(30);
  });

  it('reads a headerless semicolon CSV with decimal commas', () => {
    const readings = parseCgmFile('27.11.2026 11:00;7,8\n27.11.2026 13:00;11,6');

    expect(readings).toHaveLength(2);
    expect(readings[0].mgdl).toBe(141);
    expect(readings[1].mgdl).toBe(209);
  });

  it('matches readings to empty 2h/4h labels within 45 minutes', () => {
    const readings = parseCgmFile(
      JSON.stringify([
        { sgv: 140, date: Date.parse('2026-11-27T11:20:00.000Z') },
        { sgv: 210, date: Date.parse('2026-11-27T13:10:00.000Z') },
      ]),
    );
    const suggestions = suggestCgmLabels([entry], readings, settings);

    expect(suggestions).toHaveLength(2);
    expect(suggestions[0]).toMatchObject({ slot: '2h', label: 'green', mgdl: 140 });
    expect(suggestions[1]).toMatchObject({ slot: '4h', label: 'yellow', mgdl: 210 });
  });

  it('does not overwrite an existing label', () => {
    const readings = parseCgmFile(
      JSON.stringify([{ sgv: 140, date: Date.parse('2026-11-27T11:00:00.000Z') }]),
    );
    const suggestions = suggestCgmLabels([{ ...entry, cgm2h: 'yellow' }], readings, settings);

    expect(suggestions).toHaveLength(0);
  });

  it('exposes columns so a generic CSV can be mapped before import', () => {
    const text = 'When,Reading\n27.11.2026 11:00,7.8\n27.11.2026 13:00,11.6';
    const inspection = inspectCgmFile(text);

    expect(inspection).toMatchObject({ format: 'csv', hasHeader: true });
    expect(inspection?.headers).toEqual(['When', 'Reading']);

    const readings = parseCgmFile(text, {
      format: 'csv',
      delimiter: ',',
      timeIndex: 0,
      valueIndex: 1,
      mmol: true,
      hasHeader: true,
    });

    expect(readings).toHaveLength(2);
    expect(readings[0].mgdl).toBe(141);
  });
});
