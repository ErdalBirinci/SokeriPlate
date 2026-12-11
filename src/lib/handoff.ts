/**
 * A one-way bridge from SokeriMenu: the menu estimate arrives as a carbohydrate
 * range, but SokeriPlate's meal record stores one number. The range stays in the
 * notes and the stored value says plainly that it is a midpoint assumption.
 */
import type { MealInput } from './types';

export const HANDOFF_FORMAT = 'sokeri-handoff';
export const HANDOFF_VERSION = 1;
/** Beyond this a carbohydrate estimate is almost certainly a parsing accident. */
const MAX_CARBS = 2000;

export type HandoffConfidence = 'high' | 'medium' | 'low';

const CONFIDENCES: HandoffConfidence[] = ['high', 'medium', 'low'];

export interface HandoffDish {
  name: string;
  carbsLow: number;
  carbsHigh: number;
}

export interface HandoffMeal {
  name: string;
  restaurant: string;
  carbsLow: number;
  carbsHigh: number;
  confidence: HandoffConfidence;
  missingInformation: string[];
  dishes: HandoffDish[];
}

export interface HandoffFile {
  format: typeof HANDOFF_FORMAT;
  formatVersion: typeof HANDOFF_VERSION;
  from: 'menu';
  to: 'plate';
  exportedAt: string;
  meal: HandoffMeal;
}

type JsonObject = Record<string, unknown>;

function fail(message: string): never {
  throw new Error(message);
}

function asObject(value: unknown): JsonObject | null {
  return value && typeof value === 'object' && !Array.isArray(value) ? (value as JsonObject) : null;
}

function readText(value: unknown, maxLength: number): string {
  if (typeof value !== 'string') return '';
  return value.replace(/\s+/g, ' ').trim().slice(0, maxLength);
}

function readCarb(value: unknown, label: string): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0 || value > MAX_CARBS) {
    throw new Error(`The ${label} carbohydrate value is not a usable number.`);
  }
  return value;
}

function readRange(low: unknown, high: unknown, label: string): { low: number; high: number } {
  const rangeLow = readCarb(low, `low ${label}`);
  const rangeHigh = readCarb(high, `high ${label}`);
  if (rangeLow > rangeHigh) fail(`The ${label} carbohydrate range is inverted (low is above high).`);
  return { low: rangeLow, high: rangeHigh };
}

function readList(value: unknown, maxItems: number, maxLength: number): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .map((item) => readText(item, maxLength))
    .filter(Boolean)
    .slice(0, maxItems);
}

/** Validates the whole file before any of it reaches IndexedDB. */
export function parseHandoff(text: string): HandoffFile {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new Error('The file is not valid JSON.');
  }
  const data = asObject(raw);
  if (!data) throw new Error('This is not a SokeriMenu handoff file.');
  if (data.format !== HANDOFF_FORMAT || data.from !== 'menu' || data.to !== 'plate') {
    throw new Error('This is not a SokeriMenu handoff file for SokeriPlate.');
  }
  if (data.formatVersion !== HANDOFF_VERSION) {
    throw new Error(
      typeof data.formatVersion === 'number' && data.formatVersion > HANDOFF_VERSION
        ? 'This handoff file comes from a newer SokeriMenu version.'
        : 'This handoff file has an unknown format version.',
    );
  }

  const mealData = asObject(data.meal);
  if (!mealData) throw new Error('The handoff file has no meal in it.');
  const name = readText(mealData.name, 80);
  if (!name) throw new Error('The handoff meal has no name.');

  const range = readRange(mealData.carbsLow, mealData.carbsHigh, 'meal');
  const confidence = CONFIDENCES.includes(mealData.confidence as HandoffConfidence)
    ? (mealData.confidence as HandoffConfidence)
    : // A missing or future confidence level is treated as the least certain.
      'low';

  const dishes: HandoffDish[] = [];
  if (Array.isArray(mealData.dishes)) {
    for (const item of mealData.dishes.slice(0, 12)) {
      const dish = asObject(item);
      if (!dish) continue;
      const dishName = readText(dish.name, 80);
      if (!dishName) continue;
      // SokeriMenu lists a dish it could not size with nulls. The meal range is
      // still valid, so keep the dish out of the note rather than reject the file.
      if (typeof dish.carbsLow !== 'number' || typeof dish.carbsHigh !== 'number') continue;
      const dishRange = readRange(dish.carbsLow, dish.carbsHigh, `dish “${dishName}”`);
      dishes.push({ name: dishName, carbsLow: dishRange.low, carbsHigh: dishRange.high });
    }
  }

  return {
    format: HANDOFF_FORMAT,
    formatVersion: HANDOFF_VERSION,
    from: 'menu',
    to: 'plate',
    exportedAt: readText(data.exportedAt, 40),
    meal: {
      name,
      restaurant: readText(mealData.restaurant, 80),
      carbsLow: range.low,
      carbsHigh: range.high,
      confidence,
      missingInformation: readList(mealData.missingInformation, 8, 120),
      dishes,
    },
  };
}

function grams(value: number): string {
  return Number.isInteger(value) ? String(value) : value.toFixed(1).replace(/\.0$/, '');
}

/** "45–60 g", with an en dash, so the range reads as one value in prose. */
export function formatHandoffRange(low: number, high: number): string {
  return `${grams(low)}–${grams(high)} g`;
}

export function handoffMidpoint(meal: HandoffMeal): number {
  return Math.round((meal.carbsLow + meal.carbsHigh) / 2);
}

function buildNotes(file: HandoffFile): string {
  const { meal } = file;
  const midpoint = handoffMidpoint(meal);
  const parts = [
    `SokeriMenu estimate: ${formatHandoffRange(meal.carbsLow, meal.carbsHigh)} carbohydrate (${meal.confidence} confidence). Stored ${midpoint} g is the midpoint of that range, not a measurement.`,
  ];
  if (meal.restaurant) parts.push(`Restaurant: ${meal.restaurant}.`);
  if (meal.missingInformation.length) {
    parts.push(`Missing: ${meal.missingInformation.join('; ')}.`);
  }
  if (meal.dishes.length) {
    const dishes = meal.dishes
      .slice(0, 8)
      .map((dish) => `${dish.name} (${formatHandoffRange(dish.carbsLow, dish.carbsHigh)})`)
      .join('; ');
    parts.push(`Dishes: ${dishes}.`);
  }
  parts.push('SokeriMenu is an educational food tool, not a dosing calculator.');
  return parts.join(' ').slice(0, 1200);
}

/**
 * Maps a checked handoff onto the existing meal shape.
 * It deliberately creates no log entry: there is no bolus, time or label in it.
 */
export function handoffToMealInput(file: HandoffFile): MealInput {
  return {
    name: file.meal.name,
    emoji: '🍽',
    category: 'main',
    portionLabel: 'Imported estimate',
    carbsG: handoffMidpoint(file.meal),
    proteinG: 0,
    fatG: 0,
    fiberG: 0,
    notes: buildNotes(file),
    variants: [],
  };
}
