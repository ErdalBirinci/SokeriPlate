export type TrafficLight = 'green' | 'yellow' | 'red';

export type BolusKind = 'standard' | 'extended' | 'dual';

export type GlucoseUnit = 'mgdl' | 'mmol';
export type ImportMode = 'replace' | 'merge';
export type MealContext = 'ev' | 'disari' | 'is' | 'hareket' | 'stres' | 'uyku';

export const CONTEXT_LABEL: Record<MealContext, string> = {
  ev: 'Evde',
  disari: 'Dışarıda',
  is: 'İş / okul',
  hareket: 'Hareketli gün',
  stres: 'Stresli gün',
  uyku: 'Az uyku',
};

export type MealCategory = 'kahvalti' | 'ana' | 'atistirma' | 'tatli' | 'icecek' | 'diger';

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
}

export interface Settings {
  name: string;
  unit: GlucoseUnit;
  /** Always stored in mg/dL, regardless of display unit. */
  targetLow: number;
  targetHigh: number;
  onboarded: boolean;
}

export type MealInput = Omit<Meal, 'id' | 'createdAt' | 'updatedAt'>;

export type EntryInput = Omit<Entry, 'id' | 'mealName' | 'carbsG' | 'createdAt'>;

export interface BackupPayload {
  app: 'SokeriPlate';
  version: 1;
  exportedAt: string;
  settings: Settings;
  meals: Meal[];
  entries: Entry[];
}

export const DEFAULT_SETTINGS: Settings = {
  name: '',
  unit: 'mgdl',
  targetLow: 70,
  targetHigh: 180,
  onboarded: false,
};

export const CATEGORY_LABEL: Record<MealCategory, string> = {
  kahvalti: 'Kahvaltılık',
  ana: 'Ana yemek',
  atistirma: 'Atıştırmalık',
  tatli: 'Tatlı',
  icecek: 'İçecek',
  diger: 'Diğer',
};

export const CATEGORY_ORDER: MealCategory[] = ['ana', 'kahvalti', 'atistirma', 'tatli', 'icecek', 'diger'];

export const BOLUS_LABEL: Record<BolusKind, string> = {
  standard: 'Standart',
  extended: 'Uzatılmış',
  dual: 'Çift dalga',
};

export const TRAFFIC_LABEL: Record<TrafficLight, string> = {
  green: 'Hedefte',
  yellow: 'Sınırda',
  red: 'Yüksek',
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
];
