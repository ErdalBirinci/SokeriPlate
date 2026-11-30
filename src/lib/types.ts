export type TrafficLight = 'green' | 'yellow' | 'red';

export type BolusKind = 'standard' | 'extended' | 'dual';

export type GlucoseUnit = 'mgdl' | 'mmol';
export type ImportMode = 'replace' | 'merge';
export type MealContext = 'home' | 'out' | 'office' | 'active' | 'stress' | 'sleep';

export const CONTEXT_LABEL: Record<MealContext, string> = {
  home: 'At home',
  out: 'Eating out',
  office: 'Work / school',
  active: 'Active day',
  stress: 'Stressful day',
  sleep: 'Little sleep',
};

export type MealCategory = 'breakfast' | 'main' | 'snack' | 'dessert' | 'drink' | 'other';

export interface MealVariant {
  id: string;
  label: string;
  /** Portion multiplier relative to the meal's macro values. */
  portion: number;
}

export interface Meal {
  id: string;
  name: string;
  emoji: string;
  category: MealCategory;
  portionLabel: string;
  carbsG: number;
  proteinG: number;
  fatG: number;
  fiberG: number;
  notes: string;
  createdAt: string;
  updatedAt: string;
  /** Saved portion presets such as "small plate" or "restaurant portion". */
  variants?: MealVariant[];
}

export interface Entry {
  id: string;
  mealId: string;
  mealName: string;
  eatenAt: string;
  portion: number;
  carbsG: number;
  bolusUnits: number;
  bolusKind: BolusKind;
  extendedPct: number | null;
  extendedHours: number | null;
  cgm2h: TrafficLight | null;
  cgm4h: TrafficLight | null;
  cgm2hValue: number | null;
  cgm4hValue: number | null;
  notes: string;
  createdAt: string;
  /** Optional context, added in v1.1; older backups simply omit it. */
  preBolusMin?: number | null;
  context?: MealContext[];
  /** A temporary reminder pause; the log stays in the journal. */
  snoozedUntil?: string | null;
}

export interface Settings {
  name: string;
  unit: GlucoseUnit;
  /** Always stored in mg/dL, regardless of display unit. */
  targetLow: number;
  targetHigh: number;
  onboarded: boolean;
  /** A saved opt-in for the 2/4-hour browser notifications, not a toast action. */
  reminders?: boolean;
  /** Local storage format; old records are upgraded once on load. */
  schemaVersion?: number;
}

export type MealInput = Omit<Meal, 'id' | 'createdAt' | 'updatedAt'>;

export type EntryInput = Omit<Entry, 'id' | 'mealName' | 'carbsG' | 'createdAt'>;

export interface BackupPayload {
  /** One envelope for every Sokeri tool; `app` names the tool inside it. */
  format: 'sokeri-backup';
  formatVersion: 1;
  app: 'plate';
  version: 1;
  exportedAt: string;
  settings: Settings;
  meals: Meal[];
  entries: Entry[];
  /** Optional integrity checksum; older backups do not have it. */
  integrity?: string;
}

export const DEFAULT_SETTINGS: Settings = {
  name: '',
  unit: 'mgdl',
  targetLow: 70,
  targetHigh: 180,
  onboarded: false,
  reminders: false,
  schemaVersion: 1,
};

export const CURRENT_SCHEMA_VERSION = 2;

export const CATEGORY_LABEL: Record<MealCategory, string> = {
  breakfast: 'Breakfast',
  main: 'Main meal',
  snack: 'Snack',
  dessert: 'Dessert',
  drink: 'Drink',
  other: 'Other',
};

export const CATEGORY_ORDER: MealCategory[] = ['main', 'breakfast', 'snack', 'dessert', 'drink', 'other'];

export const BOLUS_LABEL: Record<BolusKind, string> = {
  standard: 'Standard',
  extended: 'Extended',
  dual: 'Dual wave',
};

export const TRAFFIC_LABEL: Record<TrafficLight, string> = {
  green: 'In range',
  yellow: 'Borderline',
  red: 'High',
};

export const EMOJI_OPTIONS = [
  '🍕',
  '🍝',
  '🍗',
  '🥣',
  '🍣',
  '🥨',
  '☕',
  '🍛',
  '🍓',
  '🫓',
  '🥗',
  '🍔',
  '🍚',
  '🥑',
  '🍰',
  '🥛',
  '🌯',
  '🥙',
  '🌮',
  '🍜',
];
