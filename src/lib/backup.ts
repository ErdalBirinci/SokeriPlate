import { encryptBackupText } from './crypto';
import { dayKey } from './format';
import { migrateLegacyData, normalizeLegacyCategory, normalizeLegacyContext } from './migrate';
import type {
  BackupPayload,
  BolusKind,
  Entry,
  GlucoseUnit,
  Meal,
  MealContext,
  Settings,
  TrafficLight,
} from './types';
import { DEFAULT_SETTINGS } from './types';

const BOLUS_KINDS: BolusKind[] = ['standard', 'extended', 'dual'];

export function buildBackupText(meals: Meal[], entries: Entry[], settings: Settings): string {
  const payload: BackupPayload = {
    app: 'SokeriPlate',
    version: 1,
    exportedAt: new Date().toISOString(),
    settings,
    meals,
    entries,
  };
  return JSON.stringify(payload, null, 2);
}

export function downloadBackup(meals: Meal[], entries: Entry[], settings: Settings): void {
  downloadJson(buildBackupText(meals, entries, settings), `sokeriplate-backup-${dayKey(new Date())}.json`);
}

function downloadJson(text: string, filename: string): void {
  const blob = new Blob([text], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export async function downloadEncryptedBackup(
  meals: Meal[],
  entries: Entry[],
  settings: Settings,
  password: string,
): Promise<void> {
  const encrypted = await encryptBackupText(buildBackupText(meals, entries, settings), password);
  downloadJson(encrypted, `sokeriplate-encrypted-backup-${dayKey(new Date())}.json`);
}

function asString(value: unknown, fallback = ''): string {
  return typeof value === 'string' ? value : fallback;
}

function asNumber(value: unknown, fallback = 0): number {
  const numeric = typeof value === 'number' ? value : Number.parseFloat(String(value));
  return Number.isFinite(numeric) ? numeric : fallback;
}

function asNullableNumber(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null;
  const numeric = typeof value === 'number' ? value : Number.parseFloat(String(value));
  return Number.isFinite(numeric) ? numeric : null;
}

function asTraffic(value: unknown): TrafficLight | null {
  return value === 'green' || value === 'yellow' || value === 'red' ? value : null;
}

function asBolusKind(value: unknown): BolusKind {
  return BOLUS_KINDS.includes(value as BolusKind) ? (value as BolusKind) : 'standard';
}

function asContexts(value: unknown): MealContext[] {
  if (!Array.isArray(value)) return [];
  const contexts: MealContext[] = [];
  for (const item of value) {
    const context = normalizeLegacyContext(item);
    if (context && !contexts.includes(context)) contexts.push(context);
  }
  return contexts;
}

function asUnit(value: unknown): GlucoseUnit {
  return value === 'mmol' ? 'mmol' : 'mgdl';
}

function asIso(value: unknown, fallback: string): string {
  if (typeof value !== 'string') return fallback;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? fallback : date.toISOString();
}

function sanitizeMeal(raw: unknown, index: number): Meal | null {
  if (!raw || typeof raw !== 'object') return null;
  const data = raw as Record<string, unknown>;
  const name = asString(data.name).trim();
  if (!name) return null;
  const now = new Date().toISOString();
  return {
    id: asString(data.id) || `imported-meal-${index}`,
    name,
    emoji: asString(data.emoji, '🍽') || '🍽',
    category: normalizeLegacyCategory(data.category),
    portionLabel: asString(data.portionLabel, '1 serving'),
    carbsG: Math.max(0, asNumber(data.carbsG)),
    proteinG: Math.max(0, asNumber(data.proteinG)),
    fatG: Math.max(0, asNumber(data.fatG)),
    fiberG: Math.max(0, asNumber(data.fiberG)),
    notes: asString(data.notes),
    createdAt: asIso(data.createdAt, now),
    updatedAt: asIso(data.updatedAt, now),
  };
}

function sanitizeEntry(raw: unknown, index: number): Entry | null {
  if (!raw || typeof raw !== 'object') return null;
  const data = raw as Record<string, unknown>;
  const mealName = asString(data.mealName).trim();
  const mealId = asString(data.mealId);
  if (!mealId || !mealName) return null;
  const eatenAt = asIso(data.eatenAt, new Date().toISOString());
  const twoHourValue = asNullableNumber(data.cgm2hValue);
  const fourHourValue = asNullableNumber(data.cgm4hValue);
  const reading = (value: number | null) =>
    value === null || value <= 0 ? null : Math.max(20, Math.min(600, Math.round(value)));
  const extendedPct = asNullableNumber(data.extendedPct);
  const extendedHours = asNullableNumber(data.extendedHours);
  const preBolusMin = asNullableNumber(data.preBolusMin);

  return {
    id: asString(data.id) || `imported-entry-${index}`,
    mealId,
    mealName,
    eatenAt,
    portion: Math.max(0.1, Math.min(5, asNumber(data.portion, 1))),
    carbsG: Math.max(0, asNumber(data.carbsG)),
    bolusUnits: Math.max(0, Math.min(60, asNumber(data.bolusUnits))),
    bolusKind: asBolusKind(data.bolusKind),
    extendedPct: extendedPct === null ? null : Math.max(0, Math.min(100, extendedPct)),
    extendedHours: extendedHours === null ? null : Math.max(0, Math.min(12, extendedHours)),
    cgm2h: asTraffic(data.cgm2h),
    cgm4h: asTraffic(data.cgm4h),
    // CGM values are always persisted in mg/dL, whatever the display unit.
    cgm2hValue: reading(twoHourValue),
    cgm4hValue: reading(fourHourValue),
    notes: asString(data.notes),
    createdAt: asIso(data.createdAt, eatenAt),
    preBolusMin: preBolusMin === null ? null : Math.max(0, Math.min(180, preBolusMin)),
    context: asContexts(data.context),
  };
}

function sanitizeSettings(raw: unknown): Settings {
  const data = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const unit = asUnit(data.unit);
  const low = asNumber(data.targetLow, DEFAULT_SETTINGS.targetLow);
  const high = asNumber(data.targetHigh, DEFAULT_SETTINGS.targetHigh);
  const targetHigh = Math.max(50, Math.min(400, high));
  const targetLow = Math.max(40, Math.min(low, targetHigh - 10));
  return {
    name: asString(data.name).slice(0, 60),
    unit,
    targetLow,
    targetHigh,
    onboarded: Boolean(data.onboarded),
    schemaVersion: Math.max(1, Math.floor(asNumber(data.schemaVersion, 1))),
  };
}

/** Validates and normalizes a .json backup before it touches IndexedDB. */
export function parseBackup(text: string): BackupPayload {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new Error('The file is not valid JSON.');
  }
  if (!raw || typeof raw !== 'object') throw new Error('The backup file could not be read.');
  const data = raw as Record<string, unknown>;
  if (data.app !== 'SokeriPlate') throw new Error('This is not a SokeriPlate backup.');
  if (asNumber(data.version, 0) > 1) throw new Error('This backup comes from a newer version.');
  if (!Array.isArray(data.meals) || !Array.isArray(data.entries)) {
    throw new Error('The backup file appears to be incomplete.');
  }

  const settings = sanitizeSettings(data.settings);
  const meals = data.meals
    .map((meal, index) => sanitizeMeal(meal, index))
    .filter((meal): meal is Meal => meal !== null);
  const entries = data.entries
    .map((entry, index) => sanitizeEntry(entry, index))
    .filter((entry): entry is Entry => entry !== null);

  const migrated = migrateLegacyData(meals, entries, settings);

  return {
    app: 'SokeriPlate',
    version: 1,
    exportedAt: asIso(data.exportedAt, new Date().toISOString()),
    settings: migrated.settings,
    meals: migrated.meals,
    entries: migrated.entries,
  };
}
