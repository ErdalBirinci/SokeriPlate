import { clamp, dayKey, mean } from './format';
import type { Entry, Meal, MealCategory, TrafficLight } from './types';

export type RiskLevel = 'low' | 'mid' | 'high';
export type Confidence = 'none' | 'low' | 'medium' | 'high';

export const CONFIDENCE_LABEL: Record<Confidence, string> = {
  none: 'No data',
  low: 'Low confidence',
  medium: 'Medium confidence',
  high: 'High confidence',
};

export const CONFIDENCE_HINT: Record<Confidence, string> = {
  none: 'No paired labels yet; the score is based on macros alone.',
  low: '2–3 labelled logs. A personal pattern is emerging but still weak.',
  medium: '4–7 labelled logs. The pattern is becoming clearer.',
  high: '8+ labelled logs. The personal pattern is more reliable.',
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
  low: 'Low',
  mid: 'Medium',
  high: 'High',
};

function buildAdvice(insight: Omit<MealInsight, 'advice'>): string {
  if (insight.logs === 0) {
    return 'No logs yet. This meal starts building a memory with your first entry.';
  }
  if (insight.resolved < 2) {
    return 'The memory is forming. Two or three logs will reveal this meal’s personal pattern.';
  }
  if (insight.trackedPairs < 2) {
    return 'At least two paired labels are needed for a personal pattern. Mark the 2-hour and 4-hour results together.';
  }
  if (insight.delayedRate >= 0.5) {
    return `${insight.delayed} of ${insight.trackedPairs} paired logs show a delayed rise. Pay special attention to the 3–4 hour window.`;
  }
  if (insight.successRate >= 0.7) {
    return `${insight.green} of ${insight.resolved} logs stayed in range. This meal is predictable for you.`;
  }
  return `${insight.red + insight.yellow} logs went out of range. Review portion size, bolus timing and the 4-hour label together.`;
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
    .sort((a, b) => b.riskScore - a.riskScore || b.logs - a.logs || a.name.localeCompare(b.name, 'en'));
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

export const WEEKDAY_SHORT = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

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
    if (hasDelayedRise(entry)) cell.delayed += 1;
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
  morning: 'Morning · 05–11',
  noon: 'Midday · 11–16',
  evening: 'Evening · 16–22',
  night: 'Night · 22–05',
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
  resolved: number;
  greenRate: number;
}

export function bucketStats(entries: Entry[]): BucketStat[] {
  const buckets: TimeBucket[] = ['morning', 'noon', 'evening', 'night'];
  return buckets.map((bucket) => {
    const logs = entries.filter((entry) => timeBucket(entry.eatenAt) === bucket);
    const resolved = logs.filter((entry) => latestStatus(entry) !== null);
    const green = resolved.filter((entry) => latestStatus(entry) === 'green').length;
    return {
      bucket,
      logs: logs.length,
      resolved: resolved.length,
      greenRate: resolved.length ? green / resolved.length : 0,
    };
  });
}

export function bolusTimingNote(insight: MealInsight): string {
  if (!insight.bolusPer10g) return 'Not enough bolus history.';
  return `Your past average is ${insight.bolusPer10g.toFixed(1)} U per 10 g carbs.`;
}

export function isHighRisk(insight: MealInsight | undefined): boolean {
  return !!insight && insight.riskScore >= 65;
}
