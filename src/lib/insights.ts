import { clamp, dayKey, mean } from './format';
import {
  BOLUS_LABEL,
  CONTEXT_LABEL,
  type BolusKind,
  type Entry,
  type Meal,
  type MealCategory,
  type MealContext,
  type TrafficLight,
} from './types';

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
  /** Macro score at the portion the user actually logs most often. */
  portionScore: number;
  riskScore: number;
  confidence: Confidence;
  personalWeight: number;
  lastEatenAt: string | null;
  typicalPortion: number | null;
  portionEffect: PortionEffect | null;
  advice: string;
}

export interface PortionEffect {
  lowPortion: number;
  highPortion: number;
  lowPairs: number;
  highPairs: number;
  lowRate: number;
  highRate: number;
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

export interface StrategyStat {
  key: BolusKind;
  label: string;
  logs: number;
  pairs: number;
  delayed: number;
  delayedRate: number;
}

export interface ContextStat {
  key: MealContext;
  label: string;
  pairs: number;
  delayed: number;
  delayedRate: number;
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
  low: 'Less delayed',
  mid: 'Sometimes delayed',
  high: 'Often delayed',
};

export const RISK_HINT: Record<RiskLevel, string> = {
  low: 'Lower carb and delayed-load estimate. Your own 2/4-hour labels still decide the pattern.',
  mid: 'Some carb and delayed-load estimate. Compare this with your own paired labels.',
  high: 'Higher carb and delayed-load estimate. This is a descriptive tendency, not a diagnosis or dose advice.',
};

/** Suggests a traffic label from the user's own target range; the user can override it. */
export function suggestTraffic(valueMgdl: number | null, targetLow: number, targetHigh: number): TrafficLight | null {
  if (valueMgdl === null || !Number.isFinite(valueMgdl)) return null;
  if (valueMgdl < targetLow * 0.8 || valueMgdl > targetHigh * 1.25) return 'red';
  if (valueMgdl < targetLow || valueMgdl > targetHigh) return 'yellow';
  return 'green';
}

/** Wilson score interval for a proportion, useful for small personal samples. */
export function wilsonInterval(successes: number, total: number, z = 1.96): { low: number; high: number } {
  if (!total) return { low: 0, high: 0 };
  const p = clamp(successes / total, 0, 1);
  const denominator = 1 + (z * z) / total;
  const centre = p + (z * z) / (2 * total);
  const margin = z * Math.sqrt((p * (1 - p)) / total + (z * z) / (4 * total * total));
  return { low: clamp((centre - margin) / denominator, 0, 1), high: clamp((centre + margin) / denominator, 0, 1) };
}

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

  const portions = logs.map((entry) => entry.portion).filter((value) => value > 0);
  const typicalPortion = portions.length ? mean(portions) : null;
  const portionScore = macroPizzaScore({
    carbsG: meal.carbsG * (typicalPortion ?? 1),
    proteinG: meal.proteinG * (typicalPortion ?? 1),
    fatG: meal.fatG * (typicalPortion ?? 1),
  });

  const observed = 100 * (0.6 * delayedRate + 0.4 * (resolved ? (yellow + red) / resolved : 0));
  // Shrink toward the macro prior until the personal sample earns its weight.
  const personalWeight = clamp(trackedPairs / (trackedPairs + 4), 0, 0.8);
  const riskScore = trackedPairs > 0 ? Math.round(personalWeight * observed + (1 - personalWeight) * portionScore) : macroScore;
  const confidence: Confidence =
    trackedPairs >= 8 ? 'high' : trackedPairs >= 4 ? 'medium' : trackedPairs >= 2 ? 'low' : 'none';

  const sortedLogs = [...logs].sort((a, b) => b.eatenAt.localeCompare(a.eatenAt));

  const paired = logs.filter((entry) => entry.cgm2h && entry.cgm4h);
  const sortedByPortion = [...paired].sort((a, b) => a.portion - b.portion);
  const midpoint = Math.floor(sortedByPortion.length / 2);
  const lowPortion = sortedByPortion[midpoint]?.portion ?? 0;
  const low = sortedByPortion.filter((entry) => entry.portion <= lowPortion);
  const high = sortedByPortion.filter((entry) => entry.portion > lowPortion);
  const portionEffect: PortionEffect | null =
    low.length >= 2 && high.length >= 2 && lowPortion !== high[0].portion
      ? {
          lowPortion,
          highPortion: high[0].portion,
          lowPairs: low.length,
          highPairs: high.length,
          lowRate: low.filter(hasDelayedRise).length / low.length,
          highRate: high.filter(hasDelayedRise).length / high.length,
        }
      : null;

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
    portionScore,
    riskScore,
    confidence,
    personalWeight,
    lastEatenAt: sortedLogs[0]?.eatenAt ?? null,
    typicalPortion,
    portionEffect,
  };

  return { ...base, advice: buildAdvice(base) };
}

/** Descriptive—not causal—comparison of bolus strategies for a set of logs. */
export function bolusStrategyStats(entries: Entry[], mealId?: string): StrategyStat[] {
  const source = mealId ? entries.filter((entry) => entry.mealId === mealId) : entries;
  return (['standard', 'extended', 'dual'] as BolusKind[])
    .map((key) => {
      const logs = source.filter((entry) => entry.bolusKind === key);
      const pairs = logs.filter((entry) => entry.cgm2h && entry.cgm4h);
      const delayed = pairs.filter(hasDelayedRise).length;
      return {
        key,
        label: BOLUS_LABEL[key],
        logs: logs.length,
        pairs: pairs.length,
        delayed,
        delayedRate: pairs.length ? delayed / pairs.length : 0,
      };
    })
    .filter((stat) => stat.pairs > 0);
}

/** Context clues are shown only with two or more paired labels. */
export function contextStats(entries: Entry[]): ContextStat[] {
  return (Object.keys(CONTEXT_LABEL) as MealContext[])
    .map((key) => {
      const pairs = entries.filter(
        (entry) => entry.cgm2h && entry.cgm4h && (entry.context ?? []).includes(key),
      );
      const delayed = pairs.filter(hasDelayedRise).length;
      return {
        key,
        label: CONTEXT_LABEL[key],
        pairs: pairs.length,
        delayed,
        delayedRate: pairs.length ? delayed / pairs.length : 0,
      };
    })
    .filter((stat) => stat.pairs >= 2)
    .sort((a, b) => b.delayedRate - a.delayedRate || b.pairs - a.pairs);
}

export interface PreBolusStat {
  key: 'pre' | 'none';
  label: string;
  pairs: number;
  delayed: number;
  delayedRate: number;
}

/**
 * Descriptive comparison of paired logs with a 10+ minute pre-bolus against
 * the rest. Nothing is shown until both groups have two paired labels.
 */
export function preBolusStats(entries: Entry[]): PreBolusStat[] {
  const paired = entries.filter((entry) => entry.cgm2h && entry.cgm4h);
  const groups = [
    {
      key: 'pre' as const,
      label: '≥10 min pre-bolus',
      rows: paired.filter((entry) => (entry.preBolusMin ?? 0) >= 10),
    },
    {
      key: 'none' as const,
      label: '<10 min / none',
      rows: paired.filter((entry) => (entry.preBolusMin ?? 0) < 10),
    },
  ];
  const stats = groups.map((group) => {
    const delayed = group.rows.filter(hasDelayedRise).length;
    return {
      key: group.key,
      label: group.label,
      pairs: group.rows.length,
      delayed,
      delayedRate: group.rows.length ? delayed / group.rows.length : 0,
    };
  });
  return stats.every((stat) => stat.pairs >= 2) ? stats : [];
}

export function buildInsights(meals: Meal[], entries: Entry[]): MealInsight[] {
  return meals
    .map((meal) => mealInsight(meal, entries))
    .sort((a, b) => b.riskScore - a.riskScore || b.logs - a.logs || a.name.localeCompare(b.name, 'en'));
}

export function filterByDays(entries: Entry[], days: number | null, now = Date.now()): Entry[] {
  if (!days) return entries;
  const cutoff = now - days * 86_400_000;
  return entries.filter((entry) => new Date(entry.eatenAt).getTime() >= cutoff);
}

export function pendingLabels(entries: Entry[], now = Date.now()): PendingEntry[] {
  const result: PendingEntry[] = [];
  for (const entry of entries) {
    const ageHours = (now - new Date(entry.eatenAt).getTime()) / 3_600_000;
    if (ageHours < 2 || ageHours > 96) continue;
    if (entry.snoozedUntil && new Date(entry.snoozedUntil).getTime() > now) continue;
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
