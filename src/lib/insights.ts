import { clamp, dayKey, mean } from './format';
import type { Entry, Meal, MealCategory, TrafficLight } from './types';

export type RiskLevel = 'low' | 'mid' | 'high';
export type Confidence = 'none' | 'low' | 'medium' | 'high';

export const CONFIDENCE_LABEL: Record<Confidence, string> = {
  none: 'Veri yok',
  low: 'Düşük güven',
  medium: 'Orta güven',
  high: 'Yüksek güven',
};

export const CONFIDENCE_HINT: Record<Confidence, string> = {
  none: 'Henüz iki etiketli kayıt yok; skor yalnızca makro tahmini.',
  low: '2–3 etiketli kayıt. Kişisel eğilim var ama henüz zayıf.',
  medium: '4–7 etiketli kayıt. Örüntü belirginleşiyor.',
  high: '8+ etiketli kayıt. Kişisel örüntü daha güvenilir.',
};

export interface MealInsight {
  mealId: string;
  name: string;
  emoji: string;
  category: MealCategory;
  logs: number;
  resolved: number;
  green: number;
  yellow: number;
  red: number;
  delayed: number;
  trackedPairs: number;
  successRate: number;
  delayedRate: number;
  avgBolus: number | null;
  avgCarbs: number | null;
  bolusPer10g: number | null;
  macroScore: number;
  riskScore: number;
  confidence: Confidence;
  personalWeight: number;
  lastEatenAt: string | null;
  typicalPortion: number | null;
  advice: string;
}

export interface PendingEntry {
  entry: Entry;
  needs: Array<'2h' | '4h'>;
  ageHours: number;
}

export interface OverallStats {
  logs: number;
  resolved: number;
  greenRate: number;
  delayedRate: number;
  delayedCount: number;
  trackedPairs: number;
  avgBolus: number | null;
  activeMeals: number;
  daysTracked: number;
  pendingCount: number;
}

/** Latest known outcome: the 4th hour wins over the 2nd hour. */
export function latestStatus(entry: Entry): TrafficLight | null {
  return entry.cgm4h ?? entry.cgm2h ?? null;
}

/** A rise that only shows up after the first two hours. */
export function hasDelayedRise(entry: Entry): boolean {
  if (!entry.cgm2h || !entry.cgm4h) return false;
  return entry.cgm2h !== 'red' && entry.cgm4h !== 'green';
}

/**
 * Macro-only Pizza Effect score (0–100): carbs make the rise possible,
 * fat + protein make it late. 0 = instant/light, 100 = very late and heavy.
 */
export function macroPizzaScore(meal: Pick<Meal, 'carbsG' | 'proteinG' | 'fatG'>): number {
  const carbFactor = clamp(meal.carbsG / 60, 0, 1.15);
  const delayedLoad = meal.fatG + meal.proteinG * 0.6;
  const loadFactor = clamp(delayedLoad / 40, 0, 1.15);
  return Math.round(clamp(carbFactor * loadFactor, 0, 1) * 100);
}

export function riskLevel(score: number): RiskLevel {
  if (score >= 65) return 'high';
  if (score >= 35) return 'mid';
  return 'low';
}

export const RISK_LABEL: Record<RiskLevel, string> = {
  low: 'Düşük',
  mid: 'Orta',
  high: 'Yüksek',
};

function buildAdvice(insight: Omit<MealInsight, 'advice'>): string {
  if (insight.logs === 0) {
    return 'Henüz kayıt yok. İlk öğünü kaydettiğinde bu yemeğin hafızası oluşmaya başlar.';
  }
  if (insight.resolved < 2) {
    return 'Hafıza oluşuyor. İki üç kayıttan sonra bu yemekteki kişisel eğilim netleşecek.';
  }
  if (insight.trackedPairs < 2) {
    return 'Kişisel eğilim için en az iki çift etiket gerekli. 2. ve 4. saat sonuçlarını birlikte işaretle.';
  }
  if (insight.delayedRate >= 0.5) {
    return `Dört saatlik ${insight.trackedPairs} kaydın ${insight.delayed} tanesinde gecikmeli yükseliş var. Yemekten 3–4 saat sonrasını özellikle etiketle.`;
  }
  if (insight.successRate >= 0.7) {
    return `${insight.resolved} kaydın ${insight.green} tanesi hedef aralıkta. Bu yemek sende öngörülebilir çalışıyor.`;
  }
  return `${insight.red + insight.yellow} kayıtta hedef dışı seyir var. Porsiyon, bolus zamanı ve 4. saat etiketini birlikte değerlendir.`;
}

export function mealInsight(meal: Meal, entries: Entry[]): MealInsight {
  const logs = entries.filter((entry) => entry.mealId === meal.id);
  const withOutcome = logs.filter((entry) => latestStatus(entry) !== null);
  const green = withOutcome.filter((entry) => latestStatus(entry) === 'green').length;
  const yellow = withOutcome.filter((entry) => latestStatus(entry) === 'yellow').length;
  const red = withOutcome.filter((entry) => latestStatus(entry) === 'red').length;
  const delayed = logs.filter(hasDelayedRise).length;
  const trackedPairs = logs.filter((entry) => entry.cgm2h && entry.cgm4h).length;
  const resolved = withOutcome.length;
  const successRate = resolved ? green / resolved : 0;
  const delayedRate = trackedPairs ? delayed / trackedPairs : 0;
  const boluses = logs.map((entry) => entry.bolusUnits).filter((value) => value > 0);
  const carbs = logs.map((entry) => entry.carbsG).filter((value) => value > 0);
  const avgBolus = mean(boluses);
  const avgCarbs = mean(carbs);
  const bolusPer10g = avgBolus !== null && avgCarbs ? avgBolus / (avgCarbs / 10) : null;
  const macroScore = macroPizzaScore(meal);

  const observed = 100 * (0.6 * delayedRate + 0.4 * (resolved ? (yellow + red) / resolved : 0));
  // Shrink toward the macro prior until the personal sample earns its weight.
  const personalWeight = clamp(trackedPairs / (trackedPairs + 4), 0, 0.8);
  const riskScore = trackedPairs > 0 ? Math.round(personalWeight * observed + (1 - personalWeight) * macroScore) : macroScore;
  const confidence: Confidence =
    trackedPairs >= 8 ? 'high' : trackedPairs >= 4 ? 'medium' : trackedPairs >= 2 ? 'low' : 'none';

  const sortedLogs = [...logs].sort((a, b) => b.eatenAt.localeCompare(a.eatenAt));
  const portions = logs.map((entry) => entry.portion).filter((value) => value > 0);

  const base: Omit<MealInsight, 'advice'> = {
    mealId: meal.id,
    name: meal.name,
    emoji: meal.emoji,
    category: meal.category,
    logs: logs.length,
    resolved,
    green,
    yellow,
    red,
    delayed,
    trackedPairs,
    successRate,
    delayedRate,
    avgBolus,
    avgCarbs,
    bolusPer10g,
    macroScore,
    riskScore,
    confidence,
    personalWeight,
    lastEatenAt: sortedLogs[0]?.eatenAt ?? null,
    typicalPortion: portions.length ? mean(portions) : null,
  };

  return { ...base, advice: buildAdvice(base) };
}

export function buildInsights(meals: Meal[], entries: Entry[]): MealInsight[] {
  return meals
    .map((meal) => mealInsight(meal, entries))
    .sort((a, b) => b.riskScore - a.riskScore || b.logs - a.logs || a.name.localeCompare(b.name, 'tr'));
}

export function filterByDays(entries: Entry[], days: number | null): Entry[] {
  if (!days) return entries;
  const cutoff = Date.now() - days * 86_400_000;
  return entries.filter((entry) => new Date(entry.eatenAt).getTime() >= cutoff);
}

export function pendingLabels(entries: Entry[], now = Date.now()): PendingEntry[] {
  const result: PendingEntry[] = [];
  for (const entry of entries) {
    const ageHours = (now - new Date(entry.eatenAt).getTime()) / 3_600_000;
    if (ageHours < 2 || ageHours > 96) continue;
    const needs: Array<'2h' | '4h'> = [];
    if (!entry.cgm2h) needs.push('2h');
    if (ageHours >= 4 && !entry.cgm4h) needs.push('4h');
    if (needs.length) result.push({ entry, needs, ageHours });
  }
  return result.sort((a, b) => a.entry.eatenAt.localeCompare(b.entry.eatenAt));
}

export interface DelayCell {
  day: number;
  block: number;
  count: number;
  delayed: number;
}

export const WEEKDAY_SHORT = ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz'];

/** 7 days × six 4-hour blocks, based on the local meal time. */
export function buildDelayHeatmap(entries: Entry[]): DelayCell[] {
  const cells: DelayCell[] = Array.from({ length: 42 }, (_, index) => ({
    day: Math.floor(index / 6),
    block: index % 6,
    count: 0,
    delayed: 0,
  }));
  for (const entry of entries) {
    if (!entry.cgm4h) continue;
    const date = new Date(entry.eatenAt);
    const day = (date.getDay() + 6) % 7;
    const block = Math.floor(date.getHours() / 4);
    const cell = cells[day * 6 + block];
    cell.count += 1;
    if (entry.cgm4h === 'red') cell.delayed += 1;
  }
  return cells;
}

export function overallStats(entries: Entry[], days: number | null): OverallStats {
  const filtered = filterByDays(entries, days);
  const withOutcome = filtered.filter((entry) => latestStatus(entry) !== null);
  const green = withOutcome.filter((entry) => latestStatus(entry) === 'green').length;
  const delayedCount = filtered.filter(hasDelayedRise).length;
  const trackedPairs = filtered.filter((entry) => entry.cgm2h && entry.cgm4h).length;
  const boluses = filtered.map((entry) => entry.bolusUnits).filter((value) => value > 0);
  const daysSet = new Set(filtered.map((entry) => dayKey(entry.eatenAt)));

  return {
    logs: filtered.length,
    resolved: withOutcome.length,
    greenRate: withOutcome.length ? green / withOutcome.length : 0,
    delayedRate: trackedPairs ? delayedCount / trackedPairs : 0,
    delayedCount,
    trackedPairs,
    avgBolus: mean(boluses),
    activeMeals: new Set(filtered.map((entry) => entry.mealId)).size,
    daysTracked: daysSet.size,
    pendingCount: pendingLabels(entries).length,
  };
}

export type TimeBucket = 'morning' | 'noon' | 'evening' | 'night';

export const BUCKET_LABEL: Record<TimeBucket, string> = {
  morning: 'Sabah · 05–11',
  noon: 'Öğle · 11–16',
  evening: 'Akşam · 16–22',
  night: 'Gece · 22–05',
};

export function timeBucket(iso: string): TimeBucket {
  const hour = new Date(iso).getHours();
  if (hour >= 5 && hour < 11) return 'morning';
  if (hour >= 11 && hour < 16) return 'noon';
  if (hour >= 16 && hour < 22) return 'evening';
  return 'night';
}

export interface BucketStat {
  bucket: TimeBucket;
  logs: number;
  greenRate: number;
}

export function bucketStats(entries: Entry[]): BucketStat[] {
  const buckets: TimeBucket[] = ['morning', 'noon', 'evening', 'night'];
  return buckets.map((bucket) => {
    const logs = entries.filter((entry) => timeBucket(entry.eatenAt) === bucket);
    const resolved = logs.filter((entry) => latestStatus(entry) !== null);
    const green = resolved.filter((entry) => latestStatus(entry) === 'green').length;
    return { bucket, logs: logs.length, greenRate: resolved.length ? green / resolved.length : 0 };
  });
}

export function bolusTimingNote(insight: MealInsight): string {
  if (!insight.bolusPer10g) return 'Yeterli bolus kaydı yok.';
  return `10 g karbonhidrat başına geçmiş ortalaman ${insight.bolusPer10g.toFixed(1)} Ü.`;
}

export function isHighRisk(insight: MealInsight | undefined): boolean {
  return !!insight && insight.riskScore >= 65;
}
