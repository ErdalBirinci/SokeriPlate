import { buildInsights, contextStats, filterByDays, overallStats, pendingLabels } from './insights';
import type { ContextStat, MealInsight } from './insights';
import type { Entry, Meal } from './types';

export type WeeklyActionKind = 'labels' | 'meal' | 'log' | 'context';

export interface WeeklyAction {
  kind: WeeklyActionKind;
  title: string;
  text: string;
  cta: string;
  mealId?: string;
}

export interface WeeklyReview {
  start: string;
  end: string;
  logs: number;
  labelled: number;
  paired: number;
  delayed: number;
  greenRate: number;
  /** Logs old enough to have both labels. */
  eligible: number;
  /** Of those, how many carry both labels. */
  complete: number;
  completionRate: number;
  pending: number;
  topMeal: MealInsight | null;
  contexts: ContextStat[];
  action: WeeklyAction;
}

/** A small, action-oriented review of the last seven days. */
export function buildWeeklyReview(meals: Meal[], entries: Entry[], now = Date.now()): WeeklyReview {
  const cutoff = now - 7 * 86_400_000;
  // The review takes `now` as an argument, so its window has to follow it rather
  // than the wall clock: otherwise a unit test written against a fixed date only
  // passes while the calendar happens to agree.
  const weeklyEntries = filterByDays(entries, 7, now);
  const stats = overallStats(weeklyEntries, null);
  const eligibleEntries = weeklyEntries.filter(
    (entry) => now - new Date(entry.eatenAt).getTime() >= 4 * 3_600_000,
  );
  const complete = eligibleEntries.filter((entry) => entry.cgm2h && entry.cgm4h).length;
  const pending = pendingLabels(entries, now).filter(
    (item) => new Date(item.entry.eatenAt).getTime() >= cutoff,
  );
  const insights = buildInsights(meals, weeklyEntries);
  const topMeal =
    [...insights]
      .filter((insight) => insight.trackedPairs >= 2)
      .sort((a, b) => b.delayedRate - a.delayedRate || b.delayed - a.delayed || b.trackedPairs - a.trackedPairs)[0] ??
    null;
  const contexts = contextStats(weeklyEntries);

  let action: WeeklyAction;
  if (pending.length) {
    action = {
      kind: 'labels',
      title: 'Close the loop',
      text: `${pending.length} ${pending.length === 1 ? 'log is' : 'logs are'} waiting for a label. The 4-hour label is where delayed rises show up.`,
      cta: 'Label logs',
    };
  } else if (topMeal && topMeal.delayedRate >= 0.34) {
    action = {
      kind: 'meal',
      title: 'One repeated signal',
      text: `${topMeal.name} showed a delayed rise in ${topMeal.delayed} of ${topMeal.trackedPairs} paired logs. Open the memory before changing anything.`,
      cta: 'Open meal',
      mealId: topMeal.mealId,
    };
  } else if (contexts[0] && contexts[0].delayedRate >= 0.5) {
    action = {
      kind: 'context',
      title: 'A context worth watching',
      text: `${contexts[0].label} had ${contexts[0].delayed}/${contexts[0].pairs} delayed rises. Keep logging the context so the clue earns more confidence.`,
      cta: 'See analytics',
    };
  } else if (stats.logs) {
    action = {
      kind: 'log',
      title: 'Build the next comparison',
      text: 'Repeat one familiar meal and give it both labels. One clean repeat teaches more than a new meal.',
      cta: 'Log a meal',
    };
  } else {
    action = {
      kind: 'log',
      title: 'Start with one meal',
      text: 'Add a meal and its 2/4-hour labels. Your first weekly review appears here.',
      cta: 'Log a meal',
    };
  }

  return {
    start: new Date(cutoff).toISOString(),
    end: new Date(now).toISOString(),
    logs: stats.logs,
    labelled: stats.resolved,
    paired: stats.trackedPairs,
    delayed: stats.delayedCount,
    greenRate: stats.greenRate,
    eligible: eligibleEntries.length,
    complete,
    completionRate: eligibleEntries.length ? complete / eligibleEntries.length : 0,
    pending: pending.length,
    topMeal,
    contexts: contexts.slice(0, 3),
    action,
  };
}
