import { describe, expect, it } from 'vitest';
import {
  formatHandoffRange,
  handoffMidpoint,
  handoffToMealInput,
  parseHandoff,
  type HandoffFile,
} from './handoff';

function validFile(overrides: Record<string, unknown> = {}): HandoffFile {
  return {
    format: 'sokeri-handoff',
    formatVersion: 1,
    from: 'menu',
    to: 'plate',
    exportedAt: '2026-12-11T09:00:00.000Z',
    meal: {
      name: 'Iskender with rice',
      restaurant: 'Sokeri Lokantasi',
      carbsLow: 45,
      carbsHigh: 60,
      confidence: 'medium',
      missingInformation: ['portion weight', 'sauce recipe'],
      dishes: [
        { name: 'Iskender', carbsLow: 30, carbsHigh: 40 },
        { name: 'Rice', carbsLow: 15, carbsHigh: 20 },
      ],
    },
    ...overrides,
  } as HandoffFile;
}

const text = (value: unknown) => JSON.stringify(value);

describe('parseHandoff', () => {
  it('accepts a handoff exported by SokeriMenu', () => {
    const file = parseHandoff(text(validFile()));
    expect(file.meal.name).toBe('Iskender with rice');
    expect(file.meal.restaurant).toBe('Sokeri Lokantasi');
    expect(file.meal.carbsLow).toBe(45);
    expect(file.meal.carbsHigh).toBe(60);
    expect(file.meal.confidence).toBe('medium');
    expect(file.meal.missingInformation).toEqual(['portion weight', 'sauce recipe']);
    expect(file.meal.dishes).toHaveLength(2);
    expect(file.from).toBe('menu');
    expect(file.to).toBe('plate');
  });

  it('leaves out a dish that the menu could not size', () => {
    const file = parseHandoff(
      JSON.stringify({
        ...validFile(),
        meal: {
          ...validFile().meal,
          dishes: [
            { name: 'Pasta', carbsLow: 45, carbsHigh: 60 },
            { name: 'Side salad', carbsLow: null, carbsHigh: null },
          ],
        },
      }),
    );

    expect(file.meal.dishes).toEqual([{ name: 'Pasta', carbsLow: 45, carbsHigh: 60 }]);
  });

  it('keeps an empty restaurant and dish list valid', () => {
    const file = parseHandoff(
      text({
        ...validFile(),
        meal: { ...validFile().meal, restaurant: '', dishes: [] },
      }),
    );
    expect(file.meal.restaurant).toBe('');
    expect(file.meal.dishes).toEqual([]);
  });

  it('treats an unknown confidence as low rather than guessing high', () => {
    const file = parseHandoff(
      text({ ...validFile(), meal: { ...validFile().meal, confidence: 'certain' } }),
    );
    expect(file.meal.confidence).toBe('low');
  });

  it.each([
    ['not JSON', 'this is not json', 'not valid JSON'],
    ['not an object', text([]), 'not a SokeriMenu handoff'],
    ['another tool', text({ ...validFile(), format: 'sokeri-backup' }), 'not a SokeriMenu handoff'],
    ['wrong source', text({ ...validFile(), from: 'plate' }), 'not a SokeriMenu handoff'],
    ['wrong target', text({ ...validFile(), to: 'menu' }), 'not a SokeriMenu handoff'],
    ['newer version', text({ ...validFile(), formatVersion: 2 }), 'newer SokeriMenu version'],
    ['no meal', text({ ...validFile(), meal: null }), 'no meal'],
    [
      'no name',
      text({ ...validFile(), meal: { ...validFile().meal, name: '   ' } }),
      'no name',
    ],
    [
      'inverted range',
      text({ ...validFile(), meal: { ...validFile().meal, carbsLow: 70, carbsHigh: 50 } }),
      'inverted',
    ],
    [
      'non-numeric range',
      text({ ...validFile(), meal: { ...validFile().meal, carbsLow: '45' } }),
      'not a usable number',
    ],
    [
      'infinite range',
      text({ ...validFile(), meal: { ...validFile().meal, carbsHigh: null } }),
      'not a usable number',
    ],
    [
      'inverted dish range',
      text({
        ...validFile(),
        meal: {
          ...validFile().meal,
          dishes: [{ name: 'Soup', carbsLow: 30, carbsHigh: 10 }],
        },
      }),
      'inverted',
    ],
  ])('rejects a %s', (_label, input, message) => {
    expect(() => parseHandoff(input)).toThrow(message);
  });
});

describe('handoffToMealInput', () => {
  it('stores the rounded midpoint, never the top of the range', () => {
    const input = handoffToMealInput(parseHandoff(text(validFile())));
    expect(input.carbsG).toBe(53);
    expect(input.proteinG).toBe(0);
    expect(input.fatG).toBe(0);
    expect(input.fiberG).toBe(0);
    expect(input.name).toBe('Iskender with rice');
    expect(input.portionLabel).toBe('Imported estimate');
    expect(input.category).toBe('main');
  });

  it('keeps the range, the confidence and the midpoint caveat in the notes', () => {
    const input = handoffToMealInput(parseHandoff(text(validFile())));
    expect(input.notes).toContain('SokeriMenu estimate: 45–60 g carbohydrate (medium confidence).');
    expect(input.notes).toContain('Stored 53 g is the midpoint of that range, not a measurement.');
    expect(input.notes).toContain('Restaurant: Sokeri Lokantasi.');
    expect(input.notes).toContain('Missing: portion weight; sauce recipe.');
    expect(input.notes).toContain('Dishes: Iskender (30–40 g); Rice (15–20 g).');
    expect(input.notes).toContain('not a dosing calculator');
  });

  it('creates no log entry and no insulin data', () => {
    const input = handoffToMealInput(parseHandoff(text(validFile())));
    expect(input).not.toHaveProperty('bolusUnits');
    expect(input).not.toHaveProperty('eatenAt');
    expect(input).not.toHaveProperty('mealId');
  });

  it('rounds half grams up and leaves an exact range exact', () => {
    const odd = parseHandoff(
      text({ ...validFile(), meal: { ...validFile().meal, carbsLow: 10, carbsHigh: 11 } }),
    );
    expect(handoffMidpoint(odd.meal)).toBe(11);
    const exact = parseHandoff(
      text({ ...validFile(), meal: { ...validFile().meal, carbsLow: 20, carbsHigh: 20 } }),
    );
    expect(handoffMidpoint(exact.meal)).toBe(20);
    expect(handoffToMealInput(exact).notes).toContain('20–20 g');
  });
});

describe('formatHandoffRange', () => {
  it('keeps a decimal range readable', () => {
    expect(formatHandoffRange(45, 60)).toBe('45–60 g');
    expect(formatHandoffRange(45.5, 60)).toBe('45.5–60 g');
  });
});
